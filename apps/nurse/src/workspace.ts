export const visitCheckpointOrder = ["pre_visit_confirmed", "en_route", "arrived", "patient_met", "facility_check_in", "appointment_started", "appointment_ended", "return_started", "patient_handoff", "visit_completed"] as const;

export function activeVisitAccess(
  job: { status: string; assigned_nurse_user_id?: string | null } | undefined,
  nurseId: string,
  fresh = true
) {
  if (!fresh) return { allowed: false, message: "Assignment status could not be confirmed. Refresh before recording care. Your unsaved text is still here." };
  if (!job || !nurseId || job.assigned_nurse_user_id !== nurseId) return { allowed: false, message: "This visit is no longer in your assignments. Contact operations; do not continue recording care. Unsaved text remains on this screen only." };
  if (job.status === "cancelled") return { allowed: false, message: "This visit was cancelled. Do not continue the visit workflow. Contact operations about any unfinished handoff or documentation. Unsaved text remains on this screen only." };
  if (job.status === "completed") return { allowed: false, message: "This visit is completed. Saving changes is disabled; contact operations if a correction is needed. Unsaved text remains on this screen only." };
  if (job.status !== "assigned") return { allowed: false, message: "This visit is not an active assignment. Contact operations before proceeding. Your unsaved text is still here." };
  return { allowed: true, message: "" };
}

export function visitDraftPolicy(currentJobId: string | null, nextJobId: string, reportDirty: boolean, messageDraft: string) {
  if (currentJobId === nextJobId) return reportDirty ? "preserve" : "replace";
  if (currentJobId && (reportDirty || messageDraft.trim())) return "blocked";
  return "replace";
}

export function nextVisitCheckpoint(events: Array<{ event_type: string }>) {
  return visitCheckpointOrder.find((checkpoint) => !events.some((event) => event.event_type === checkpoint));
}

export const visitCheckpointLabels: Record<(typeof visitCheckpointOrder)[number], string> = {
  pre_visit_confirmed: "Pre-visit plan confirmed",
  en_route: "Travel started",
  arrived: "Arrived at pickup",
  patient_met: "Patient met",
  facility_check_in: "Facility check-in complete",
  appointment_started: "Appointment started",
  appointment_ended: "Appointment ended",
  return_started: "Return or handoff travel started",
  patient_handoff: "Safe patient handoff confirmed",
  visit_completed: "Visit checkpoints complete"
};

export function visitReadiness(input: {
  jobStatus: string;
  events: Array<{ event_type: string }>;
  reportStatus?: string | null;
  reportDirty: boolean;
  reportFields: string[];
  messageDraft: string;
}) {
  const recorded = new Set(input.events.map((event) => event.event_type));
  const next = nextVisitCheckpoint(input.events);
  const handoffDone = visitCheckpointOrder.slice(0, -1).every((step) => recorded.has(step));
  const reportComplete = input.reportFields.length === 4 && input.reportFields.every((field) => Boolean(field.trim()));
  const reportSubmitted = input.reportStatus === "submitted" || input.reportStatus === "amended";
  const blockers: string[] = [];
  if (input.jobStatus !== "assigned") blockers.push("This visit is no longer an active assignment. Refresh your schedule.");
  if (next) blockers.push(`Record the remaining checkpoints. Next: ${visitCheckpointLabels[next]}.`);
  if (!reportComplete) blockers.push("Complete all four report sections, including follow-up ownership and safe handoff.");
  if (input.reportDirty || !reportSubmitted) blockers.push("Submit the latest report changes.");
  if (input.messageDraft.trim()) blockers.push("Send or clear your unsent coordination message.");
  return {
    next,
    completedCount: visitCheckpointOrder.filter((step) => recorded.has(step)).length,
    canSubmit: input.jobStatus === "assigned" && handoffDone && reportComplete,
    canComplete: blockers.length === 0,
    blockers,
    submissionHint: input.jobStatus !== "assigned" ? "This visit is no longer an active assignment. Refresh your schedule." : !handoffDone ? "Record the checkpoints through safe patient handoff before submitting. You can save a draft at any time." : !reportComplete ? "Complete all four report sections before submitting." : "Your report is ready to submit."
  };
}

export function nurseReadiness(profile: { verification_status?: string; onboarding_step?: string } | null) {
  if (!profile) return { ready: false, next: "profile" };
  if (profile.verification_status === "approved") return { ready: true, next: "opportunities" };
  if (profile.onboarding_step === "review" || profile.onboarding_step === "complete") return { ready: false, next: "review" };
  return { ready: false, next: profile.onboarding_step || "profile" };
}

export function partitionNurseJobs<T extends { status: string; assigned_nurse_user_id?: string | null }>(jobs: T[], nurseUserId: string) {
  return {
    opportunities: jobs.filter((job) => job.status === "open"),
    assigned: jobs.filter((job) => job.assigned_nurse_user_id === nurseUserId && !["completed", "cancelled"].includes(job.status))
  };
}

export function groupAssignedJobs<T extends { start_time?: string | null }>(jobs: T[], now = new Date()) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const sorted = [...jobs].sort((left, right) => {
    if (!left.start_time) return 1;
    if (!right.start_time) return -1;
    return new Date(left.start_time).getTime() - new Date(right.start_time).getTime();
  });
  return {
    today: sorted.filter((job) => job.start_time && new Date(job.start_time).getTime() >= startOfToday && new Date(job.start_time).getTime() < startOfTomorrow),
    upcoming: sorted.filter((job) => job.start_time && new Date(job.start_time).getTime() >= startOfTomorrow),
    needsScheduling: sorted.filter((job) => !job.start_time || new Date(job.start_time).getTime() < startOfToday)
  };
}

export type AvailabilityWindowInput = {
  starts_at: string;
  ends_at: string;
  timezone: string;
  recurrence: "none" | "weekly";
};

export function validateAvailabilityWindow(
  candidate: AvailabilityWindowInput,
  existing: AvailabilityWindowInput[],
  now = Date.now()
) {
  const startsAt = new Date(candidate.starts_at).getTime();
  const endsAt = new Date(candidate.ends_at).getTime();
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt)) return "Choose a valid start and end time.";
  if (startsAt < now - 60_000) return "Availability cannot start in the past.";
  if (endsAt <= startsAt) return "End time must be after start time.";
  if (endsAt - startsAt > 31 * 24 * 60 * 60 * 1000) return "An availability window cannot exceed 31 days.";
  const overlaps = existing.some((window) => {
    const existingStart = new Date(window.starts_at).getTime();
    const existingEnd = new Date(window.ends_at).getTime();
    return startsAt < existingEnd && endsAt > existingStart;
  });
  return overlaps ? "This window overlaps existing availability." : null;
}

export function defaultAvailabilityWindow(now = new Date()) {
  const start = new Date(now);
  start.setSeconds(0, 0);
  start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15);
  if (start.getTime() <= now.getTime()) start.setMinutes(start.getMinutes() + 15);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  return { start, end };
}

export type VisitDutyChecklistInput = {
  start_time?: string | null;
  logistics?: {
    transportation_mode?: string | null;
    return_plan?: string | null;
    mobility_aids?: string[] | null;
    mobility_notes?: string | null;
    onsite_contact_name?: string | null;
    arrival_instructions?: string | null;
  } | null;
};

export type VisitDutyChecklistSection = {
  title: string;
  items: string[];
};

export function buildVisitDutyChecklist(job: VisitDutyChecklistInput): VisitDutyChecklistSection[] {
  const logistics = job.logistics;
  const needsTransportPlan =
    !logistics?.transportation_mode || logistics.transportation_mode === "not_arranged";
  const needsReturnPlan = !logistics?.return_plan || logistics.return_plan === "not_arranged";
  const mobility = [
    ...(logistics?.mobility_aids ?? []),
    logistics?.mobility_notes ?? ""
  ].filter(Boolean);

  return [
    {
      title: "Before pickup or arrival",
      items: [
        job.start_time
          ? "Confirm the appointment time, travel window, and expected arrival buffer."
          : "Confirm the appointment time with operations before starting travel.",
        logistics?.arrival_instructions
          ? "Review residence access instructions before leaving."
          : "Ask operations for missing residence or facility access instructions.",
        needsTransportPlan
          ? "Clarify who is responsible for transportation before the visit begins."
          : "Confirm the outbound transportation plan and pickup handoff.",
        needsReturnPlan
          ? "Clarify the return or family pickup plan before leaving the patient."
          : "Confirm the return plan before the appointment ends."
      ]
    },
    {
      title: "At the hospital or appointment",
      items: [
        "Stay with the patient through check-in, waiting, appointment movement, and handoff points unless operations documents otherwise.",
        "Help the patient navigate the facility, communicate practical needs, and keep family or approved contacts updated through NurseBridges.",
        mobility.length
          ? "Prepare for the documented mobility support and walking pace."
          : "Assess practical mobility needs on arrival and escalate if support requirements are higher than expected.",
        logistics?.onsite_contact_name
          ? "Coordinate with the listed on-site contact when needed."
          : "Use operations messaging if an on-site contact is needed."
      ]
    },
    {
      title: "Close-out and report",
      items: [
        "Record each required checkpoint in order so dispatch and family updates stay accurate.",
        "Document practical outcomes: arrival, appointment progress, transportation outcome, handoff, and follow-up tasks.",
        "Do not enter diagnoses, full medical history, policy numbers, payment details, or access codes in the report.",
        "Submit the visit report before marking care complete."
      ]
    }
  ];
}
