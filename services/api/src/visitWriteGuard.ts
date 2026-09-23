export type VisitActor = { userId: string; role: string };
export type VisitWriteJob = { status: string; assigned_nurse_user_id: string | null; patient_user_id: string | null };

export function visitWriteDecision(job: VisitWriteJob | null, actor: VisitActor, kind: "care" | "message") {
  const participant = job && (kind === "care"
    ? actor.role === "nurse" && job.assigned_nurse_user_id === actor.userId
    : actor.role === "admin" || (actor.role === "patient" && job.patient_user_id === actor.userId) || (actor.role === "nurse" && job.assigned_nurse_user_id === actor.userId));
  if (!participant) return { status: 404, error: "Active visit unavailable" };
  if (!(kind === "message" ? ["open", "assigned"] : ["assigned"]).includes(job!.status)) return { status: 409, error: "This visit is no longer active. Contact operations." };
  return null;
}

export function visitWriteError(error: { code?: string } | null) {
  if (!error) return null;
  if (["23505", "23514", "40001", "40P01"].includes(error.code ?? "")) return { status: 409, error: "This visit changed or the action is not ready. Refresh before retrying." };
  if (error.code === "42501") return { status: 403, error: "You no longer have access to this visit action." };
  return { status: 503, error: "Unable to save visit changes. Refresh to check their status before retrying." };
}
