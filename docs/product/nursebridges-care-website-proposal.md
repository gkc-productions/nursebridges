# NurseBridges Care website: proposed pages and wording

Status: **proposal for owner review. Nothing here is implemented.** No nurse sign-up or interest flow and no domain choice are included. Those wait for the decisions in section 7.

Sources: `docs/product/rn-appointment-companion-decision-review.md` (service boundary, "Before nurse assignment" disclosure, nurse screen map, staffing), `docs/product/rn-appointment-companion-scenario-deep-dive.md` (credential matrix, workforce decisions), `docs/product/experience-spec.md` (tone), and the claims audit in `apps/web/README.md`.

## 1. What this is

NurseBridges Care would be the nurse-facing public site, separate from the patient and family site (`apps/web`). It explains the planned appointment-companion role to registered nurses, stays clearly pre-launch, and offers a "Get updates" call to action only once an approved way to collect nurse contact details exists.

Ground rules applied to every line below:

- Everything about the role, pay, matching, and support is written as **planned** ("would"). None of it is operating.
- No statement that jobs are available, no pay rates, no earnings figures, and no "apply now".
- No claims about licensing, insurance, background checks, employment classification, or hospital affiliation.
- Nurse interest is kept completely separate from patient early-access requests: separate page, form, storage, privacy notice, and contact address.

## 2. Structure and domain (no choice made)

| Option | How it works | Trade-offs |
| --- | --- | --- |
| **A. Section of `apps/web` (recommended to start)** | `/care/*` routes with their own layout, navigation, and styling. Can later be served on a subdomain with a rewrite. | One build and deployment. The two sites share only the brand mark and fonts. |
| B. Separate app `apps/care-web` | Its own Next.js app | Cleanest separation, but a second build, deployment, and set of tests to maintain |
| Domain | e.g. `care.nursebridges.com` or `nursebridges.com/care` | **Your decision.** The pages work under either. |

Cross-links:

- Patient site: the "For nurses" nav link and the current `/nurses` page point to the Care home. `/nurses` becomes a redirect so the two don't drift.
- Care site: its header carries a small "Looking for care? Visit NurseBridges" link back to the patient site.

## 3. Visual identity

Related but distinct, drawn from the existing NurseBridges Care app:

- **Mark:** the existing `nursebridges-care-mark.png` (the NurseBridges mark with a coral cross), not the patient mark.
- **Palette:** a deep teal-black header and hero (`#071F27`, as in the nurse app), a teal primary (`#0B8F83`), and coral (`#F27A5E`-family) as the accent for highlights. The patient site keeps navy (`#0B2A55`) with the `#087E73` accent. Both remain inside the same brand family.
- **Wordmark:** "NurseBridges **Care**", with "Care" in teal.
- **Tone:** professional and direct, peer-to-peer with clinicians. Plain about limits. No hype, no gig language.
- **Shared with the patient site:** type scale, spacing, components, motion rules, accessibility rules, the pre-launch status bar, and light/dark support.
- **Photography** (owner-supplied). Every page with photos carries the footer line "Photos are illustrative and do not show NurseBridges nurses or patients."
  - Nurse portrait with the Atlanta skyline: Care home hero.
  - Nurse with a phone and a planner: the "Work that fits your availability" pillar.
  - Nurse reviewing a tablet: the "See the visit and the pay before you accept" pillar.
  - Nurse walking with an older adult through a facility lobby (already the patient-site hero; can be reused on "The role").
  - **These three nurse photos need to be supplied again.** The earlier copies were lost when the working container was replaced before they reached GitHub.
  - The photo of two young children was not used. The service excludes pediatric care, and publishing identifiable children needs clear consent.

## 4. Pages and wording

### 4.1 Care home (`/care`)

**Status bar:** Pre-launch. NurseBridges Care is not hiring yet, and no visits are available.

**Navigation:** How it would work · The role · Requirements · FAQ · [Get updates]*

\* Shown only when an approved collection method exists (see 4.5); otherwise it reads "Stay informed".

**Hero**
- Eyebrow: NurseBridges Care · For registered nurses · Atlanta metro, Georgia
- Headline: **Appointment support work, built around your nursing judgment**
- Body: NurseBridges is preparing a service where registered nurses accompany adults to planned outpatient appointments, helping them prepare, understand their care team's instructions, and get home safely. We're sharing how the role is being designed before it launches.
- Primary button: Get updates *(or "How it would work" until collection is approved)*
- Secondary button: Read about the role
- Small print: Nothing here is an offer of work. Pay, schedules, and employment terms have not been set.

**Three pillars** (heading: *How the work is being designed*)

1. **See the visit and the pay before you accept.** Each visit would come with a summary before you decide: general area, date and time window, expected length, what the visit involves, and the pay. The patient's name, address, and contact details would be shared only after you're assigned.
2. **Work that fits your availability.** You would set the days and times you're available and choose which matched visits to accept or decline. You would not bid or negotiate rates.
3. **Support during every visit.** Each visit would follow a clear plan with defined steps, and you'd have a way to reach a NurseBridges operations lead if something comes up or falls outside the plan.

Note under the pillars: *These are design goals, not features available today.*

**Role in brief** (links to 4.2)
- What you would do: prepare with the patient, go with them as their support person, help them understand their care team's instructions, document the visit, and confirm they get home safely.
- What you wouldn't do: drive patients, give or change medications, perform procedures, diagnose or prescribe, or lift and transfer patients.

**Where things stand** (callout)
We're pre-launch. We are not hiring, no visits are available, and pay and employment terms haven't been decided. The service will begin only after the legal, clinical, and operational reviews it requires are complete.

**Closing call to action:** Want to hear when NurseBridges Care is ready? → *(4.5 variant)*

### 4.2 The role (`/care/role`)

- Headline: **The appointment-companion role**
- Intro: A focused role with clear limits, so you can do good work without being asked to go beyond it.

**Before the appointment, you would:**
- review the visit plan: time, place, meeting point, and transportation;
- check mobility, equipment, communication, and access needs;
- help the patient organize the questions and documents they want to bring.

**During the appointment, you would:**
- accompany the patient as their support person;
- help with check-in and wayfinding;
- prompt the patient's prepared questions, and ask the care team to clarify their own instructions;
- take notes, without diagnosing or interpreting results;
- escalate anything urgent to facility staff or 911, and anything out of scope to a NurseBridges operations lead.

**After the appointment, you would:**
- confirm safe return or handoff;
- complete a structured visit report that records instructions as the care team gave them, with follow-up steps and who owns each one.

**Outside the role:**
- driving patients, or transport supplied by NurseBridges;
- giving or changing medications;
- wound care, injections, IV care, or other procedures;
- diagnosing, prescribing, or choosing treatment;
- lifting or complex transfers;
- emergency response beyond calling for help and escalating;
- recording appointments;
- representing the hospital or care team;
- care for children;
- negotiating rates or collecting payment from patients.

Footnote: The scope above is proposed and may change before launch.

### 4.3 Requirements (`/care/requirements`)

- Headline: **What we expect to ask for**
- Intro: Requirements are still being finalized. We'll publish them in full before applications open.
- Expected to include:
  - an active registered nurse (RN) license that permits practice in Georgia;
  - a credential review by NurseBridges before any visit is assigned;
  - a smartphone that can run the NurseBridges Care app.
- Closing line: Other requirements, and the employment terms, are still being decided. We'll list them here when they're final.

*Deliberately omitted until decided:* background checks, health screening, CPR/BLS, W-2 or PRN employment, insurance, and pay. The deep dive lists these as open decisions, so the site can't state them yet.

### 4.4 FAQ (`/care#faq`)

- **Are you hiring now?** No. NurseBridges Care is pre-launch and no visits are available.
- **How much does it pay?** Pay hasn't been set. The plan is for every visit to show its pay before you accept it.
- **Will I be an employee or a contractor?** That hasn't been decided yet. We'll say so clearly before applications open.
- **Do I choose my visits?** The plan is that you set your availability, then accept or decline the visits matched to you. There would be no bidding.
- **Do I need to drive patients?** No. Transportation would be arranged by the patient, their family, the facility, or a transport service.
- **What happens if something goes wrong during a visit?** The plan includes a defined escalation path: facility staff or 911 for emergencies, and a NurseBridges operations lead for anything outside the visit plan.
- **Where would the work be?** In the Atlanta metro area, Georgia, to start.
- **Is there an app?** A NurseBridges Care app is in development. It is not publicly available.

### 4.5 Get updates (`/care/updates`): depends on your decision

No approved way to collect nurse contact details exists. The patient early-access route must not be reused: it writes to `patient_access_requests` and labels every row as coming from the patient app. Choose one:

| Variant | What the page does | What it needs first |
| --- | --- | --- |
| **1. No collection (default until approved)** | Says "We're not collecting interest yet. Check back here for updates." There is no form. | Nothing |
| 2. Email link | "Email `[NURSE CONTACT ADDRESS TO BE PROVIDED]` with the subject 'NurseBridges Care updates'." | A monitored nurse-recruiting address, and someone responsible for it |
| 3. Interest form | Name, email, "Are you an RN licensed to practice in Georgia? Yes / Not yet / Prefer not to say", ZIP code, and consent to receive updates. No license numbers, résumés, or documents. | A new API route plus a `nurse_interest` table (a production migration, which needs your approval), a nurse privacy notice, a removal path, and a retention decision |

Proposed wording for variant 3, for review only:
- Headline: **Get NurseBridges Care updates**
- Body: Leave your details and we'll email you when there's news, such as when requirements are published or applications open. This isn't an application, and it doesn't reserve work.
- Consent: I agree that NurseBridges may email me updates about NurseBridges Care. I can ask to be removed at any time.
- Success: You're on the NurseBridges Care update list. We'll only use your details to send updates about NurseBridges Care.
- Please don't include your license number, résumé, or any patient information.

### 4.6 Nurse privacy notice (`/care/privacy`), only with variant 2 or 3

It would cover what is collected, the purpose (updates only; not an application), where the data is stored, a direct removal address, and the fact that it is kept separate from patient requests. It needs legal review before launch, like the patient notice.

## 5. Kept separate from patient early access

| | Patients and families | Nurses |
| --- | --- | --- |
| Page | `/early-access` | `/care/updates` |
| Storage | `patient_access_requests` (existing) | a separate table (variant 3), or email only (variant 2) |
| Privacy notice | `/privacy` | `/care/privacy` |
| Contact address | patient removal address | nurse-recruiting address |
| Cross-links | "Are you a nurse? Visit NurseBridges Care" | "Looking for care? Visit NurseBridges" |

## 6. Guardrails that carry over

The copy-claims test would scan the Care pages too, and would add Care-specific phrases that must never be stated as fact, for example "now hiring", "apply now", "earn up to", "$/hour", "guaranteed pay", "1099", "W-2", "flexible hours available now", and "background-checked".

## 7. Decisions needed from you

1. **Collection method:** variant 1, 2, or 3 (4.5). Variant 3 needs a database migration that you would approve separately.
2. **Nurse contact address**, if variant 2 or 3.
3. **Structure:** section of `apps/web` (recommended) or a separate app, and the eventual domain.
4. **Matching wording:** "accept or decline visits matched to you" follows the decision review. Today's Care app has an open opportunities list instead. Confirm the site should describe the planned managed model.
5. **Requirements page:** confirm that only the three expected items are listed until the credential matrix is approved.
