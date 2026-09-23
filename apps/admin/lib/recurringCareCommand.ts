export async function transitionRecurringCare(input: unknown, planId: string, actorId: string,
  rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string } | null }>) {
  const body = input && typeof input === "object" ? input as Record<string, unknown> : {};
  if (typeof body.status !== "string" || !["pending_review","active","paused","completed","cancelled"].includes(body.status) ||
    typeof body.expected_updated_at !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(body.expected_updated_at) || !Number.isFinite(Date.parse(body.expected_updated_at))) {
    return { status: 400, body: { error: "Refresh the plan and select a valid action." } };
  }
  const result = await rpc("transition_recurring_care", { p_plan_id: planId, p_actor_id: actorId, p_expected_updated_at: body.expected_updated_at, p_next_status: body.status });
  if (!result.error) return { status: 200, body: { plan: result.data } };
  const code = result.error.code;
  const status = code === "42501" ? 403 : code === "P0002" ? 404 : ["40001","23514","40P01"].includes(code ?? "") ? 409 : 503;
  return { status, body: { error: status === 403 ? "Active operator or supervisor role required." : status === 409 ? "The plan changed or the action is unavailable. Refresh before retrying." : "Unable to update recurring care. Refresh to check its status before retrying." } };
}
