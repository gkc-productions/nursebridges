# sendAm ("Sendam charle") — website teardown

Crawled 2026-09-24 from `https://sendamcharle.com`. I rendered each page in headless Chromium at 1440 px (desktop) and 390 px (mobile). Browsing was read-only: no accounts, no sign-ins, no forms submitted.

- `pages.json` lists every URL visited, with status, title, H1s, screenshot paths and outbound links.
- `screenshots/` holds full-page captures, resized and colour-quantised to keep the folder small, plus five `interact-*` captures (QR modal, mobile menu, help search, FAQ accordion).

## 1. What it is

**sendAm** (legal name *SendAm Chale*, styled "Sendam charle"; *chale* is Ghanaian slang for "friend") is a **super-app for Ghana** covering:

1. **Ride-hailing**: "SendAm Regular", "SendAm Black", "SendAm Basic" and "OKADA" (motorbike). Prices are shown in GHS.
2. **Food delivery** from restaurants and other stores.
3. **Package sending** (door-to-door).
4. **SendAm Money**, a wallet for riders, drivers and merchants. A blog post dated May 2026 says it is rolling out to select users.

It runs as **three native apps**: a rider/customer app, a driver app (drivers are also couriers), and a merchant app. The website is **marketing only**. It has no web ordering, sign-in or sign-up, and no web portal for merchants or drivers. Every conversion goes through a "Download the app" QR modal.

- Headline: *"Order Rides, Food & Packages with ease! One app for all your daily needs."*
- Market: Ghana, based in Accra (Sakumono). Currency GHS. English only.
- Company stage: *"We are still early in our journey."* Legal pages are dated 4 May 2026. Careers says there are no open roles.

## 2. Sitemap (27 live pages)

There is no `robots.txt` or `sitemap.xml`; both return the Next.js 404 page. These common paths also return 404: `/pricing /faq /contact /terms /privacy /login /signup /register /app /dashboard /send /packages /delivery /support /drive /driver /legal /cookies /safety /terms-and-conditions /terms-of-service`.

| Path | Purpose | Screenshot |
|---|---|---|
| `/` | Home | [desktop](screenshots/home-desktop.png) · [mobile](screenshots/home-mobile.png) |
| `/rides` | Customer rides landing page | [d](screenshots/rides-desktop.png) · [m](screenshots/rides-mobile.png) |
| `/food` | Food delivery landing page | [d](screenshots/food-desktop.png) · [m](screenshots/food-mobile.png) |
| `/rider` | **Driver** recruitment. The nav label is "Drive" but the URL is `/rider` | [d](screenshots/rider-desktop.png) · [m](screenshots/rider-mobile.png) |
| `/merchant` | Merchant recruitment | [d](screenshots/merchant-desktop.png) · [m](screenshots/merchant-mobile.png) |
| `/about` (`#mission`) | About, stats, mission | [d](screenshots/about-desktop.png) · [m](screenshots/about-mobile.png) |
| `/leadership` | 11 leaders with initials avatars (no photos) | [d](screenshots/leadership-desktop.png) |
| `/careers` | "No open roles right now", careers@ | [d](screenshots/careers-desktop.png) |
| `/blog` + 6 posts | `sendam-money`, `ride-hailing-economy`, `sendam-delivery`, `sendam-expansion-accra`, `safety-features`, `merchant-restaurants` | [d](screenshots/blog-desktop.png) |
| `/help` | Help centre: search, 6 category cards, "Earn money" tabs | [d](screenshots/help-desktop.png) |
| `/help/{riders,drivers,merchants,food-delivery,ride-hailing,privacy}` | Static FAQ pages | e.g. [riders](screenshots/help_riders-desktop.png) |
| `/safety/{riders,drivers,customers}` | Safety feature pages | e.g. [riders](screenshots/safety_riders-desktop.png) |
| `/terms-of-use` | 17-section ToS with anchored table of contents | [d](screenshots/terms-of-use-desktop.png) |
| `/privacy-policy` | 14-section policy citing Ghana Data Protection Act 2012 (Act 843) | [d](screenshots/privacy-policy-desktop.png) |

### Global chrome
- **Header**: fixed, transparent over the hero. Logo (yellow pin over "sendAm"). Yellow pill buttons *Ride · Drive · SendAm Merchant · About*, and a white pill *Help & Support* on the right. On mobile these collapse into a hamburger menu ([screenshot](screenshots/interact-mobile-menu.png)).
- **"Download our apps" band**: repeated on most pages. A phone mockup sits beside tabs *Rides / Drivers / Merchants*; each tab has a tagline and a "Get Sendam charle" button.
- **Footer**: black, with columns Products (Rides, Food) · Earn (Drivers, Food Merchants) · Company (About, Mission, Leadership, Careers, Blog) · Support (Riders, Drivers, Couriers, Merchants) · Safety (Rider/Driver/Customer) · More. It also has *Download SendAm App* and *Download Merchant* buttons, social icons (Facebook, X, Instagram, LinkedIn, TikTok) and "© 2026 Sendam charle GH".

### Home, section by section
1. **Hero**: full-bleed photo of a woman in a car using a phone. CTAs **Download App** (opens the QR modal) and **Become A Rider** (goes to `/rider`).
2. **Our services**: four dark image cards. Rides → "Get started", Food → "Order food", Driver → "Become A Rider", Merchants → "Become A Merchant".
3. **Book Rides**: black band with three phone mockups: set default location, "Hop in—let's go!" home screen, and the ride-type picker with GHS prices.
4. **Earn With SendAm**: driver recruitment, then a large photo of a driver.
5. **Earn as a merchant**: four alternating image/text rows: "Sell and grow your business", "Earn with every order", "Increase earnings", "Sell more with seamless delivery".
6. **Download our apps**: the tabbed band described above.
7. **News and updates**: one featured blog post plus three recent ones.
8. **Footer**.

### Interactive behaviour
- **Download App / Download SendAm App** opens a modal: "Get the SendAm app" with a QR code and "Scan the QR code with your phone camera" ([screenshot](screenshots/interact-Download_App.png)). The JS bundle shows the modal config:
  - `rider`: QR → `https://sendamcharley.com/app`, iOS `https://apps.apple.com/app/sendam`, Android `https://play.google.com/store/apps/details?id=com.sendamcharley.app`
  - `merchant`: QR → `https://sendamcharley.com/merchant`, iOS `…/app/sendam-merchant`, Android `…id=com.sendamcharley.merchant`
  - On mobile the modal shows store buttons ("Download the SendAm app for your device:") instead of the QR code.
  - Note: `sendamcharley.com` (with a **y**) is a *different domain* from the site. The iOS links have no numeric app ID, which suggests placeholders. From here I couldn't confirm whether the store listings exist (see §9).
- **"Get Sendam charle"** in the tab band did nothing visible on desktop.
- **FAQ accordions** on `/rides`, `/rider`, `/merchant` and `/food` ([screenshot](screenshots/interact-faq-accordion.png)).
- **Help search** ("Type your question"): typing "refund" produced no visible filtering ([screenshot](screenshots/interact-help-search.png)).
- **Help "Earn money with SendAm" tabs**: Driver · Courier · Restaurant or store owner · Fleet owner.
- **No forms anywhere.** "Apply to drive", "Register your business" and "Get Started" link to `#` (dead). All social icons also link to `#`.
- There is no dark mode and no language switcher.

## 3. Audiences and journeys

| Audience | Website journey | Product journey (as described in copy) |
|---|---|---|
| **Customer** | Home or `/rides` or `/food` → Download App → QR → app store | Sign up with phone number and OTP (email optional) → saved places (Home/Work) → pick service → pickup/destination → ride type with upfront estimated price → match → live tracking, in-app call/chat (number masked) → pay (cash, Mobile Money, card) → two-way rating. Rides can be scheduled; airport rides are called out. |
| **Driver / courier** | "Drive" → `/rider` → "Become A Rider" or "Apply to drive" (both dead or `#`) → download the app | 3 steps: **Register online → Upload documents** (licence, vehicle registration, insurance, photo) **→ Get a car** (rent from a fleet partner if needed) → approval → "Go Online" → accept requests → in-app navigation → **weekly payouts** with per-trip breakdown |
| **Merchant** | `/merchant` → "Become A Merchant" → merchant app | 4 steps: **Sign partnership agreement → Provide menus and photos → Verify information → Set status to 'live'**. Then receive orders, manage menu and stock, offer pickup and/or delivery, run promotions, see a KPI dashboard, get weekly payouts. Covers restaurants, grocers, florists, pet shops and other retail. |
| **Fleet owner** | Help → Earn tab only | Mentioned; no further detail. |

## 4. Feature inventory (from copy and app mockups)

**Customer:** multi-service home ("Hop in—let's go!": Book A Ride / Send Package / Food Delivery), place search, recent/saved places, ride types with ETA and seats, upfront fare estimate, scheduled rides, ride for someone else, live GPS tracking, masked calls and chat, share trip or delivery link, lost-item flow, order tracking by stage, report an issue and refunds, account deletion and data export via support, marketing preferences.

**Driver:** onboarding with document upload, review and approval, go online/offline, request accept, navigation, earnings and activity history, weekly payout, surge ("when demand is high, you can earn even more"), fleet or rental partners, emergency button.

**Merchant:** order queue ("Today's Orders" with status chips), daily revenue ("GH₵ 299.00"), open/closed toggle, menu and stock management, pickup and/or delivery, promotions, analytics (unique new users, average order value, revenue excl. delivery, profile-to-order conversion), weekly payouts, POS or tablet use. Marketing claims "an average of 50 completed orders per week".

**Safety:** 24/7 in-app support, Safety Centre (shield icon), two-way ratings with deactivation for low scores, GPS tracking, **RideCheck** (detects unexpected long stops; the name is borrowed from Uber), share trip / Follow My Ride, emergency assistance button, driver screening, verified merchants and couriers, handoff checks for food and packages.

**Payments:** cash, Mobile Money, card, and the upcoming SendAm Money wallet.

## 5. Pricing and fees
- **No price list is published.** The Terms say fares combine base fare, distance, time, service or booking fees, and service type. Demand-based pricing applies. The estimate is shown before confirming, and the final charge may vary.
- The app mockup shows example fares: Regular GHS 70, Black GHS 150, Basic GHS 50, Okada GHS 35.
- Cancellation fees apply for late cancellation, repeat cancellation, or cancelling after the driver arrives. There is a no-show policy. Refunds are "at SendAm's sole discretion".
- Merchant commission: "varies by business type and location; contact our team". Not published.

## 6. Trust, legal and contact
- ToS positions SendAm as a pure **intermediary**: providers are independent contractors and SendAm disclaims their conduct. Ghana law and courts govern. Users must be 18+.
- Privacy policy covers background location, ID verification vendors, SMS providers, international transfers and a no-sale clause.
- Contacts: `connect@sendamcharle.com`, `privacy@sendamchale.com` (**different spelling**), `careers@sendamcharle.com`, +233 262448882, Sakumono, Accra. Help copy also refers to `sendam.com/help` and `sendam.com/rider`, a **third domain**.
- There is no phone or chat widget on the site. Support is "in-app".

## 7. Design system
- **Colours** (Tailwind v4 theme tokens): `--color-brand-yellow #FFCA0E`, `--color-brand-black #000000`, `--color-brand-white #FFFFFF`. Greys: `#F9F9F9`, `#F7F8F6`, `#F6F6F6`, `#F5F5F5`, `#F2F5F3`, `#E5E8E6`, `#262626`, `#1A1A1A`, `#141414`. The app mockups also use green (online toggle) and orange and red status chips.
- **Type**: Inter (self-hosted through `next/font`), weights 500, 600 and 700. Very large bold headlines, grey body copy.
- **Components**: yellow pill buttons with black text (the main CTA everywhere), white pill secondary button, full-bleed photo heroes with dark overlay, dark rounded image cards with a CTA in the top-left, numbered yellow-circle step lists, device mockups, tab bands, accordion FAQs, a blog card grid, and a QR modal.
- **Imagery**: lifestyle photos of Ghanaians (drivers, merchants, customers). Several look AI-generated. The app mockups use addresses in **Sylhet, Bangladesh** ("Noyapara, Mirabazar, Sylhet"), so they are almost certainly from a purchased UI kit, not the real app.
- **Tone**: friendly, benefit-led, second person ("Your ride, your way", "Earn on your own schedule"). Brand naming is inconsistent: sendAm, SendAm, Send Am, Sendam charle, SendAm Chale.

## 8. Tech stack
- **Next.js (App Router, React Server Components)** built with **Turbopack** (`x-powered-by: Next.js`, `x-nextjs-prerender`, `__next_f` payloads). Pages are statically prerendered (`s-maxage=31536000`, stale time 300 s).
- **Tailwind CSS v4**. Images served as WebP from `/images/*`.
- **Cloudflare** in front (`server: cloudflare`, NEL reporting) with **Cloudflare Web Analytics** (`static.cloudflareinsights.com/beacon.min.js`). No other analytics, tag manager, pixels, chat widgets, maps, payment SDKs or auth providers load on the site.
- The page makes **no API calls**: every request went to `sendamcharle.com` except the Cloudflare beacon. A QR library (`qrcode.react`, `QRCodeSVG`) is bundled.
- Backend and app stack are not visible from the website. Android package prefix: `com.sendamcharley.*`.

## 9. SEO, quality and gaps (weaknesses)
- Every page has the same `<title>sendAm</title>` and the same meta description. There are no Open Graph or Twitter tags, no canonical URLs, no sitemap or robots file, and no structured data.
- CTAs are dead (`#`): Apply to drive, Register your business, Get Started, all social links. "Get Sendam charle" does nothing on desktop.
- Three different domains appear in copy and config (`sendamcharle.com`, `sendamcharley.com`, `sendamchale.com`, plus `sendam.com`). The iOS links look like placeholders.
- Help search does not appear to work. There is no contact form and no web ordering.
- Stock or template content: Bangladesh addresses in the mockups, the Uber "RideCheck" name, and copy from other marketplaces ("create cities for people, not cars"). The /safety/riders hero reads "Driving safety / forwards".
- "Rider" means **driver** in the URL (`/rider`, "Become A Rider") but **passenger** in Help ("For Riders"), which is confusing.
- The leadership team is mostly one family (five Tawiahs) and shown with initials only.

**Strengths:** clear value proposition for three audiences; a consistent, bold yellow-and-black brand; mobile-first responsive layouts; locally relevant choices (Mobile Money, cash, Okada bikes, GHS, Ghana Act 843); a strong set of safety messages; a fast static site.

## 10. What building something similar requires

**MVP (single city):**
1. Customer app: phone and OTP auth, place search and saved places, ride request with upfront estimate, matching, live tracking, masked call and chat, cash plus Mobile Money, ratings, trip history, support ticket.
2. Driver app: onboarding with document upload, admin approval gate, online/offline, dispatch offer with timeout, navigation hand-off, trip state machine, earnings ledger with weekly payout.
3. Admin console: driver review queue, live map of trips and drivers, pricing config, refunds and disputes, incident handling, audit log.
4. Backend: geo index of online drivers (PostGIS / H3), dispatch service, pricing engine, realtime channel for location, push notifications (FCM/APNs), SMS OTP, a Mobile Money payment integration (e.g. MTN MoMo / Paystack / Hubtel in Ghana), and a payouts ledger.
5. Marketing site like this one: static Next.js with a QR download modal and per-audience landing pages. Add real metadata and working apply forms.

**Later:** food and retail marketplace (merchant app, menus and stock, order state machine, courier batching), package delivery with proof of pickup and drop-off, scheduled rides, safety automations (RideCheck-style anomaly detection, trip sharing links, SOS), wallet (a regulated product that needs a licence or partner), promotions, merchant analytics, fleet-owner portal, surge pricing.

**Suggested architecture:** React Native (Expo) apps per audience sharing a core package; a Postgres + PostGIS backend (Supabase fits well: Auth with phone OTP, Realtime for location, Storage for documents, RLS); an API service for dispatch, pricing and payments webhooks; a Next.js admin console; Cloudflare in front of the marketing site.

## 11. Comparison with NurseBridges

| | sendAm | NurseBridges |
|---|---|---|
| Model | On-demand mobility and delivery marketplace (seconds to minutes) | Scheduled, credentialed home-care marketplace (hours to days) |
| Apps | Rider · Driver · Merchant, plus marketing site | Patient & Family (`apps/mobile`) · NurseBridges Care (`apps/nurse`) · Admin (`apps/admin`), sharing `services/api` + Supabase |
| Provider onboarding | Register → documents → (rent a car) → approval | Progressive credentialing with an explicit activation gate (blueprint) |
| Customer onboarding | Open self-sign-up with phone OTP | Invitation or early access during closed beta, with no sensitive data before approval |
| Tone | Loud, promotional ("Earn more!") | "Calm under stress… trustworthy without overclaiming… should not feel like a landing page" |
| Payments | Cash, MoMo, card, wallet, weekly payouts | Deferred to Milestone 5, after legal approval |

**Ideas that transfer:**
- **A public marketing website** with separate landing pages for families, nurses (recruitment: "How it works" in 3 steps, requirements, FAQ, earnings/payout cadence) and partners (clinics, agencies). NurseBridges has no public site today, so this is the biggest direct lift. Use the QR-to-correct-app pattern, with a *Patient* QR and a *Care (nurse)* QR, since the apps are separate store records.
- **Audience-split help centre and safety pages** (`/help/patients`, `/help/nurses`, `/safety/...`). They map onto blueprint principle 4 ("keep safety and human support reachable").
- **Safety feature vocabulary**: share visit status with the care circle (≈ "share trip"), a visit PIN / arrival confirmation (already in Milestone 5), an emergency button for nurses during an active visit, and anomaly check-ins when a visit overruns (≈ RideCheck).
- **Weekly payouts with per-visit breakdown** as the nurse earnings model, and **two-way ratings** feeding quality signals (Milestone 5).
- **Upfront estimate before confirm** for care-request pricing, once payments are approved.

**Ideas that don't transfer:** open instant self-registration (conflicts with the closed-beta gate), surge pricing, discretionary "sole-discretion" refund language, and heavy promotional tone. Also avoid sendAm's mistakes: dead CTAs, inconsistent domains and names, placeholder store links, and missing SEO metadata.

## 12. Limitations of this crawl
- The sandbox proxy blocked `www.sendamcharle.com`, `sendamcharley.com`, `apps.apple.com`, `play.google.com` and `static.cloudflareinsights.com`. As a result, the QR target and the store listings (app name, category, screenshots) were **not verified**. To go further, allow those hosts.
- The apps themselves are not reachable from the web. Anything about in-app behaviour comes from site copy and marketing mockups, not the real product. Going deeper would need the apps installed on a device, test accounts, or screenshots.
