import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SERVICE_AREA_LABEL } from "../lib/site";

// Service scope follows docs/product/rn-appointment-companion-decision-review.md
// ("Proposed Service Boundary"). Nothing described here is operating yet, so
// service behavior is written as planned ("would"), never as current fact.
// Nothing may claim licensing, insurance, privacy-law compliance, screening
// results, hospital affiliation, or guaranteed outcomes (test/copyClaims.test.ts).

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
  { title: "A person reviews every request", body: "Each appointment request would be reviewed individually by our team. Nothing would be matched automatically." },
  { title: "See the price first", body: "You would see the full price before agreeing to a visit. Pricing is not final yet, and we are not taking payment." },
  { title: "Meet your nurse's plan", body: "A registered nurse would be matched to your visit and review the plan with you before the day." },
  { title: "Appointment day", body: "Your nurse would record key steps of the visit, such as arrival, check-in, and safe return, so you can see how it is going." },
  { title: "Visit summary", body: "You would receive a written summary of what your care team said and what happens next." }
];

// A fictional example day. Times are illustrative, not a schedule commitment.
const exampleDay = [
  { time: "9:15", title: "Plan confirmed", body: "Time, place, ride, and your questions reviewed the day before." },
  { time: "9:40", title: "Meet at pickup", body: "Your nurse meets you where you agreed." },
  { time: "10:30", title: "Check-in", body: "Help with the front desk, forms, and finding the right office." },
  { time: "10:50", title: "Appointment", body: "Your questions asked, instructions clarified, notes taken." },
  { time: "12:40", title: "Safe return", body: "Handoff at home or to the family member you named." },
  { time: "1:10", title: "Summary ready", body: "What was said and what happens next, in writing." }
];

const faqs = [
  {
    q: "Is NurseBridges available now?",
    a: "No. We are preparing the service and collecting early-access requests in the Atlanta metro area. Visits will begin only after the required legal, clinical, and operational reviews are complete."
  },
  {
    q: "What does it cost?",
    a: "Pricing has not been finalized, and we are not collecting any payment. The plan is for you to see the full price before you agree to any visit."
  },
  {
    q: "Where will the service be offered?",
    a: `We are starting in the ${SERVICE_AREA_LABEL}. If you are outside this area, you can still request early access and we'll keep your request on file.`
  },
  {
    q: "Will the nurse drive me to my appointment?",
    a: "No. You, your family, the facility, or a transport service arranges the ride. The nurse would help confirm that plan and the plan for getting home."
  },
  {
    q: "Does the nurse replace my doctor or care team?",
    a: "No. The nurse would not diagnose, prescribe, give medications, or speak for your care team. Their role would be to help you prepare, keep track of what is said, and follow up on next steps."
  },
  {
    q: "Can my family get updates?",
    a: "That is planned, but not available yet. In the planned service, updates would go only to family members the person receiving care has chosen, and that choice could be changed at any time."
  },
  {
    q: "What happens after I request early access?",
    a: "Your request is saved so we can contact you if NurseBridges becomes available in your area. A request does not create an account, commit you to anything, or reserve a visit. You can ask us to delete it at any time; see the early-access privacy notice."
  },
  {
    q: "Is there an app?",
    a: "A NurseBridges app is in development. It is not publicly available."
  }
];

export default function HomePage() {
  return (
    <>
      <section className="hero" data-hero data-tilt>
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="kicker"><span>RN appointment companion</span><span>{SERVICE_AREA_LABEL}</span></p>
            <h1>
              A nurse at your side for the appointments <em>that matter.</em>
            </h1>
            <p className="hero-lead">
              NurseBridges is preparing a service for older and medically vulnerable adults, and the family members who help
              coordinate their care. In the planned service, a registered nurse would help you prepare for an outpatient
              appointment, go with you, and help you leave with clear next steps.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/early-access">Request early access</Link>
              <Link className="button button-ghost" href="#appointment-day">See an appointment day</Link>
            </div>
            <p className="emergency-note">Not for emergencies. If you need urgent help, call 911.</p>
          </div>
          <div className="hero-visual">
            <div className="hero-stage">
              <span className="hero-depth hero-depth-back" aria-hidden="true" />
              <span className="hero-depth hero-depth-ring" aria-hidden="true" />
              <figure className="hero-photo">
                <Image
                  src="/images/nurse-companion-lobby.webp"
                  alt="A nurse in scrubs walking and talking with an older woman through a bright medical building lobby"
                  width={800}
                  height={999}
                  priority
                  sizes="(max-width: 900px) 100vw, 44vw"
                />
              </figure>
              <aside className="plan-card" aria-label="Example visit plan (illustrative)">
                <p className="plan-card-label">Example visit plan</p>
                <ol>
                  <li className="done"><span className="t">9:40</span> Meet at pickup</li>
                  <li className="done"><span className="t">10:30</span> Check-in</li>
                  <li className="now"><span className="t">10:50</span> Appointment</li>
                  <li><span className="t">12:40</span> Safe return</li>
                </ol>
                <p className="plan-card-foot">Illustrative example</p>
              </aside>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="who">
        <div className="container split">
          <div className="split-head">
            <p className="eyebrow">Who it's for</p>
            <h2>For people who shouldn't have to face a medical appointment alone</h2>
          </div>
          <div className="who-list">
            <article>
              <h3>Adults with planned outpatient appointments</h3>
              <p>Specialist visits, follow-ups, and scheduled tests where it would help to have a nurse beside you to keep track of what is said and what comes next.</p>
            </article>
            <article>
              <h3>Family caregivers</h3>
              <p>For families who can't attend every appointment, live far away, or want a clear written record of the visit. In the planned service, it would be shared only with the people the patient chooses.</p>
            </article>
          </div>
        </div>
      </section>

      <section
        className="section day"
        id="appointment-day"
        data-day
        style={{ "--n": exampleDay.length } as CSSProperties}
      >
        <div className="day-pin">
          <div className="container">
            <div className="section-head">
              <p className="eyebrow">An appointment day</p>
              <h2>What a day with NurseBridges would look like</h2>
              <p>A fictional example. Real times would follow your appointment and your plan.</p>
            </div>
            <div className="day-viewport" role="region" aria-label="Example appointment day" tabIndex={0}>
              <ol className="day-rail">
                {exampleDay.map((stop, index) => (
                  <li key={stop.time} className="day-card">
                    <span className="day-count" aria-hidden="true">{String(index + 1).padStart(2, "0")} / {String(exampleDay.length).padStart(2, "0")}</span>
                    <span className="day-time">{stop.time}</span>
                    <h3>{stop.title}</h3>
                    <p>{stop.body}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div className="day-meter" aria-hidden="true">
              <div className="day-progress"><span /></div>
              <ol className="day-ticks">
                {exampleDay.map((stop) => <li key={stop.time}>{stop.time}</li>)}
              </ol>
              <p className="day-hint"><span className="hint-wide">Keep scrolling to move through the day</span><span className="hint-narrow">Swipe to move through the day</span></p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="scope">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">Planned scope</p>
            <h2>Support before, during, and after the appointment</h2>
            <p>The service is planned around one clear job: helping you get to, through, and home from an appointment with a clear understanding of your next steps. In the planned service, your nurse would:</p>
          </div>
          <div className="phases">
            {[
              { label: "Before", title: "Getting ready", items: before },
              { label: "During", title: "At the appointment", items: during },
              { label: "After", title: "Clear next steps", items: after }
            ].map((phase, index) => (
              <div className="phase" key={phase.label} data-reveal={index}>
                <p className="phase-label">{phase.label}</p>
                <h3>{phase.title}</h3>
                <ul className="check-list">{phase.items.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section summary-section" id="summary">
        <div className="container split split-wide">
          <div className="split-head">
            <p className="eyebrow">The visit summary</p>
            <h2>What you would take home</h2>
            <p>
              After each visit, the plan is for you to receive a written summary. It records instructions the way your care team
              gave them, lists follow-up steps with who is responsible for each, and notes how you got home.
            </p>
            <p className="muted-note">The example on this page is fictional and shows the planned format only.</p>
          </div>
          <article className="summary-doc" aria-label="Sample visit summary (fictional example)" data-reveal="0" data-tilt>
            <header>
              <p className="doc-stamp">Sample · fictional</p>
              <p className="doc-title">Visit summary</p>
              <dl className="doc-meta">
                <div><dt>Appointment</dt><dd>Cardiology follow-up</dd></div>
                <div><dt>Time</dt><dd>10:50 – 12:05</dd></div>
              </dl>
            </header>
            <section>
              <h3>What the care team said</h3>
              <p className="doc-quote">&ldquo;Schedule an echocardiogram within four weeks. Bring your home blood-pressure log to the next visit.&rdquo;</p>
              <p className="doc-source">Recorded as given by the treating clinician</p>
            </section>
            <section>
              <h3>Follow-up steps</h3>
              <ul className="doc-tasks">
                <li><span>Book echocardiogram</span><span className="owner">Maya (daughter)</span></li>
                <li><span>Keep morning blood-pressure log</span><span className="owner">Patient</span></li>
                <li><span>Questions prepared: 3 of 3 asked</span><span className="owner">Nurse</span></li>
              </ul>
            </section>
            <section className="doc-handoff">
              <h3>Return</h3>
              <p>Home at 12:40 · handed off to Maya</p>
            </section>
          </article>
        </div>
      </section>

      <section className="section limits" id="not-included">
        <div className="container split">
          <div className="split-head">
            <p className="eyebrow">What's not included</p>
            <h2>Clear limits, stated up front</h2>
            <p>The planned service is support and navigation, not medical treatment. It would not include:</p>
          </div>
          <ul className="x-list limits-list">{excluded.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      </section>

      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-head">
            <p className="eyebrow">How it works</p>
            <h2>How the planned service would work</h2>
            <p>Only the first step is available today. The rest describes how the service is being designed, with every request handled by a person, not an algorithm.</p>
          </div>
          <ol className="steps">
            {steps.map((step, index) => (
              <li key={step.title} className={index === 0 ? "step-live" : undefined} data-reveal={index % 3}>
                <span className="step-num">{String(index + 1).padStart(2, "0")}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                {index === 0 ? <span className="step-tag">Open now</span> : <span className="step-tag planned">Planned</span>}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section" id="where-we-are">
        <div className="container">
          <div className="honest">
            <p className="eyebrow">Where we are today</p>
            <h2>We'd rather be clear than oversell</h2>
            <div className="honest-cols">
              <p>NurseBridges is pre-launch. We are not providing visits or taking payment. Visits will begin only after the legal, clinical, and operational reviews a service like this requires are complete.</p>
              <p>Until then, we're collecting early-access requests so we can reach out when the service is ready in your area.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section faq" id="faq">
        <div className="container split">
          <div className="split-head">
            <p className="eyebrow">Questions</p>
            <h2>Frequently asked questions</h2>
          </div>
          <div className="faq-list">
            {faqs.map((faq) => (
              <details key={faq.q}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="container cta-inner">
          <h2>Want to hear when we're ready?</h2>
          <p>Request early access. It takes a minute, and you don't need to share any medical information.</p>
          <Link className="button button-primary" href="/early-access">Request early access</Link>
        </div>
      </section>
    </>
  );
}
