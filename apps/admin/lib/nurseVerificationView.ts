export type VerificationDocumentSummary = {
  status: string;
  document_type: string | null;
  reviewed_at?: string | null;
};

export type VerificationNurseSummary = {
  verification_status: string;
  created_at: string;
};

export type VerificationReadiness = {
  label: string;
  tone: "ready" | "pending" | "blocked" | "complete";
  reason: string;
};

export function getVerificationReadiness(
  nurse: VerificationNurseSummary,
  documents: VerificationDocumentSummary[]
): VerificationReadiness {
  if (nurse.verification_status === "approved") {
    return {
      label: "Approved",
      tone: "complete",
      reason: "Professional can apply to closed-beta requests."
    };
  }

  if (nurse.verification_status === "rejected") {
    return {
      label: "Needs resubmission",
      tone: "blocked",
      reason: "Professional is blocked until updated documents are reviewed."
    };
  }

  if (documents.some((document) => document.status === "pending")) {
    return {
      label: "Ready to review",
      tone: "ready",
      reason: "Pending document metadata is available for operator review."
    };
  }

  return {
    label: "Waiting on documents",
    tone: "pending",
    reason: "No pending credential document is available yet."
  };
}

export function countVerificationStatuses(nurses: VerificationNurseSummary[]) {
  return nurses.reduce(
    (counts, nurse) => {
      if (nurse.verification_status === "approved") counts.approved += 1;
      else if (nurse.verification_status === "rejected") counts.rejected += 1;
      else counts.pending += 1;
      counts.total += 1;
      return counts;
    },
    { pending: 0, approved: 0, rejected: 0, total: 0 }
  );
}
