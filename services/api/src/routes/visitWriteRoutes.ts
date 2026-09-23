import type { FastifyInstance, FastifyRequest } from "fastify";
import { canRecordVisitEvent, canSubmitVisitReport, type VisitEventType } from "../jobWorkflow.js";
import { visitEventSchema, visitReportSchema } from "../validators.js";
import { visitWriteDecision, visitWriteError } from "../visitWriteGuard.js";

type Deps = {
  requireAuth: (req: FastifyRequest) => Promise<{ userId: string; role: string; jwt: string }>;
  supabaseForUser: (jwt: string) => any;
};

export async function registerVisitWriteRoutes(app: FastifyInstance, deps: Deps) {
  for (const kind of ["events", "report"] as const) {
    app.route({ method: kind === "events" ? "POST" : "PUT", url: `/jobs/:jobId/visit/${kind}`, handler: async (req, reply) => {
      const actor = await deps.requireAuth(req);
      if (actor.role !== "nurse") return reply.code(403).send({ error: "Nurse account required" });
      const { jobId } = req.params as { jobId: string };
      const sb = deps.supabaseForUser(actor.jwt);
      const jobResult = await sb.from("jobs").select("status,assigned_nurse_user_id,patient_user_id").eq("id", jobId).maybeSingle();
      if (jobResult.error) return reply.code(503).send({ error: "Unable to confirm assignment" });
      const denied = visitWriteDecision(jobResult.data, actor, "care");
      if (denied) return reply.code(denied.status).send({ error: denied.error });
      const latest = await sb.from("visit_events").select("event_type").eq("job_id", jobId).neq("event_type", "escalation_requested").order("occurred_at", { ascending: false }).limit(1).maybeSingle();
      if (latest.error) return reply.code(503).send({ error: "Unable to confirm visit progress" });
      let result;
      if (kind === "events") {
        const body = visitEventSchema.parse(req.body ?? {});
        if (!canRecordVisitEvent({ jobStatus: jobResult.data.status, eventType: body.event_type, previousEventType: latest.data?.event_type as VisitEventType })) return reply.code(409).send({ error: "Visit checkpoint is out of sequence" });
        result = await sb.from("visit_events").insert({ ...body, job_id: jobId, nurse_user_id: actor.userId, occurred_at: new Date().toISOString(), patient_visible: true }).select("*").single();
      } else {
        const body = visitReportSchema.parse(req.body ?? {});
        if (body.status === "submitted" && !canSubmitVisitReport({ jobStatus: jobResult.data.status, latestEventType: latest.data?.event_type as VisitEventType, visitSummary: body.visit_summary })) return reply.code(409).send({ error: "Complete patient handoff before submitting" });
        result = await sb.from("visit_reports").upsert({ ...body, job_id: jobId, nurse_user_id: actor.userId, submitted_at: body.status === "submitted" ? new Date().toISOString() : null }, { onConflict: "job_id" }).select("*").single();
      }
      const failure = visitWriteError(result.error);
      if (failure) return reply.code(failure.status).send({ error: failure.error });
      return reply.code(kind === "events" ? 201 : 200).send(kind === "events" ? { event: result.data } : { report: result.data });
    }});
  }
}
