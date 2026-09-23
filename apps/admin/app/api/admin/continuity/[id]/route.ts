import { NextRequest } from "next/server";
import { requireAdmin } from "../../../../../lib/adminAuth";
import { writeAdminAuditLog } from "../../../../../lib/auditLog";
import { adminJson } from "../../../../../lib/requestId";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { hasOperationsAccess, canTransitionRecurringPlan } from "../../../../../lib/operationsAccess";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return adminJson(request, { error: auth.error }, { status: auth.status });
  const { id } = await params;
  const body = await request.json().catch(() => null) as { status?: string } | null;
  const nextStatus = body?.status ?? "";

  const [roster, member, planResult] = await Promise.all([
    supabaseAdmin.from("admin_team_members").select("admin_user_id", { count: "exact", head: true }),
    supabaseAdmin.from("admin_team_members").select("operations_role,active").eq("admin_user_id", auth.user.id).maybeSingle(),
    supabaseAdmin.from("recurring_care_plans").select("*").eq("id", id).maybeSingle()
  ]);
  if (!hasOperationsAccess(roster, member, ["operator", "supervisor"])) {
    return adminJson(request, { error: "Active operator or supervisor role required" }, { status: 403 });
  }
  if (planResult.error) return adminJson(request, { error: "Unable to verify recurring care plan" }, { status: 503 });
  const plan = planResult.data;
  if (!plan) return adminJson(request, { error: "Recurring care plan not found" }, { status: 404 });
  if (!canTransitionRecurringPlan(plan.status, nextStatus)) {
    return adminJson(request, { error: `Cannot change a ${plan.status} plan to ${nextStatus}` }, { status: 409 });
  }

  const { data: updated, error } = await supabaseAdmin.from("recurring_care_plans")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", id).eq("status", plan.status).eq("updated_at", plan.updated_at).select("*").maybeSingle();
  if (error) return adminJson(request, { error: "Unable to update recurring care plan" }, { status: 400 });
  if (!updated) return adminJson(request, { error: "The plan changed in another session. Refresh and retry." }, { status: 409 });

  const caseStatus = nextStatus === "active" || ["completed", "cancelled"].includes(nextStatus) ? "resolved" : nextStatus === "paused" ? "waiting" : "in_progress";
  await supabaseAdmin.from("operations_cases").update({
    status: caseStatus,
    resolution_summary: nextStatus === "active" ? "Recurring care pattern approved. Each occurrence still requires individual scope, availability, assignment, and pricing review." : ["completed", "cancelled"].includes(nextStatus) ? `Recurring care plan ${nextStatus}.` : null,
    resolved_at: caseStatus === "resolved" ? new Date().toISOString() : null,
    last_activity_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }).eq("subject_type", "recurring_care_plan").eq("subject_id", id).not("status", "in", "(resolved,closed)");

  await writeAdminAuditLog({ actor_id: auth.user.id, action: "recurring_care_status_changed", entity_type: "recurring_care_plan", entity_id: id, metadata: { from_status: plan.status, to_status: nextStatus } });
  return adminJson(request, { plan: updated });
}
