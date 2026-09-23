export const interruptionKinds = ["cancellation", "patient_no_show", "nurse_no_show", "transportation", "other"] as const;
export function isVisitExceptionCase(value: { subject_type: string; case_type: string }) {
  return value.subject_type === "job" && ["incident", "support", "service_recovery"].includes(value.case_type);
}
export function parseVisitResolution(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const body = input as Record<string, unknown>;
  if (!Number.isInteger(body.expected_version) || Number(body.expected_version) < 1 ||
    !interruptionKinds.includes(body.interruption_kind as typeof interruptionKinds[number]) ||
    !["confirmed", "not_required"].includes(String(body.handoff_status))) return null;
  const text = (key: string, max: number) => typeof body[key] === "string" && body[key].trim().length > 0 && body[key].length <= max ? body[key].trim() : null;
  const handoff_note = text("handoff_note", 2000);
  const follow_up_plan = text("follow_up_plan", 2000);
  const resolution_summary = text("resolution_summary", 4000);
  if (!handoff_note || !follow_up_plan || !resolution_summary) return null;
  return { expected_version: Number(body.expected_version), resolution: {
    interruption_kind: body.interruption_kind, handoff_status: body.handoff_status,
    handoff_note, follow_up_plan, resolution_summary
  } };
}

export async function resolveVisitException(input: unknown, actorId: string, caseId: string, rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string } | null }>) {
  const parsed = parseVisitResolution(input);
  if (!parsed) return { status: 400, body: { error: "Choose an exception type and handoff outcome; supply evidence, resolution, and a follow-up owner/action/deadline." } };
  const { data, error } = await rpc("resolve_visit_exception", { p_case_id: caseId, p_actor_id: actorId, p_expected_version: parsed.expected_version, p_resolution: parsed.resolution });
  if (!error) return { status: 200, body: { case: data } };
  const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 : ["40001", "23514"].includes(error.code ?? "") ? 409 : 503;
  return { status, body: { error: status === 403 ? "Only the case owner or an authorized supervisor can resolve this exception." : status === 409 ? "Case changed or resolution is incomplete. Refresh and review before retrying." : "Unable to resolve the case. Refresh to check its status before retrying." } };
}
