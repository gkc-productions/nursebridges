import type { Metadata } from "next";
import Link from "next/link";
import { SERVICE_AREA_LABEL } from "../lib/site";

// Service scope follows docs/product/rn-appointment-companion-decision-review.md
// ("Proposed Service Boundary"). Copy describes a planned service: nothing here
// may claim licensing, insurance, privacy-law compliance, screening results,
// hospital affiliation, or guaranteed outcomes (see test/copyClaims.test.ts).

export const metadata: Metadata = { alternates: { canonical: "/" } };

const before = [
  "Confirm the appointment time, location, department, and where to meet",
  "Check the transportation plan, including how you'll get home",
  "Review mobility, equipment, communication, and access needs",
  "Help organize the questions and papers you want to bring"
];

const during = [
  "Go with you to the appointment as your support person",
  "Help with check-in and finding your way around the facility",
  "Remind you of the questions you prepared",
  "Ask your care team to clarify their own instructions, and repeat them back",
  "Take notes, without diagnosing or interpreting results"
];

const after = [
  "Organize the written after-visit information you were given",
  "Write a visit summary that records instructions as your care team gave them",
  "List follow-up steps and who is responsible for each one",
  "Confirm you got home safely or were handed off to the right person",
  "Share updates only with the family members you choose"
];

const excluded = [
  "Emergency care. In an emergency, call 911",
  "Diagnosing, prescribing, or choosing treatment",
  "Giving or changing medications",
  "Wound care, injections, IV care, or other procedures",
  "Driving you. Transportation is arranged by you, your family, the facility, or a transport service",
  "Lifting or complex transfers",
  "Care for children",
  "Recording your appointment",
  "Speaking for your hospital, doctor, or care team"
];

const steps = [
  { title: "Request early access", body: "Share your name, contact details, and general area. No medical details are needed." },
  { title: "A person reviews every request", body: "Our team reviews each appointment request individually. Nothing is matched automatically." },
  { title: "See the price first", body: "You'll see the full price before you agree to anything. Pricing is not final yet, and we are not taking payment." },
  { title: "Meet your nurse's plan", body: "A registered nurse is matched to your visit and reviews the plan with you before the day." },
  { title: "Appointment day", body: "Your nurse records each step of the visit, so you and anyone you authorize can follow along." },
  { title: "Visit summary", body: "You receive a written summary of what your care team said and what happens next." }
];

const faqs = [
  {
    q: "Is NurseBridges available now?",
    a: "Not yet. We are preparing the service and collecting early-access requests in the Atlanta metro area. Visits will begin only after the required legal, clinical, and operational reviews are complete."
  },
  {
    q: "What does it cost?",
    a: "Pricing has not been finalized, and we are not collecting any payment. When service opens, you will see the full price before you agree to a visit."
  },
  {
    q: "Where will the service be offered?",
    a: `We are starting in the ${SERVICE_AREA_LABEL}. If you are outside this area, you can still request early access and we'll keep your request on file.`
  },
  {
    q: "Will the nurse drive me to my appointment?",
    a: "No. You, your family, the facility, or a transport service arranges the ride. The nurse helps confirm that plan and the plan for getting home."
  },
  {
    q: "Does the nurse replace my doctor or care team?",
    a: "No. The nurse does not diagnose, prescribe, give medications, or speak for your care team. They help you prepare, keep track of what is said, and follow up on next steps."
  },
  {
    q: "Can my family get updates?",
    a: "Only if you choose. The person receiving care decides which family members can see updates, and can change that at any time."
  },
  {
    q: "What happens after I request early access?",
    a: "We'll contact you if NurseBridges becomes available in your area. A request does not create an account, commit you to anything, or reserve a visit."
  },
  {
    q: "Is there an app?",
    a: "Yes. The NurseBridges app is in a closed, invitation-only beta. Early-access members may be invited as the service opens."
  }
];

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow">RN appointment companion · {SERVICE_AREA_LABEL}</p>
            <h1>A nurse at your side for the medical appointments that matter</h1>
            <p className="hero-lead">
              NurseBridges is preparing a service for older and medically vulnerable adults, and the family members who help
              coordinate their care. A registered nurse helps you prepare for a planned outpatient appointment, goes with
              you, and makes sure you leave with clear next steps.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/early-access">Request early access</Link>
              <Link className="button button-secondary" href="#how-it-works">How it works</Link>
            </div>
            <p className="emergency-note">Not for emergencies. If you need urgent help, call 911.</p>
          </div>
          <aside className="hero-card" aria-label="An appointment with NurseBridges">
            <h2>What an appointment day looks like</h2>
            <ol className="timeline">
              <li><strong>Plan confirmed</strong>Time, place, ride, and questions reviewed together</li>
              <li><strong>Meet at pickup</strong>Your nurse meets you where you agreed</li>
              <li><strong>Check-in and appointment</strong>Support with wayfinding, questions, and notes</li>
              <li><strong>Safe return</strong>Handoff home or to a family member</li>
              <li><strong>Summary ready</strong>Instructions and next steps in writing</li>
            </ol>
          </aside>
        </div>
      </section>

      <section className="section" id="who">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">Who it's for</p>
            <h2>For people who shouldn't have to face a medical appointment alone</h2>
          </div>
          <div className="grid-2">
            <div className="card">
              <h3>Adults with planned outpatient appointments</h3>
              <p>Specialist visits, follow-ups, and scheduled tests where it helps to have a nurse beside you to keep track of what is said and what comes next.</p>
            </div>
            <div className="card">
              <h3>Family caregivers</h3>
              <p>For families who can't attend every appointment, live far away, or want a clear written record of the visit, shared only with the people the patient chooses.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-alt" id="scope">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">What's included</p>
            <h2>Support before, during, and after the appointment</h2>
            <p>The service is planned around one clear job: helping you get to, through, and home from a planned appointment with a clear understanding of your next steps.</p>
          </div>
          <div className="grid-3">
            <div className="card"><p className="card-label">Before</p><h3>Getting ready</h3><ul className="check-list">{before.map((item) => <li key={item}>{item}</li>)}</ul></div>
            <div className="card"><p className="card-label">During</p><h3>At the appointment</h3><ul className="check-list">{during.map((item) => <li key={item}>{item}</li>)}</ul></div>
            <div className="card"><p className="card-label">After</p><h3>Clear next steps</h3><ul className="check-list">{after.map((item) => <li key={item}>{item}</li>)}</ul></div>
          </div>
        </div>
      </section>

      <section className="section" id="not-included">
        <div className="container grid-2">
          <div className="section-head">
            <p className="eyebrow">What's not included</p>
            <h2>Clear limits, stated up front</h2>
            <p>This is a support and navigation service, not medical treatment. Knowing the limits in advance helps you plan and keeps everyone safe.</p>
          </div>
          <div className="card"><ul className="x-list">{excluded.map((item) => <li key={item}>{item}</li>)}</ul></div>
        </div>
      </section>

      <section className="section section-alt" id="how-it-works">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">How it works</p>
            <h2>How the service is designed to work</h2>
            <p>Every request is handled by a person, not an algorithm. This is how it will work once visits begin.</p>
          </div>
          <ol className="steps">
            {steps.map((step) => (
              <li key={step.title}><h3>{step.title}</h3><p>{step.body}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section" id="where-we-are">
        <div className="container narrow">
          <div className="callout">
            <p className="eyebrow">Where we are today</p>
            <h2>We'd rather be clear than oversell</h2>
            <p>NurseBridges is pre-launch. We are not providing visits or taking payment. Visits will begin only after the legal, clinical, and operational reviews a service like this requires are complete.</p>
            <p>Until then, we're collecting early-access requests so we can reach out when the service is ready in your area.</p>
          </div>
        </div>
      </section>

      <section className="section section-alt faq" id="faq">
        <div className="container narrow">
          <div className="section-head">
            <p className="eyebrow">Questions</p>
            <h2>Frequently asked questions</h2>
          </div>
          {faqs.map((faq) => (
            <details key={faq.q}>
              <summary>{faq.q}</summary>
              <p>{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <div className="container">
          <h2>Want to hear when we're ready?</h2>
          <p>Request early access. It takes a minute, and you don't need to share any medical information.</p>
          <Link className="button button-primary" href="/early-access">Request early access</Link>
        </div>
      </section>
    </>
  );
}
