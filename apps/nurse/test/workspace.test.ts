import assert from "node:assert/strict";
import test from "node:test";
import { activeVisitAccess, visitDraftPolicy } from "../src/workspace";
import { requestJson } from "../src/request";

test("cancelled, completed, reassigned, missing and unconfirmed visits cannot accept nurse writes", () => {
  const job = { status: "assigned", assigned_nurse_user_id: "nurse-a" };
  assert.equal(activeVisitAccess(job, "nurse-a").allowed, true);
  for (const status of ["cancelled", "completed", "open", "unknown"]) {
    const result = activeVisitAccess({ ...job, status }, "nurse-a");
    assert.equal(result.allowed, false);
    assert.ok(result.message);
  }
  assert.equal(activeVisitAccess(job, "nurse-b").allowed, false);
  assert.equal(activeVisitAccess(job, "").allowed, false);
  assert.equal(activeVisitAccess(undefined, "nurse-a").allowed, false);
  assert.equal(activeVisitAccess(job, "nurse-a", false).allowed, false);
  // A lifecycle change must not change the same-visit draft preservation policy.
  assert.equal(visitDraftPolicy("visit-a", "visit-a", true, "Unsent"), "preserve");
});

test("care requests handle success, upstream errors, cancellation, and timeout without leaking bodies", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ jobs: [] }));
    assert.deepEqual(await requestJson("https://example.test/jobs"), { jobs: [] });
    globalThis.fetch = async () => new Response(null, { status: 204 });
    assert.deepEqual(await requestJson("https://example.test/action"), {});
    globalThis.fetch = async () => new Response("<html>private upstream details</html>", { status: 502 });
    await assert.rejects(requestJson("https://example.test/jobs"), { message: "The care service returned an unexpected response. Please try again." });
    globalThis.fetch = async () => new Response(JSON.stringify({ error: "private upstream details" }), { status: 409 });
    await assert.rejects(requestJson("https://example.test/action"), /This visit changed/);
    globalThis.fetch = async () => { throw new TypeError("Network request failed"); };
    await assert.rejects(requestJson("https://example.test/jobs"), /Check your connection/);
    globalThis.fetch = async (_url, init) => new Promise((_resolve, reject) => {
      if (init?.signal?.aborted) reject(new Error("aborted"));
      else init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
    await assert.rejects(requestJson("https://example.test/action", {}, 5), /check whether your action was saved/);
    const cancelled = new AbortController();
    cancelled.abort();
    await assert.rejects(requestJson("https://example.test/action", { signal: cancelled.signal }), /request was interrupted/);
  } finally { globalThis.fetch = originalFetch; }
});
import { visitReadiness, visitCheckpointOrder } from "../src/workspace";

test("visit readiness requires handoff before submission and all checkpoints before completion", () => {
  const input = { jobStatus: "assigned", events: [] as Array<{ event_type: string }>, reportStatus: "draft", reportDirty: false, reportFields: ["Summary", "Instructions", "Owner and task", "Safe handoff"], messageDraft: "" };
  assert.equal(visitReadiness(input).canSubmit, false);
  const handoff = { ...input, events: visitCheckpointOrder.slice(0, -1).map((event_type) => ({ event_type })) };
  assert.equal(visitReadiness(handoff).canSubmit, true);
  assert.equal(visitReadiness({ ...handoff, reportStatus: "submitted" }).canComplete, false);
  const complete = { ...handoff, events: visitCheckpointOrder.map((event_type) => ({ event_type })), reportStatus: "submitted" };
  assert.equal(visitReadiness(complete).canSubmit, true);
  assert.equal(visitReadiness(complete).canComplete, true);
  assert.equal(visitReadiness({ ...complete, reportDirty: true }).canComplete, false);
  assert.equal(visitReadiness({ ...complete, messageDraft: "Unsent" }).canComplete, false);
  assert.equal(visitReadiness({ ...complete, reportFields: ["Summary", " ", "Follow-up", "Handoff"] }).canComplete, false);
  for (const jobStatus of ["completed", "cancelled", "open"]) {
    assert.equal(visitReadiness({ ...complete, jobStatus }).canComplete, false);
    assert.equal(visitReadiness({ ...complete, jobStatus }).canSubmit, false);
  }
});

test("duplicate and escalation events never inflate visit progress or bypass missing steps", () => {
  const state = visitReadiness({ jobStatus: "assigned", events: [{ event_type: "pre_visit_confirmed" }, { event_type: "pre_visit_confirmed" }, { event_type: "escalation_requested" }, { event_type: "patient_handoff" }], reportStatus: "submitted", reportDirty: false, reportFields: ["a", "b", "c", "d"], messageDraft: "" });
  assert.equal(state.completedCount, 2);
  assert.equal(state.next, "en_route");
  assert.equal(state.canSubmit, false);
  assert.equal(state.canComplete, false);
});

test("checkpoint refresh keeps unfinished report and allows same-visit messaging", () => {
  assert.equal(visitDraftPolicy("visit-a", "visit-a", true, ""), "preserve");
  assert.equal(visitDraftPolicy("visit-a", "visit-a", true, "Unsent message"), "preserve");
  assert.equal(visitDraftPolicy("visit-a", "visit-a", false, "Unsent message"), "replace");
});

test("another visit cannot receive an unfinished report or coordination message", () => {
  assert.equal(visitDraftPolicy("visit-a", "visit-b", true, ""), "blocked");
  assert.equal(visitDraftPolicy("visit-a", "visit-b", false, "Unsent message"), "blocked");
  assert.equal(visitDraftPolicy("visit-a", "visit-b", false, "  "), "replace");
  assert.equal(visitDraftPolicy(null, "visit-b", false, ""), "replace");
});
import { buildVisitDutyChecklist, defaultAvailabilityWindow, groupAssignedJobs, nextVisitCheckpoint, nurseReadiness, partitionNurseJobs, validateAvailabilityWindow } from "../src/workspace";

test("nurse readiness never exposes opportunities before approval", () => {
  assert.deepEqual(nurseReadiness(null), { ready: false, next: "profile" });
  assert.deepEqual(nurseReadiness({ verification_status: "pending", onboarding_step: "review" }), { ready: false, next: "review" });
  assert.deepEqual(nurseReadiness({ verification_status: "approved", onboarding_step: "complete" }), { ready: true, next: "opportunities" });
});

test("visit checkpoints advance in the required safety order", () => {
  assert.equal(nextVisitCheckpoint([]), "pre_visit_confirmed");
  assert.equal(nextVisitCheckpoint([{ event_type: "pre_visit_confirmed" }, { event_type: "en_route" }]), "arrived");
});

test("nurse jobs are separated into opportunities and assigned schedule", () => {
  const result = partitionNurseJobs([
    { id: "open", status: "open" },
    { id: "mine", status: "assigned", assigned_nurse_user_id: "nurse" },
    { id: "other", status: "assigned", assigned_nurse_user_id: "other" },
    { id: "done", status: "completed", assigned_nurse_user_id: "nurse" }
  ], "nurse");
  assert.deepEqual(result.opportunities.map((job) => job.id), ["open"]);
  assert.deepEqual(result.assigned.map((job) => job.id), ["mine"]);
});

test("availability windows reject past, reversed, and overlapping ranges", () => {
  const now = new Date("2026-08-21T12:00:00.000Z").getTime();
  const existing = [{ starts_at: "2026-08-21T14:00:00.000Z", ends_at: "2026-08-21T18:00:00.000Z", timezone: "America/New_York", recurrence: "none" as const }];
  assert.equal(validateAvailabilityWindow({ ...existing[0], starts_at: "2026-08-21T11:00:00.000Z" }, [], now), "Availability cannot start in the past.");
  assert.equal(validateAvailabilityWindow({ ...existing[0], ends_at: "2026-08-21T13:00:00.000Z" }, [], now), "End time must be after start time.");
  assert.equal(validateAvailabilityWindow({ ...existing[0], starts_at: "2026-08-21T17:00:00.000Z", ends_at: "2026-08-21T19:00:00.000Z" }, existing, now), "This window overlaps existing availability.");
  assert.equal(validateAvailabilityWindow({ ...existing[0], starts_at: "2026-08-21T18:00:00.000Z", ends_at: "2026-08-21T20:00:00.000Z" }, existing, now), null);
});

test("default availability starts on a future quarter hour for four hours", () => {
  const window = defaultAvailabilityWindow(new Date("2026-08-21T12:07:23.000Z"));
  assert.equal(window.start.toISOString(), "2026-08-21T12:15:00.000Z");
  assert.equal(window.end.toISOString(), "2026-08-21T16:15:00.000Z");
});

test("assigned visits are grouped into today, upcoming, and scheduling attention", () => {
  const groups = groupAssignedJobs([
    { id: "today", start_time: "2026-08-21T15:00:00.000Z" },
    { id: "upcoming", start_time: "2026-08-23T15:00:00.000Z" },
    { id: "missing", start_time: null },
    { id: "past", start_time: "2026-08-20T15:00:00.000Z" }
  ], new Date("2026-08-21T12:00:00.000Z"));
  assert.deepEqual(groups.today.map((job) => job.id), ["today"]);
  assert.deepEqual(groups.upcoming.map((job) => job.id), ["upcoming"]);
  assert.deepEqual(groups.needsScheduling.map((job) => job.id), ["past", "missing"]);
});

test("visit duty checklist explains hospital accompaniment and close-out responsibilities", () => {
  const checklist = buildVisitDutyChecklist({
    start_time: "2026-08-21T15:00:00.000Z",
    logistics: {
      transportation_mode: "medical_transport",
      return_plan: "round_trip",
      mobility_aids: ["walker"],
      mobility_notes: "Slow pace",
      onsite_contact_name: "Daughter",
      arrival_instructions: "Meet in lobby"
    }
  });

  assert.equal(checklist.length, 3);
  assert.equal(checklist[1]?.title, "At the hospital or appointment");
  assert.ok(checklist[1]?.items.some((item) => item.includes("check-in")));
  assert.ok(checklist[2]?.items.some((item) => item.includes("Submit the visit report")));
});

test("visit duty checklist calls out missing transportation and return plans", () => {
  const checklist = buildVisitDutyChecklist({
    logistics: {
      transportation_mode: "not_arranged",
      return_plan: "not_arranged"
    }
  });

  assert.ok(checklist[0]?.items.some((item) => item.includes("responsible for transportation")));
  assert.ok(checklist[0]?.items.some((item) => item.includes("return or family pickup plan")));
});
