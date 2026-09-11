import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getDispatchState,
  getDispatchStateLabel,
  getLastActivityAt,
  getNextDispatcherAction,
  sortDispatchQueue
} from "../lib/jobQueueView";

const now = new Date("2026-08-15T12:00:00Z");

describe("admin dispatch queue view", () => {
  it("prioritizes overdue and soon open requests ahead of routine work", () => {
    const jobs = sortDispatchQueue(
      [
        {
          id: "assigned",
          status: "assigned",
          start_time: "2026-08-15T14:00:00Z",
          created_at: "2026-08-15T09:00:00Z",
          applicant_count: 1,
          nurse_name: "Nurse One"
        },
        {
          id: "future",
          status: "open",
          start_time: "2026-08-20T14:00:00Z",
          created_at: "2026-08-15T08:00:00Z",
          applicant_count: 0
        },
        {
          id: "overdue",
          status: "open",
          start_time: "2026-08-15T11:00:00Z",
          created_at: "2026-08-15T10:00:00Z",
          applicant_count: 2,
          approved_applicant_count: 1
        },
        {
          id: "soon",
          status: "open",
          start_time: "2026-08-16T10:00:00Z",
          created_at: "2026-08-15T07:00:00Z",
          applicant_count: 0
        }
      ],
      now
    );

    assert.deepEqual(
      jobs.map((job) => job.id),
      ["overdue", "soon", "future", "assigned"]
    );
  });

  it("explains the next dispatcher action from assignment and applicant state", () => {
    const readyJob = {
      id: "ready",
      status: "open",
      start_time: "2026-08-18T12:00:00Z",
      created_at: "2026-08-15T12:00:00Z",
      applicant_count: 2,
      approved_applicant_count: 1
    };

    assert.equal(getDispatchState(readyJob, now), "ready_to_assign");
    assert.equal(getDispatchStateLabel("ready_to_assign"), "Ready to assign");
    assert.equal(getNextDispatcherAction(readyJob, now), "Assign approved nurse");
    assert.equal(
      getNextDispatcherAction({ ...readyJob, status: "assigned", nurse_name: "Avery Nurse" }, now),
      "Track assigned visit"
    );
  });

  it("uses audit activity before falling back to update and creation times", () => {
    assert.equal(
      getLastActivityAt({
        id: "job-1",
        status: "open",
        start_time: null,
        created_at: "2026-08-15T08:00:00Z",
        updated_at: "2026-08-15T09:00:00Z",
        last_activity_at: "2026-08-15T10:00:00Z",
        applicant_count: 0
      }),
      "2026-08-15T10:00:00.000Z"
    );
  });
});
