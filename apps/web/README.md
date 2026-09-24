# NurseBridges public website (`apps/web`)

Pre-launch marketing site for the proposed RN appointment-companion service in the Atlanta metro area. It explains the service and collects **early-access requests only**. There is no account creation, sign-in, booking, pricing, or payment.

Status: local implementation, built and browser-checked locally. **Not deployed.** Publishing it is a separate decision (see "Before publishing").

## Pages

| Path | Purpose |
| --- | --- |
| `/` | Service explanation: who it's for, what's included before/during/after, exclusions, how it's designed to work, pre-launch status, FAQ |
| `/early-access` | Early-access form (name, email, optional phone, city/ZIP, self or family member, contact consent) |
| `/nurses` | Planned RN role and exclusions; states that nurse applications are not accepted through the website |
| `/privacy` | Early-access privacy notice describing only what the form collects |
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

The site loads no analytics, fonts, or third-party scripts. The privacy notice states this, so keep it true.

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
- a copy-claims guard that fails if any page mentions HIPAA, licensing, insurance, background checks, verified or vetted nurses, guarantees, hospital affiliation, open sign-up, or marketplace phrasing.

## Before publishing

The decision review says there should be no externally promoted service until the licensing, insurance, employment, consent/privacy, and clinical-governance gates are resolved. So before deploying this site publicly:

1. The owner approves public promotion, and the copy is reviewed against the advertising-claims gate.
2. The privacy notice gets legal review. It describes only the early-access form.
3. A contact channel is decided. The site currently offers none except replying to our email.
4. The production domain and hosting are chosen. No deployment configuration is included here.
5. Indexing is enabled only after approval (`NURSEBRIDGE_ALLOW_INDEXING=true`).
