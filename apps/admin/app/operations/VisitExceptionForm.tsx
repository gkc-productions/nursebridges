"use client";
import { useState } from "react";
import { adminFetch } from "../../lib/adminAuthClient";
import { interruptionKinds, parseVisitResolution } from "../../lib/visitException";

export function VisitExceptionForm({ item, onResolved }: { item: { id: string; version: number; status: string; interruption_kind?: string | null; handoff_status?: string | null; handoff_note: string | null; resolution_summary: string | null; follow_up_plan?: string | null }; onResolved(): void }) {
  const [kind, setKind] = useState(item.interruption_kind ?? "");
  const [handoff, setHandoff] = useState("unconfirmed");
  const [evidence, setEvidence] = useState(item.handoff_note ?? "");
  const [summary, setSummary] = useState(item.resolution_summary ?? "");
  const [followUp, setFollowUp] = useState(item.follow_up_plan ?? "");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const payload = { expected_version: item.version, interruption_kind: kind, handoff_status: handoff, handoff_note: evidence, resolution_summary: summary, follow_up_plan: followUp };
  const resolve = async () => {
    if (!parseVisitResolution(payload) || saving) return;
    setSaving(true); setMessage("");
    try {
      const response = await adminFetch(`/api/admin/operations/${item.id}/resolve`, { method: "POST", body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) { setMessage(data.error ?? "Unable to resolve. Refresh before retrying."); return; }
      setMessage("Exception resolved. Visit completion, charges, and assignment were not changed.");
      onResolved();
    } catch { setMessage("Connection interrupted. Refresh the case to check whether it saved before retrying."); }
    finally { setSaving(false); }
  };
  if (["resolved", "closed"].includes(item.status)) return <section className="queue-panel"><h3>Saved exception disposition</h3><dl><dt>Reason</dt><dd>{item.interruption_kind ?? "Legacy case — not classified"}</dd><dt>Handoff outcome</dt><dd>{item.handoff_status ?? "Not documented"}</dd><dt>Follow-up</dt><dd>{item.follow_up_plan ?? "Not documented"}</dd></dl><p>This does not certify care completion or authorize a charge.</p></section>;
  return <section className="queue-panel"><h3>Resolve an interrupted visit</h3>
    <p>Only the assigned case owner or an authorized supervisor may resolve. Leave the case active if safety or handoff is unconfirmed. This action does not complete or cancel care, assign a replacement, or charge the patient.</p>
    <fieldset disabled={saving}><legend>Exception disposition</legend>
      <label>Reason<select value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Select reason</option>{interruptionKinds.map((kind) => <option key={kind} value={kind}>{kind.replaceAll("_", " ")}</option>)}</select></label>
      <label>Patient handoff<select value={handoff} onChange={(e) => setHandoff(e.target.value)}><option value="unconfirmed">Unconfirmed — keep case open</option><option value="confirmed">Confirmed with receiving person/team</option><option value="not_required">Not required — explain why</option></select></label>
      <label>Handoff evidence or reason not required<textarea maxLength={2000} value={evidence} onChange={(e) => setEvidence(e.target.value)} /></label>
      <label>Resolution summary<textarea maxLength={4000} value={summary} onChange={(e) => setSummary(e.target.value)} /></label>
      <label>Follow-up owner, next action, and deadline<textarea maxLength={2000} value={followUp} onChange={(e) => setFollowUp(e.target.value)} /></label>
      <p>Use minimum necessary coordination details. Do not enter access codes, payment details, or a full medical history.</p>
      <button className="button" disabled={!parseVisitResolution(payload)} onClick={() => void resolve()}>Resolve exception only</button>
    </fieldset>{message ? <p role="status">{message}</p> : null}
  </section>;
}

export function CreateVisitException({ onCreated }: { onCreated(): void }) {
  const [jobId, setJobId] = useState("");
  const [kind, setKind] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const create = async () => {
    setBusy(true); setMessage("");
    try {
      const response = await adminFetch("/api/admin/operations", { method: "POST", body: JSON.stringify({ case_type: "support", subject_type: "job", subject_id: jobId.trim(), title: `Visit exception: ${kind.replaceAll("_", " ")}`, interruption_kind: kind, claim: true }) });
      if (!response.ok) { setMessage("Unable to open exception. Verify the visit ID and refresh the queue before retrying."); return; }
      setJobId(""); setKind(""); setMessage("Exception opened and assigned to you. Open its case to document the outcome."); onCreated();
    } catch { setMessage("Connection interrupted. Check the queue before retrying to avoid a duplicate case."); }
    finally { setBusy(false); }
  };
  return <details className="queue-panel"><summary>Open a visit exception / no-show case</summary><fieldset disabled={busy}><legend>Link and claim an exception</legend>
    <label>Visit ID<input value={jobId} onChange={(e) => setJobId(e.target.value)} /></label>
    <label>Reason<select value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Select reason</option>{interruptionKinds.map((kind) => <option key={kind} value={kind}>{kind.replaceAll("_", " ")}</option>)}</select></label>
    <button className="button" disabled={!kind || !/^[0-9a-f-]{36}$/i.test(jobId.trim())} onClick={() => void create()}>Open and claim case</button>
  </fieldset>{message ? <p role="status">{message}</p> : null}</details>;
}
