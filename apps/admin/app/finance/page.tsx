"use client";

import { useEffect, useRef, useState } from "react";
import { adminFetch } from "../../lib/adminAuthClient";
import { validQuoteDraft } from "../../lib/quoteDraftCommand";
import { prepareQuoteReceipt, readQuoteReceipt, retireQuoteReceipt, type QuoteReceipt } from "../../lib/quoteDraftRetry";

type Quote = { id: string; job_id: string; version: number; patient_total_cents: number; guaranteed_cents: number | null; included_minutes: number; status: string; created_at: string };
type Earning = { id: string; job_id: string; nurse_user_id: string; guaranteed_cents: number; adjustment_cents: number; status: string };
type CareRequest = { id: string; title: string; status: string; assigned_nurse_user_id: string | null; latest_quote_version: number };
type Ledger = { actor_id: string; ledger_enabled: boolean; payment_processing_enabled: boolean; quotes: Quote[]; earnings: Earning[]; requests: CareRequest[] };
const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const cents = (value: string) => /^\d+(\.\d{1,2})?$/.test(value.trim()) ? Math.round(Number(value) * 100) : NaN;
const receiptKey = (actor: string) => `nursebridges.quote-retry.v1.${actor}`;

export default function FinancePage() {
  const [data, setData] = useState<Ledger | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [jobId, setJobId] = useState("");
  const [patientTotal, setPatientTotal] = useState("");
  const [includedMinutes, setIncludedMinutes] = useState("180");
  const [guaranteedPayout, setGuaranteedPayout] = useState("");
  const [overtimeIncrement, setOvertimeIncrement] = useState("");
  const [pending, setPending] = useState<QuoteReceipt | null>(null);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  const load = async () => {
    const response = await adminFetch("/api/admin/finance");
    if (!response.ok) throw new Error("Unable to load the commercial ledger.");
    const result = await response.json() as Ledger;
    setData(result);
    try {
      const receipt = readQuoteReceipt(sessionStorage.getItem(receiptKey(result.actor_id)));
      setPending(receipt && !receipt.confirmed && !receipt.retired ? receipt : null);
      setStorageBlocked(false);
      if (receipt && !receipt.confirmed && !receipt.retired) {
        const c = receipt.command;
        setJobId(c.job_id); setPatientTotal((c.patient_total_cents / 100).toFixed(2));
        setIncludedMinutes(String(c.included_minutes)); setGuaranteedPayout((c.guaranteed_cents / 100).toFixed(2));
        setOvertimeIncrement((c.overtime_increment_cents / 100).toFixed(2));
      }
    } catch {
      setStorageBlocked(true);
      throw new Error("Retry storage is unavailable or unreadable. Reconcile saved attempts with operations before creating another draft.");
    }
    return result;
  };
  useEffect(() => { void load().catch(cause => setError(cause.message)); }, []);
  const selected = data?.requests.find(request => request.id === jobId);
  const totalCents = cents(patientTotal);
  const guaranteeCents = cents(guaranteedPayout);
  const overtimeCents = overtimeIncrement.trim() === "" ? 0 : cents(overtimeIncrement);
  const reserveCents = totalCents - guaranteeCents;
  const draftInput = {
    job_id: jobId, request_key: "00000000-0000-4000-8000-000000000000",
    expected_version: selected?.latest_quote_version ?? -1, expected_nurse_id: selected?.assigned_nurse_user_id ?? null,
    patient_total_cents: totalCents, included_minutes: Number(includedMinutes),
    guaranteed_cents: guaranteeCents, overtime_increment_cents: overtimeCents
  };
  const locked = !data?.ledger_enabled || saving || Boolean(pending) || storageBlocked;
  const prepareRevision = async () => {
    if (!pending || inFlight.current) return;
    inFlight.current = true; setSaving(true); setError(null);
    try {
      const fresh = await load();
      if (fresh.actor_id !== data?.actor_id) throw new Error("The signed-in admin changed. Review this session's saved attempt before continuing.");
      const current = fresh.requests.find(request => request.id === pending.command.job_id);
      if (!current) throw new Error("This request is no longer available for drafting. Operations must reconcile the saved attempt.");
      const receipt = retireQuoteReceipt(pending, current.latest_quote_version);
      sessionStorage.setItem(receiptKey(fresh.actor_id), JSON.stringify(receipt));
      setPending(null);
      setMessage("Ledger refreshed. Review the existing quotes before creating a revision. No quote was voided or charged.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to prepare a revision."); }
    finally { inFlight.current = false; setSaving(false); }
  };
  const createDraft = async () => {
    if (!data || inFlight.current || storageBlocked) return;
    inFlight.current = true; setSaving(true); setError(null); setMessage(null);
    try {
      const key = receiptKey(data.actor_id);
      const previous = readQuoteReceipt(sessionStorage.getItem(key));
      // A saved uncertain attempt always uses its original payload and version.
      const receipt = pending ?? prepareQuoteReceipt({ ...draftInput, request_key: crypto.randomUUID() }, previous);
      sessionStorage.setItem(key, JSON.stringify(receipt));
      setPending(receipt.confirmed ? null : receipt);
      const response = await adminFetch("/api/admin/finance", { method: "POST", body: JSON.stringify(receipt.command) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to confirm the draft. Retry the saved attempt.");
      sessionStorage.setItem(key, JSON.stringify({ ...receipt, confirmed: true }));
      setPending(null);
      setMessage(`Draft quote v${result.quote.version} confirmed. No charge was made.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to confirm the draft. Retry the saved attempt.");
    } finally { inFlight.current = false; setSaving(false); }
  };

  return <>
    <section className="page-intro"><div><p className="eyebrow">Controlled commercial readiness</p><h2>Quotes and nurse earnings</h2><p>Versioned package-price and guaranteed-payout records. No patient bidding, card data, or automated money movement.</p></div></section>
    <div className="session-notice"><span aria-hidden="true">!</span><div><strong>{data?.ledger_enabled ? "Manual draft ledger enabled" : "Commercial writes are locked"}</strong><p>Payment processing remains disabled until licensing, insurance, workforce, privacy, pricing, accounting, and operating approvals are documented.</p></div></div>
    {error ? <p className="notice" role="alert">{error}</p> : null}
    {message ? <p className="success-notice" role="status">{message}</p> : null}
    {pending ? <div className="session-notice"><div><strong>Saved draft awaiting confirmation</strong><p>Retry sends the same attempt, not another quote. Reference: {pending.command.request_key}. To change details after a conflict, refresh and review the ledger first. Preparing a revision does not void any existing quote.</p><button className="button secondary" disabled={saving || storageBlocked} onClick={() => void prepareRevision()}>Refresh and prepare a revision</button></div></div> : null}
    <section className="data-section">
      <div className="section-heading"><div><p className="eyebrow">Pricing responsibility</p><h2>Create a package quote draft</h2><p>The care team reviews scope, duration, transportation, nurse guarantee, and costs. Patients never bid for care.</p></div><button className="button secondary" disabled={saving} onClick={() => void load().catch(cause => setError(cause.message))}>Refresh ledger</button></div>
      <div className="dashboard-grid">
        <article className="queue-panel">
          <label>Care request<select value={jobId} disabled={locked} onChange={event => setJobId(event.target.value)}><option value="">Select a request</option>{pending && !selected ? <option value={jobId}>Saved request · retry only</option> : null}{(data?.requests ?? []).map(request => <option value={request.id} key={request.id}>{request.title} · {request.status}</option>)}</select></label>
          <label>Patient package total ($)<input inputMode="decimal" value={patientTotal} disabled={locked} onChange={event => setPatientTotal(event.target.value)} /></label>
          <label>Included care time (30–1440 minutes)<input inputMode="numeric" value={includedMinutes} disabled={locked} onChange={event => setIncludedMinutes(event.target.value)} /></label>
          <label>Nurse guaranteed amount ($)<input inputMode="decimal" value={guaranteedPayout} disabled={locked} onChange={event => setGuaranteedPayout(event.target.value)} /></label>
          <label>Each additional 30 minutes ($)<input inputMode="decimal" value={overtimeIncrement} disabled={locked} onChange={event => setOvertimeIncrement(event.target.value)} /></label>
          {selected && !selected.assigned_nurse_user_id ? <p className="section-note">No nurse is assigned. This stores the intended guarantee on the quote only; it does not create payable earnings or assign a nurse.</p> : null}
          <button className="button" disabled={!data?.ledger_enabled || saving || storageBlocked || (!pending && !validQuoteDraft(draftInput))} onClick={() => void createDraft()}>{saving ? "Confirming…" : pending ? "Retry saved draft" : "Create draft quote"}</button>
        </article>
        <article className="queue-panel"><h3>Draft economics</h3><dl className="detail-list compact">
          <div><dt>Patient total</dt><dd>{Number.isFinite(totalCents) ? money(totalCents) : "Enter an amount"}</dd></div>
          <div><dt>Nurse guarantee</dt><dd>{Number.isFinite(guaranteeCents) ? money(guaranteeCents) : "Enter an amount"}</dd></div>
          <div><dt>Operating reserve before costs</dt><dd className={reserveCents < 0 ? "overdue-text" : ""}>{Number.isFinite(reserveCents) ? money(reserveCents) : "—"}</dd></div>
          <div><dt>Payment activity</dt><dd>None — draft ledger only</dd></div>
        </dl><p className="section-note">Reserve is not profit. It must cover insurance, support, technology, payment fees, taxes, cancellations, service recovery, and other approved costs.</p></article>
      </div>
    </section>
    <section className="data-section"><div className="section-heading"><h2>Versioned quotes</h2></div><div className="table-shell"><table><thead><tr><th>Request</th><th>Version</th><th>Package</th><th>Intended guarantee</th><th>Included time</th><th>Status</th><th>Created</th></tr></thead><tbody>
      {(data?.quotes ?? []).map(quote => <tr key={quote.id}><td>{quote.job_id}</td><td>v{quote.version}</td><td>{money(quote.patient_total_cents)}</td><td>{quote.guaranteed_cents == null ? "Legacy — not recorded" : money(quote.guaranteed_cents)}</td><td>{quote.included_minutes} min</td><td>{quote.status}</td><td>{new Date(quote.created_at).toLocaleString()}</td></tr>)}
    </tbody></table></div></section>
    <section className="data-section"><div className="section-heading"><h2>Guaranteed earnings records</h2></div><div className="table-shell"><table><thead><tr><th>Request</th><th>Nurse</th><th>Guaranteed</th><th>Adjustment</th><th>Status</th></tr></thead><tbody>
      {(data?.earnings ?? []).map(earning => <tr key={earning.id}><td>{earning.job_id}</td><td>{earning.nurse_user_id}</td><td>{money(earning.guaranteed_cents)}</td><td>{money(earning.adjustment_cents)}</td><td>{earning.status}</td></tr>)}
    </tbody></table></div></section>
  </>;
}
