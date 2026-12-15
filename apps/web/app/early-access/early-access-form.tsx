"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { validateEarlyAccess, type EarlyAccessField } from "../../lib/earlyAccess";

type Status =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "error"; message: string; reference?: string }
  | { kind: "done" };

export default function EarlyAccessForm() {
  const [errors, setErrors] = useState<Partial<Record<EarlyAccessField, string>>>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const statusRef = useRef<HTMLDivElement>(null);
  // Until the script is running, a native submit would bypass validation and
  // send the details somewhere unintended, so the button starts disabled.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const submitting = status.kind === "submitting";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = new FormData(event.currentTarget);
    const input = {
      full_name: form.get("full_name"),
      email: form.get("email"),
      phone: form.get("phone"),
      service_area: form.get("service_area"),
      requester_type: form.get("requester_type"),
      contact_consent: form.get("contact_consent") === "yes",
      website: form.get("website") ?? ""
    };

    const validation = validateEarlyAccess(input);
    if (!validation.ok) {
      setErrors(validation.errors);
      setStatus({ kind: "error", message: "Please check the highlighted fields and try again." });
      requestAnimationFrame(() => statusRef.current?.focus());
      return;
    }

    setErrors({});
    setStatus({ kind: "submitting" });
    try {
      const response = await fetch("/api/early-access", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validation.payload)
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string; reference?: string; errors?: typeof errors };
      if (response.status === 202) {
        setStatus({ kind: "done" });
        return;
      }
      if (data.errors) setErrors(data.errors);
      setStatus({
        kind: "error",
        message: data.message ?? "We could not submit your request right now. Please try again later.",
        reference: data.reference
      });
    } catch {
      setStatus({ kind: "error", message: "We could not reach NurseBridges. Check your connection and try again." });
    }
    requestAnimationFrame(() => statusRef.current?.focus());
  }

  if (status.kind === "done") {
    return (
      <div className="success-card" role="status">
        <div className="success-icon" aria-hidden="true">✓</div>
        <h2>You're on the early-access list</h2>
        <p>We've saved your request so we can contact you if NurseBridges becomes available in your area. You don't need to send another request.</p>
        <p className="hint">To remove your request or stop contact, see the <a href="/privacy#remove">early-access privacy notice</a>.</p>
      </div>
    );
  }

  const invalid = (field: EarlyAccessField) => (errors[field] ? true : undefined);
  const describedBy = (field: EarlyAccessField, hint?: string) =>
    [hint, errors[field] ? `${field}-error` : undefined].filter(Boolean).join(" ") || undefined;
  const fieldError = (field: EarlyAccessField) =>
    errors[field] ? <span className="field-error" id={`${field}-error`}>{errors[field]}</span> : null;

  return (
    <form method="post" noValidate onSubmit={handleSubmit}>
      <div className="form-grid">
        <p className="privacy-note field-full">
          Please don't include diagnoses, medications, medical details, or documents. We only need to know how to reach you.
        </p>

        <div className="field">
          <label htmlFor="full_name">Full name</label>
          <input id="full_name" name="full_name" type="text" autoComplete="name" maxLength={80} required
            aria-invalid={invalid("full_name")} aria-describedby={describedBy("full_name")} />
          {fieldError("full_name")}
        </div>

        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" maxLength={254} required
            aria-invalid={invalid("email")} aria-describedby={describedBy("email")} />
          {fieldError("email")}
        </div>

        <div className="field">
          <label htmlFor="phone">Phone <span className="hint">(optional)</span></label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={32}
            aria-invalid={invalid("phone")} aria-describedby={describedBy("phone")} />
          {fieldError("phone")}
        </div>

        <div className="field">
          <label htmlFor="service_area">City or ZIP code</label>
          <input id="service_area" name="service_area" type="text" autoComplete="postal-code" maxLength={80} required
            aria-invalid={invalid("service_area")} aria-describedby={describedBy("service_area", "service_area-hint")} />
          <span className="hint" id="service_area-hint">We're starting in the Atlanta metro area.</span>
          {fieldError("service_area")}
        </div>

        <fieldset className="field field-full" aria-describedby={errors.requester_type ? "requester_type-error" : undefined}>
          <legend>Who is the request for?</legend>
          <div className="choice-row">
            <label className="choice"><input type="radio" name="requester_type" value="patient" /> Myself</label>
            <label className="choice"><input type="radio" name="requester_type" value="family" /> A family member</label>
          </div>
          {fieldError("requester_type")}
        </fieldset>

        <div className="hp-field" aria-hidden="true">
          <label htmlFor="website">Leave this field empty</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        <div className="field field-full">
          <label className="consent">
            <input type="checkbox" name="contact_consent" value="yes"
              aria-invalid={invalid("contact_consent")} aria-describedby={describedBy("contact_consent")} />
            <span>I agree that NurseBridges may contact me about early access.</span>
          </label>
          {fieldError("contact_consent")}
        </div>

        <div ref={statusRef} tabIndex={-1} className="field-full" aria-live="polite">
          {status.kind === "error" ? (
            <p className="form-status error" role="alert">
              {status.message}
              {status.reference ? <><br /><small>Reference: {status.reference}</small></> : null}
            </p>
          ) : null}
        </div>

        <div className="form-actions field-full">
          <button className="button button-primary" type="submit" disabled={!ready || submitting}>
            {submitting ? "Sending…" : "Request early access"}
          </button>
          <small>Requesting access does not create an account or reserve a visit.</small>
        </div>
      </div>
    </form>
  );
}
