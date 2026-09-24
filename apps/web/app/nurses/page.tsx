import type { Metadata } from "next";
import Link from "next/link";
import { SERVICE_AREA_LABEL } from "../../lib/site";

export const metadata: Metadata = {
  title: "For registered nurses",
  description: "How NurseBridges is planning its RN appointment-companion role in the Atlanta metro area. Applications are not open through this website.",
  alternates: { canonical: "/nurses" }
};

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
            NurseBridges is planning a small team of registered nurses to accompany adults to planned outpatient
            appointments. It is being designed as a managed service with clear scope, not an open gig marketplace.
          </p>
        </div>
      </div>

      <section className="section" style={{ paddingTop: 16 }}>
        <div className="container grid-2">
          <div className="card">
            <p className="card-label">The role</p>
            <h2>What the work involves</h2>
            <ul className="check-list">{role.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
          <div className="card">
            <p className="card-label">Outside the role</p>
            <h2>What you won't be asked to do</h2>
            <ul className="x-list">{notRole.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">How it's designed</p>
            <h2>Structure that supports the nurse</h2>
          </div>
          <div className="grid-3">
            <div className="card"><h3>People match visits</h3><p>Our operations team reviews each request and matches it to a nurse. There's no bidding and no open request feed.</p></div>
            <div className="card"><h3>Pay shown up front</h3><p>You see the pay for a visit before you accept it. Patients never negotiate rates with you, and you never collect payment.</p></div>
            <div className="card"><h3>Support during visits</h3><p>Visit checkpoints, a structured report, and a clear path to escalate to an operations lead when something is out of scope.</p></div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container narrow">
          <div className="callout">
            <p className="eyebrow">Applications</p>
            <h2>We're not accepting nurse applications through this website yet</h2>
            <p>
              Nurse onboarding happens in the separate NurseBridges Care app, which is invitation-only during the beta.
              Credential requirements are being finalized, and every nurse's credentials will be reviewed before any
              assignment.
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
