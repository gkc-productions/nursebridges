import type { Metadata } from "next";
import Link from "next/link";
import { SERVICE_AREA_LABEL } from "../../lib/site";

export const metadata: Metadata = {
  title: "For registered nurses",
  description: "How NurseBridges is planning its RN appointment-companion role in the Atlanta metro area. Applications are not open through this website.",
  alternates: { canonical: "/nurses" }
};

// Everything below describes the planned role. Today the NurseBridges Care app
// shows an open opportunities list that approved nurses apply to, and payouts are
// not enabled, so neither managed matching nor pay display may be stated as fact.
const role = [
  "Prepare a visit plan with the patient or family before the appointment",
  "Accompany the patient as their support person and help with check-in and wayfinding",
  "Help the patient ask their prepared questions and understand the care team's instructions",
  "Record each step of the visit and complete a structured summary afterward",
  "Confirm safe return or handoff, and escalate anything urgent or out of scope"
];

const notRole = [
  "Driving patients in your own vehicle",
  "Giving or changing medications, or performing procedures",
  "Diagnosing, prescribing, or interpreting results",
  "Lifting or complex transfers",
  "Negotiating rates with patients or collecting payment"
];

export default function NursesPage() {
  return (
    <>
      <div className="container narrow">
        <div className="page-head">
          <p className="eyebrow">For registered nurses · {SERVICE_AREA_LABEL}</p>
          <h1>Appointment accompaniment, planned around nursing judgment</h1>
          <p>
            NurseBridges plans to build a small team of registered nurses to accompany adults to outpatient appointments.
            It is being designed as a managed service with clear scope, not an open gig marketplace. Nothing on this page
            is operating yet.
          </p>
        </div>
      </div>

      <section className="section" style={{ paddingTop: 16 }}>
        <div className="container grid-2">
          <div className="card">
            <p className="card-label">The planned role</p>
            <h2>What the work would involve</h2>
            <ul className="check-list">{role.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
          <div className="card">
            <p className="card-label">Outside the planned role</p>
            <h2>What you wouldn't be asked to do</h2>
            <ul className="x-list">{notRole.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">How it's being designed</p>
            <h2>Planned structure that supports the nurse</h2>
            <p>These are design goals for the service, not features available today.</p>
          </div>
          <div className="grid-3">
            <div className="card"><h3>People would match visits</h3><p>Our operations team would review each request and decide which nurse is assigned. Nurses would not bid on price.</p></div>
            <div className="card"><h3>Pay shown before you accept</h3><p>The plan is for you to see the pay for a visit before accepting it. Patients would not negotiate rates with you, and you would not collect payment. Pay and payouts are not set up yet.</p></div>
            <div className="card"><h3>Support during visits</h3><p>Visit checkpoints and a structured report are being built into our nurse app. The plan also includes a clear way to escalate to an operations lead when something is out of scope.</p></div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container narrow">
          <div className="callout">
            <p className="eyebrow">Applications</p>
            <h2>We're not accepting nurse applications through this website yet</h2>
            <p>
              Nurse onboarding is planned to happen in a separate NurseBridges Care app, which is not publicly available.
              That app is built so that a nurse can't take on visits until an operator has reviewed and approved their
              credentials. The credential requirements for the service are still being finalized.
            </p>
            <p>
              Looking for support for yourself or a family member instead? <Link href="/early-access">Request early access</Link>.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
