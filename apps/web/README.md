# NurseBridges public website (`apps/web`)

Pre-launch marketing site for the proposed RN appointment-companion service in the Atlanta metro area. It explains the service and collects **early-access requests only**. There is no account creation, sign-in, booking, pricing, or payment.

Status: local implementation, built and browser-checked locally. **Not deployed.** Publishing it is a separate decision (see "Before publishing").

## Pages

| Path | Purpose |
| --- | --- |
| `/` | Service explanation: who it's for, an example appointment day, planned scope before/during/after, a fictional sample visit summary, exclusions, how the planned service would work, pre-launch status, FAQ |
| `/early-access` | Early-access form (name, email, optional phone, city/ZIP, self or family member, contact consent) |
| `/nurses` | Planned RN role and exclusions; states that nurse applications are not accepted through the website |
| `/privacy` | Early-access privacy notice describing only what the form collects, with a direct removal route |
| `/robots.txt`, `/sitemap.xml` | Crawling is blocked unless indexing is explicitly enabled |

Copy is sourced from `docs/product/rn-appointment-companion-decision-review.md` (service boundary, exclusions, launch gates) and `docs/product/experience-spec.md` (copy and tone).

## How early access works

The browser posts to this site's own route, `POST /api/early-access`. That route validates the input and forwards the same payload to the **existing, unchanged** API route `POST /v1/access-requests/patient` (`services/api/src/routes/patientAccessRequestRoute.ts`). No API, database, or migration change is part of this app.

- If `NURSEBRIDGE_API_URL` is not set, the form shows "Early-access requests are not open on this website yet" and nothing is sent.
- Only a request reference is passed back to the browser. Upstream error details are not.
- The submit button stays disabled until the page's script has loaded, and the form uses `method="post"`. This means a submission made before the page is ready can never put personal details in a URL.
- Known limitation: the API records every access request with `source: "patient_ios_app"`, so website requests can't be told apart from app requests. Fixing that requires an API change and was deliberately left out.

## Configuration

| Variable | Default | Effect |
| --- | --- | --- |
| `NURSEBRIDGE_API_URL` | unset | Base URL of the API. Unset means early access is closed on the site. |
| `NURSEBRIDGE_SITE_URL` | `https://nursebridges.com` | Canonical and sitemap base URL. The apex domain is an assumption; confirm it before publishing. |
| `NURSEBRIDGE_ALLOW_INDEXING` | unset | Must be exactly `true` to allow search indexing. Otherwise pages are `noindex` and `robots.txt` disallows everything. |
| `NURSEBRIDGE_CONTACT_EMAIL` | unset | Monitored address for removing an early-access request or stopping contact. Read at **build** time. Unset or invalid shows a highlighted `[CONTACT ADDRESS TO BE PROVIDED BEFORE LAUNCH]` placeholder on the privacy notice and early-access page. |

Fonts (Newsreader, Public Sans, IBM Plex Mono) are downloaded at build time through `next/font` and served by the site itself. The site loads no analytics, third-party fonts, or third-party scripts. The privacy notice states this, so keep it true.

## Motion

The home page uses scroll- and pointer-driven 3D motion (`lib/motion.ts`, mounted by `app/motion.tsx`; styles at the end of `app/globals.css`):

| Where | Desktop | Phones and tablets |
| --- | --- | --- |
| Hero | Photo, example-plan card, and two depth layers sit on separate 3D planes, tilt with the pointer, and lean back as the hero scrolls away | Same layers, scroll lean only |
| An appointment day | The section pins under the header; scrolling moves six time-stamped cards along a 3D coverflow arc, with a progress rail of the times | Swipeable 3D carousel with snap points |
| Planned scope / steps | Columns rise up like pages; step cards swing open from their left edge | Same |
| Sample visit summary | Lands like a sheet of paper, then follows the pointer | Lands only |

Rules the implementation keeps:

- **Off for anyone who asks.** A boot script in `<head>` adds the `motion` class before first paint only when `prefers-reduced-motion` is not `reduce`. Without the class (or without JavaScript) the static layout is the design, and every motion rule is scoped under `.motion` (a test enforces this).
- **Transform and opacity only.** Motion never changes layout. Layout reads are batched before style writes each frame, and `main` uses `overflow-x: clip`, so transformed elements can never widen the page.
- **Readable at rest.** Content is never hidden waiting for an animation; reveals start from a visible, tilted state.
- **No libraries.** No animation framework or third-party script is loaded.

Verified in Chromium at 360–1440 px: no horizontal overflow at any scroll position, the pinned section tracks scroll exactly, phone cards centre exactly with neighbours peeking, the engine restarts after client-side navigation, and reduced motion falls back to the static layout.

## Commands

```sh
pnpm --filter @nursebridge/web dev        # http://localhost:3002
pnpm --filter @nursebridge/web build
pnpm --filter @nursebridge/web start
pnpm --filter @nursebridge/web typecheck
pnpm --filter @nursebridge/web test
```

Tests cover:
- form validation;
- forwarding and error mapping;
- a contract test that runs the real API route in-process against a fake database;
- the removal contact address;
- a copy-claims guard that fails if any page mentions HIPAA, licensing, insurance, background checks, verified or vetted nurses, guarantees, hospital affiliation, open sign-up, or marketplace phrasing, or restates planned operations as current fact.

## Claims audit

Every definite statement about operations was checked against the repository and the September 23 handoff. The service isn't running, so anything describing it is written as planned ("would"). The regression list in `test/copyClaims.test.ts` stops the corrected phrasings from returning.

| Topic | What exists today | How the site words it |
| --- | --- | --- |
| Visit checkpoints | The nurse app records 10 checkpoints and the patient app shows progress. This is proven only in local builds and one synthetic visit. | Planned: "your nurse would record key steps" |
| Family updates | Consent records exist; secure delivery to family members is still gated | "Planned, but not available yet" |
| Nurse pay before accepting | The nurse app shows "Payouts not yet enabled"; quote offer and acceptance aren't built | Planned, with "Pay and payouts are not set up yet" |
| Managed matching | **Not current.** The Care app has an open Opportunities list that approved nurses apply to; the decision review recommends replacing it | Planned: "our operations team would … decide which nurse is assigned" |
| Credential review | The API and database policies block unapproved nurses from job access. The credential requirements are not finalized. | Stated as a property of the app, with requirements "still being finalized" |
| Where form data goes | Website server → existing API → `patient_access_requests` in Supabase. Only the server role can read it; there is no admin screen. The API keeps a hashed email in memory for rate limiting. | Stated as fact on the privacy notice |
| Patient app availability | TestFlight availability wasn't checked (handoff §15) | "In development … not publicly available" |

Photos are owner-supplied and appear to be generated; the footer states they are illustrative and do not show NurseBridges nurses or patients, and a test enforces that line whenever pages use photos. The appointment-day times and the sample visit summary are labelled as fictional examples.

## Before publishing

The decision review says there should be no externally promoted service until the licensing, insurance, employment, consent/privacy, and clinical-governance gates are resolved. So before deploying this site publicly:

1. The owner approves public promotion, and the copy is reviewed against the advertising-claims gate.
2. The privacy notice gets legal review. It describes only the early-access form.
3. A monitored contact address is set in `NURSEBRIDGE_CONTACT_EMAIL`, and someone is responsible for acting on removal and stop-contact requests. There is no admin screen for early-access requests yet; they exist only in the `patient_access_requests` table.
4. The production domain and hosting are chosen. No deployment configuration is included here.
5. Indexing is enabled only after approval (`NURSEBRIDGE_ALLOW_INDEXING=true`).
