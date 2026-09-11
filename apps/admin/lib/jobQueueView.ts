export type DispatchQueueJobSource = {
  id: string;
  status: string;
  start_time: string | null;
  created_at: string;
  updated_at?: string | null;
  last_activity_at?: string | null;
  applicant_count: number;
  approved_applicant_count?: number;
  nurse_name?: string | null;
  nurse_user_id?: string | null;
};

export type DispatchState =
  | "overdue_open"
  | "time_sensitive"
  | "ready_to_assign"
  | "needs_applicants"
  | "review_request"
  | "monitor_visit"
  | "closed";

const stateRank: Record<DispatchState, number> = {
  overdue_open: 0,
  time_sensitive: 1,
  ready_to_assign: 2,
  needs_applicants: 3,
  review_request: 4,
  monitor_visit: 5,
  closed: 6
};

function timestamp(value: string | null | undefined) {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function getLastActivityAt(job: DispatchQueueJobSource) {
  const newest = Math.max(
    timestamp(job.last_activity_at),
    timestamp(job.updated_at),
    timestamp(job.created_at)
  );
  return newest > 0 ? new Date(newest).toISOString() : job.created_at;
}

export function getDispatchState(job: DispatchQueueJobSource, now = new Date()): DispatchState {
  if (job.status === "completed" || job.status === "cancelled") return "closed";
  if (job.status === "assigned") return "monitor_visit";

  const startAt = timestamp(job.start_time);
  if (job.status === "open" && startAt > 0) {
    const minutesUntilStart = Math.round((startAt - now.getTime()) / 60_000);
    if (minutesUntilStart < 0) return "overdue_open";
    if (minutesUntilStart <= 24 * 60) return "time_sensitive";
  }

  if (job.status === "open" && (job.approved_applicant_count ?? 0) > 0) {
    return "ready_to_assign";
  }

  if (job.status === "open" && job.applicant_count === 0) return "needs_applicants";
  return job.status === "open" ? "review_request" : "closed";
}

export function getDispatchStateLabel(state: DispatchState) {
  switch (state) {
    case "overdue_open":
      return "Overdue";
    case "time_sensitive":
      return "Due soon";
    case "ready_to_assign":
      return "Ready to assign";
    case "needs_applicants":
      return "Needs applicants";
    case "review_request":
      return "Review request";
    case "monitor_visit":
      return "Monitor visit";
    case "closed":
      return "Closed";
  }
}

export function getNextDispatcherAction(job: DispatchQueueJobSource, now = new Date()) {
  const state = getDispatchState(job, now);
  switch (state) {
    case "overdue_open":
      return "Escalate or reschedule";
    case "time_sensitive":
      return (job.approved_applicant_count ?? 0) > 0 ? "Assign before start" : "Find coverage";
    case "ready_to_assign":
      return "Assign approved nurse";
    case "needs_applicants":
      return "Recruit applicants";
    case "review_request":
      return "Review applicants";
    case "monitor_visit":
      return job.nurse_name || job.nurse_user_id ? "Track assigned visit" : "Verify assignment";
    case "closed":
      return "Review history";
  }
}

export function sortDispatchQueue<T extends DispatchQueueJobSource>(jobs: T[], now = new Date()) {
  return [...jobs].sort((left, right) => {
    const stateDiff =
      stateRank[getDispatchState(left, now)] - stateRank[getDispatchState(right, now)];
    if (stateDiff !== 0) return stateDiff;

    const leftStart = timestamp(left.start_time);
    const rightStart = timestamp(right.start_time);
    if (leftStart && rightStart && leftStart !== rightStart) return leftStart - rightStart;
    if (leftStart !== rightStart) return rightStart - leftStart;

    return timestamp(getLastActivityAt(right)) - timestamp(getLastActivityAt(left));
  });
}
