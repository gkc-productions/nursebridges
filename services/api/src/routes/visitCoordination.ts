import type { FastifyInstance } from "fastify";
import { requireAuth, requireRole } from "../auth.js";
import { canSubmitPatientFeedback } from "../jobWorkflow.js";
import { registerVisitWriteRoutes } from "./visitWriteRoutes.js";
import { supabaseForUser } from "../supabase.js";
import { supabaseAdmin } from "../supabase.js";
import { patientRatingSignal } from "../qualitySignals.js";
import { careCircleRecipientSchema, patientFeedbackSchema } from "../validators.js";

export async function visitCoordinationRoutes(app: FastifyInstance) {
  app.get("/care-circle", async (req, reply) => {
    const authed = await requireAuth(req);
    requireRole(authed, ["patient"]);
    const sb = supabaseForUser(authed.jwt);
    const { data, error } = await sb.from("care_circle_recipients")
      .select("id,job_id,display_name,relationship,email,phone,receive_milestones,receive_summary,consented_at,invitation_status,invitation_expires_at,accepted_at,last_invited_at,delivery_status")
      .eq("patient_user_id", authed.userId)
      .is("revoked_at", null)
      .order("created_at");
    if (error) return reply.code(400).send({ error: "Unable to load care circle" });
    const now = Date.now();
    return reply.send({
      recipients: (data ?? []).map((recipient) => ({
        ...recipient,
        invitation_status: recipient.invitation_status === "pending" && new Date(recipient.invitation_expires_at).getTime() <= now
          ? "expired"
          : recipient.invitation_status
      }))
    });
  });

  app.post("/care-circle", async (req, reply) => {
    const authed = await requireAuth(req);
    requireRole(authed, ["patient"]);
    const body = careCircleRecipientSchema.parse(req.body ?? {});
    const sb = supabaseForUser(authed.jwt);
    const now = new Date();
    const { data, error } = await sb.from("care_circle_recipients").insert({
      ...body,
      patient_user_id: authed.userId,
      invitation_status: "pending",
      invitation_expires_at: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      last_invited_at: now.toISOString(),
      delivery_status: "not_sent"
    }).select("id,job_id,display_name,relationship,email,phone,receive_milestones,receive_summary,consented_at,invitation_status,invitation_expires_at,accepted_at,last_invited_at,delivery_status").single();
    if (error) return reply.code(400).send({ error: "Unable to add care-circle recipient" });
    return reply.code(201).send({
      recipient: data,
      delivery: {
        status: "not_sent",
        detail: "Consent is saved. The invitation will not share updates until delivery and acceptance are enabled."
      }
    });
  });

  app.delete("/care-circle/:recipientId", async (req, reply) => {
    const authed = await requireAuth(req);
    requireRole(authed, ["patient"]);
    const { recipientId } = req.params as { recipientId: string };
    const sb = supabaseForUser(authed.jwt);
    const { data, error } = await sb.from("care_circle_recipients")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", recipientId)
      .eq("patient_user_id", authed.userId)
      .select("id")
      .maybeSingle();
    if (error) return reply.code(400).send({ error: "Unable to revoke recipient" });
    if (!data) return reply.code(404).send({ error: "Care-circle recipient not found" });
    return reply.code(204).send();
  });

  app.get("/jobs/:jobId/visit", async (req, reply) => {
    const authed = await requireAuth(req);
    const { jobId } = req.params as { jobId: string };
    const sb = supabaseForUser(authed.jwt);
    const [
      { data: events, error: eventsError },
      { data: report, error: reportError },
      { data: feedback, error: feedbackError }
    ] = await Promise.all([
      sb.from("visit_events").select("*").eq("job_id", jobId).order("occurred_at"),
      sb.from("visit_reports").select("*").eq("job_id", jobId).maybeSingle(),
      sb.from("patient_visit_feedback").select("*").eq("job_id", jobId).maybeSingle()
    ]);
    if (eventsError || reportError || feedbackError) {
      return reply.code(400).send({ error: "Unable to load visit coordination" });
    }
    return reply.send({ events: events ?? [], report: report ?? null, feedback: feedback ?? null });
  });

  await registerVisitWriteRoutes(app, { requireAuth, supabaseForUser });

  app.put("/jobs/:jobId/feedback", async (req, reply) => {
    const authed = await requireAuth(req);
    requireRole(authed, ["patient"]);
    const { jobId } = req.params as { jobId: string };
    const body = patientFeedbackSchema.parse(req.body ?? {});
    const sb = supabaseForUser(authed.jwt);
    const { data: job } = await sb.from("jobs").select("status").eq("id", jobId).single();
    if (!job) return reply.code(404).send({ error: "Job not found" });
    if (!canSubmitPatientFeedback({ jobStatus: job.status, rating: body.rating })) return reply.code(409).send({ error: "Feedback is available after completion" });
    const { data, error } = await sb.from("patient_visit_feedback").upsert({ ...body, job_id: jobId, patient_user_id: authed.userId }, { onConflict: "job_id" }).select("*").single();
    if (error) return reply.code(400).send({ error: "Unable to save feedback" });
    if (supabaseAdmin) {
      const quality = patientRatingSignal(body.rating);
      const { data: assignment } = await supabaseAdmin.from("jobs").select("assigned_nurse_user_id").eq("id", jobId).maybeSingle();
      await supabaseAdmin.from("marketplace_quality_signals").insert({
        job_id: jobId,
        nurse_user_id: assignment?.assigned_nurse_user_id ?? null,
        patient_user_id: authed.userId,
        signal_type: quality.signalType,
        severity: quality.severity,
        value_numeric: body.rating,
        metadata: { would_rebook: body.would_rebook ?? null, prefer_same_nurse: body.prefer_same_nurse }
      });
      if (body.prefer_same_nurse && assignment?.assigned_nurse_user_id) {
        await supabaseAdmin.from("preferred_nurses").upsert({
          patient_user_id: authed.userId,
          nurse_user_id: assignment.assigned_nurse_user_id,
          source_job_id: jobId,
          status: "preferred"
        }, { onConflict: "patient_user_id,nurse_user_id" });
      }
      if (quality.needsServiceRecovery) {
        const { data: existingCase } = await supabaseAdmin.from("operations_cases").select("id")
          .eq("case_type", "service_recovery").eq("subject_id", jobId).not("status", "in", "(resolved,closed)").limit(1).maybeSingle();
        if (!existingCase) {
          await supabaseAdmin.from("operations_cases").insert({
            case_type: "service_recovery",
            subject_type: "job",
            subject_id: jobId,
            title: "Low patient experience rating requires follow-up",
            description: "Review the private feedback, contact the patient through an approved channel, and document the recovery outcome.",
            priority: "high",
            reported_by_user_id: authed.userId,
            due_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
          });
        }
      }
    }
    return reply.send({ feedback: data });
  });
}
