import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countVerificationStatuses, getVerificationReadiness } from "../lib/nurseVerificationView";

describe("admin nurse verification view", () => {
  it("counts queue statuses for the verification console", () => {
    assert.deepEqual(
      countVerificationStatuses([
        { verification_status: "pending", created_at: "2026-08-01T00:00:00Z" },
        { verification_status: "approved", created_at: "2026-08-01T00:00:00Z" },
        { verification_status: "rejected", created_at: "2026-08-01T00:00:00Z" },
        { verification_status: "review", created_at: "2026-08-01T00:00:00Z" }
      ]),
      { pending: 2, approved: 1, rejected: 1, total: 4 }
    );
  });

  it("separates pending nurses with documents from pending nurses waiting on uploads", () => {
    assert.deepEqual(
      getVerificationReadiness(
        { verification_status: "pending", created_at: "2026-08-01T00:00:00Z" },
        [{ document_type: "rn_license", status: "pending" }]
      ),
      {
        label: "Ready to review",
        tone: "ready",
        reason: "Pending document metadata is available for operator review."
      }
    );

    assert.equal(
      getVerificationReadiness(
        { verification_status: "pending", created_at: "2026-08-01T00:00:00Z" },
        []
      ).label,
      "Waiting on documents"
    );
  });
});
