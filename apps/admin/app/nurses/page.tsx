"use client";

import { useEffect, useMemo, useState } from "react";
import { adminFetch } from "../../lib/adminAuthClient";
import { countVerificationStatuses, getVerificationReadiness } from "../../lib/nurseVerificationView";

type NurseRow = {
  id: string;
  license_number: string | null;
  verified: boolean;
  verification_status: string;
  verified_at: string | null;
  profile_name: string | null;
  profile_phone: string | null;
  created_at: string;
};

type VerificationDocument = {
  id: string;
  document_type: string;
  status: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
};

export default function NursesPage() {
  const [nurses, setNurses] = useState<NurseRow[]>([]);
  const [documentsByNurse, setDocumentsByNurse] = useState<Record<string, VerificationDocument[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");

  const load = async () => {
    try {
      const res = await adminFetch("/api/admin/nurses");

      if (!res.ok) {
        setError("Unable to load nurses.");
        return;
      }

      const data = (await res.json()) as NurseRow[];
      setNurses(data);

      const documentEntries = await Promise.all(
        data.map(async (nurse) => {
          const docsRes = await adminFetch(`/api/admin/nurses/${nurse.id}/verification-documents`);
          if (!docsRes.ok) return [nurse.id, []] as const;
          const docsData = (await docsRes.json()) as { documents?: VerificationDocument[] };
          return [nurse.id, docsData.documents ?? []] as const;
        })
      );
      setDocumentsByNurse(Object.fromEntries(documentEntries));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load nurses.");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateVerification = async (id: string, status: "approved" | "rejected") => {
    const nurse = nurses.find((item) => item.id === id);
    const rejectionReason =
      status === "rejected"
        ? window.prompt(`Why is ${nurse?.profile_name ?? "this professional"} being rejected? This reason is sent to the nurse.`)
        : null;

    if (status === "rejected" && !rejectionReason?.trim()) {
      setError("Enter a rejection reason before rejecting a professional.");
      return;
    }

    const confirmed = window.confirm(
      status === "approved"
        ? `Approve ${nurse?.profile_name ?? "this professional"} for closed-beta opportunities?`
        : `Reject ${nurse?.profile_name ?? "this professional"} and send the reason to their account?`
    );
    if (!confirmed) return;

    setLoading(true);
    try {
      const res = await adminFetch("/api/admin/nurses/verify", {
        method: "POST",
        body: JSON.stringify({ nurse_id: id, status, rejection_reason: rejectionReason?.trim() })
      });

      if (!res.ok) {
        setError("Unable to update verification.");
        return;
      }

      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update verification.");
    } finally {
      setLoading(false);
    }
  };

  const counts = useMemo(() => countVerificationStatuses(nurses), [nurses]);
  const visibleNurses = useMemo(
    () => nurses.filter((nurse) => filter === "all" || nurse.verification_status === filter),
    [filter, nurses]
  );

  return (
    <>
    <section className="page-intro">
      <div><p className="eyebrow">Trust & safety</p><h2>Professional credentialing</h2><p>Review closed-beta eligibility while keeping documents private and every decision auditable.</p></div>
      <div className="compact-stats"><span><strong>{counts.pending}</strong><small>Pending</small></span><span><strong>{counts.approved}</strong><small>Approved</small></span><span><strong>{counts.rejected}</strong><small>Rejected</small></span><span><strong>{counts.total}</strong><small>Total</small></span></div>
    </section>
    <section className="data-section">
      <div className="section-heading"><div><p className="eyebrow">Review queue</p><h2>Credential decisions</h2></div><span className="privacy-pill">Private documents</span></div>
      <p className="section-note">Review submitted metadata without exposing private storage paths. Approval records beta eligibility only; it does not claim background-check or license-verification completion.</p>
      <div className="queue-toolbar">
        <div className="segmented" aria-label="Filter credential reviews">
          {(["pending", "approved", "rejected", "all"] as const).map((option) => (
            <button className={filter === option ? "active" : ""} key={option} onClick={() => setFilter(option)}>
              {option}
            </button>
          ))}
        </div>
      </div>
      {error ? <p className="notice">{error}</p> : null}
      <div className="table-shell"><table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Review readiness</th>
            <th>Document metadata</th>
            <th>Status</th>
            <th>Verified At</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {visibleNurses.map((nurse) => {
            const documents = documentsByNurse[nurse.id] ?? [];
            const readiness = getVerificationReadiness(nurse, documents);
            return (
            <tr key={nurse.id}>
              <td><strong>{nurse.profile_name ?? "Unnamed professional"}</strong><div className="table-meta">Joined {new Date(nurse.created_at).toLocaleDateString()}</div><div className="table-meta">License ending {nurse.license_number ? nurse.license_number.slice(-4) : "not provided"}</div></td>
              <td>
                <span className={`badge verification-${readiness.tone}`}>{readiness.label}</span>
                <div className="table-meta">{readiness.reason}</div>
              </td>
              <td>
                {documents.length === 0
                  ? "-"
                  : documents.map((document) => (
                    <div key={document.id}>
                        {document.document_type} ({document.status}){document.reviewed_at ? ` · reviewed ${new Date(document.reviewed_at).toLocaleDateString()}` : ""}
                        {document.rejection_reason ? <div className="table-meta">Reason on file</div> : null}
                      </div>
                    ))}
              </td>
              <td>
                <span className="badge">{nurse.verification_status}</span>
              </td>
              <td>{nurse.verified_at ? new Date(nurse.verified_at).toLocaleDateString() : "-"}</td>
              <td>
                <div className="inline-actions"><button
                  className="button compact"
                  onClick={() => updateVerification(nurse.id, "approved")}
                  disabled={loading}
                >
                  Approve
                </button>
                <button
                  className="button secondary compact"
                  onClick={() => updateVerification(nurse.id, "rejected")}
                  disabled={loading}
                >
                  Reject
                </button></div>
              </td>
            </tr>
            );
          })}
          {visibleNurses.length === 0 ? <tr><td colSpan={6}>No credential records match this filter.</td></tr> : null}
        </tbody>
      </table></div>
    </section>
    </>
  );
}
