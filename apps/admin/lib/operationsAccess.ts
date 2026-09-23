type TeamCount = { count: number | null; error?: unknown };
type TeamMember = { data: { active: boolean; operations_role: string } | null; error?: unknown };
/** Bootstrap is allowed only after a successful lookup proves the roster is empty. */
export function hasOperationsAccess(roster: TeamCount, member: TeamMember, roles: readonly string[]) {
  if (roster.error || member.error || roster.count === null) return false;
  return roster.count === 0 || Boolean(member.data?.active && roles.includes(member.data.operations_role));
}
export const recurringTransitions: Readonly<Record<string, readonly string[]>> = {
  draft: ["pending_review", "cancelled"], pending_review: ["active", "cancelled"],
  active: ["paused", "completed", "cancelled"], paused: ["active", "completed", "cancelled"],
  completed: [], cancelled: []
};
export function canTransitionRecurringPlan(from: string, to: string) {
  return recurringTransitions[from]?.includes(to) ?? false;
}
