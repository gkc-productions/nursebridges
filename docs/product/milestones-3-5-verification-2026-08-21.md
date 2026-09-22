# Milestones 3–5 Verification — 2026-08-21

Status: implementation complete in the consolidation checkout. Production migration/deployment and final physical-device workflow proof remain separately gated.

## Milestone 3 — Nurse Product

- Separate NurseBridges Care application with nurse-only role boundaries.
- Credential onboarding, approval gating, structured availability calendar, qualified-opportunity filtering, and grouped schedule views.
- Ordered visit checkpoints, request-specific communication, draft report state, and a required four-part completion report covering visit summary, provider instructions, follow-up ownership, and transportation/safe handoff.
- Atomic availability replacement through `replace_my_nurse_availability`, so an invalid replacement cannot erase the previous calendar.
- Native date/time picker linked through CocoaPods.

## Milestone 4 — Admin Operations

- SaaS-style exception-first navigation and workspaces for jobs, credentials, operations, continuity, quality, finance, team, users, and audit.
- Searchable owned queues, overdue and handoff views, explicit incident deadlines, internal notes, presence warnings, guarded version updates, and audited assignment/terminal actions.
- Team roster with operator, supervisor, credential-reviewer, support, and finance responsibilities.
- Transactional database protection prevents removal or demotion of the final active supervisor.
- Finance data and draft quote controls are restricted to active finance users and supervisors after team roles are configured.

## Milestone 5 — Marketplace Quality

- Preferred-nurse and safe rebooking foundation; rebooking preserves practical context but requires a fresh date, time, and arrival review.
- Recurring-care patient request and admin review lifecycle without automatic assignment, charging, or occurrence creation.
- Arrival confirmation/PIN, structured patient feedback, privacy-minimized quality signals, late-report detection, and service-recovery queues.
- Versioned package-quote and nurse-guarantee workbench behind `COMMERCIAL_LEDGER_ENABLED`; payment processing remains disabled.
- Patients no longer choose an hourly rate. Legacy rates are labeled as legacy estimates, and new requests state that the care team will confirm pricing.

## Automated verification

- Patient mobile: 35 tests passed.
- Nurse mobile: 6 tests passed.
- API: 84 tests passed.
- Admin: 19 tests passed.
- Patient, nurse, API, and admin TypeScript checks passed.
- Admin Next.js production build passed with all new routes.
- Expo Doctor dependency checks passed after updating both apps to Expo `~54.0.37` and Expo Constants `~18.0.14`.
- Expo Doctor continues to report the expected native-configuration warning because checked-in iOS projects are intentionally preserved; prebuild was not run.

## Native verification

- CocoaPods 1.17.0 completed for both iOS workspaces.
- Patient Release build 6 succeeded for `com.nursebridges.mobile` with an embedded JavaScript bundle and team entitlement `HKQJ75SQVF`.
- Nurse Release build 5 succeeded for `com.nursebridges.care` with an embedded JavaScript bundle, linked `RNDateTimePicker`, and team entitlement `HKQJ75SQVF`.
- The connected iPhone was unavailable during final verification, so these new artifacts were not installed or launched and no existing app data was touched.

## Isolated database verification — 2026-08-23

- Restored and verified the isolated Supabase project `nursebridge-milestone2-dev` (`sxzhmflzegkznqrszrfv`); production was not accessed or changed.
- Replayed the milestone 3–5 foundation, grants hardening, atomic nurse-availability, and safe admin-team migrations in repository order.
- Confirmed the availability and admin-team tables, required nurse-profile columns, and both new RPC signatures exist.
- Confirmed `replace_my_nurse_availability(jsonb)` is executable by `authenticated` but not `anon`.
- Confirmed `manage_admin_team_member(uuid,uuid,text,boolean)` and `bump_operations_case(...)` are executable by `service_role` but not `authenticated` or `anon`.
- Confirmed all eight checked milestone tables have row-level security enabled. `visit_arrival_verifications` intentionally has no client policy, leaving it unavailable to client roles.
- Replaced the pre-existing permissive `public.applications` update policy with a nurse-owned, `applied`-to-`withdrawn` policy and restricted authenticated updates to the `status` column.
- Confirmed `authenticated` has no table-wide update privilege and cannot update `job_id`, `nurse_user_id`, or `note`.
- Supabase Security Advisor reported zero warnings and zero errors. Its three remaining notices are informational for intentionally server-only RLS tables with no client policies.
- The scripts were replayed through the SQL editor for isolated validation; no manual rows were inserted into `supabase_migrations.schema_migrations`.

## Remaining controlled gates

- Review and approve the database/API/admin deployment sequence before changing production.
- After deployment, run role-specific smoke tests for availability replacement, supervisor bootstrap/final-supervisor protection, recurring-care transitions, service recovery, and the locked finance ledger.
- Install the signed patient and nurse artifacts in place on an available iPhone and verify the new native date/time picker and core signed-in/signed-out flows.
- Payments, payouts, cards, archives, App Store/TestFlight uploads, and production money movement remain intentionally disabled and outside this implementation checkpoint.

## Nurse visit workspace hardening — 2026-09-22

- Checkpoint refreshes preserve unfinished report text for the selected visit.
- Opening another visit is blocked until report changes are saved and an unsent coordination message is sent or cleared.
- A new visit and its messages are published together after both reads succeed; failed reads retain the previous workspace. Successful switches clear the previous arrival PIN.
- Completing care checks for unsaved report changes and unsent messages before sending the completion request.
- Corrected the nurse TypeScript configuration to include its own `App.tsx` and `src` instead of the patient application's files.
- Nurse typecheck passed; all 10 nurse tests passed, including draft-preservation and cross-visit draft guards.
- Local toolchain inspection: macOS 27.0 (26A428), Xcode 27.0 (27A5218g), selected developer directory `/Applications/Xcode-beta.app/Contents/Developer`.
- These changes have not been verified on a device or deployed. Unsaved report text remains in memory; nurses must use Save draft to persist it before closing the app.
