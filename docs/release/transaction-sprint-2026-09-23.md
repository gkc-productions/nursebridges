# Transaction reliability sprint — September 23, 2026

Scope: local implementation only, followed by one batched verification pass. No production database changes, deployment, push, signing, installation, or commercial enablement.

Local code checkpoints: `81dab41` (recurring retries) and `d46513a` (quote/earnings drafts). Neither was pushed as part of this sprint.

Follow-up: [native disposable database verification](native-database-verification-2026-09-23.md) now passes all 43 migrations and 14 lock-contention/rollback/PostgREST scenario groups. The limitations below describe the original sprint; the follow-up closes those specific local database checks, not hosted-platform or device acceptance.

## Work packages

1. **Recurring-request retries:** patient-scoped keys, a unique index, transaction-scoped advisory locks, exact normalized payload conflict detection, and minimal creation snapshots. Existing patient role/ownership/preferred-nurse RLS still controls new requests. Replay is checked before relationships that may have changed after a successful creation.
2. **Patient retry recovery:** SecureStore receipts retain the original payload across app restarts and clock changes. API/user/job scopes are distinct. Repeated taps are serialized. Ambiguous requests cannot silently switch to new details; unreadable storage stops submission. A confirmed matching selection returns the existing plan rather than creating another pattern.
3. **Atomic quote drafts:** the service-only command validates admin/team authority, locks the canonical job then earnings, checks rendered quote version/assignment, and saves quote, estimated earnings, and audit together. Quotes retain their intended nurse guarantee even before assignment. Offered/authorized quotes and non-estimated, adjusted, paid, available, voided-current-nurse, or reassigned earnings require review rather than being overwritten.
4. **Admin retry/revision UX:** exact numeric validation, saved same-tab retry receipts scoped to the verified admin, preserved original request versions, and explicit refreshed revision preparation. A late old attempt and a revised attempt cannot both insert at the same expected version. Retiring a local receipt does not void a quote or change an earning. No names, clinical details, credentials, or tokens are stored in these session receipts.

Internal quote guarantee and retry columns are excluded from authenticated patient column grants; existing public-facing quote columns remain subject to RLS. The admin server reads them only after finance/supervisor authorization. There is no charge, authorization, settlement, payout, or refund implementation in this sprint. The existing commercial-write environment gate is unchanged and payment processing remains disabled.

## Verification

Completed as one consolidated pass, followed by focused checks for final-review hardening:

| Check | Result |
| --- | --- |
| Workspace type checks | Passed (all five packages) |
| Workspace tests | 206 passed: shared 17, patient 40, nurse 14, admin 41, API 94 |
| Isolated database tests | 36 passed across four fixtures, including the final late-earnings-change check |
| Admin production build | Passed, including the final review changes |
| Patient iOS Hermes export | Passed; dotenv loading disabled for this bundling check |
| Whitespace/conflict checks | `git diff --check` passed |

Commands: `pnpm -r --if-present typecheck`; `pnpm -r --if-present test`; `node --test scripts/test-atomic-recurring-care.mjs scripts/test-atomic-quote-drafts.mjs scripts/test-recurring-care-migration.mjs scripts/test-visit-write-migration.mjs`; `pnpm --filter @nursebridge/admin build`; `EXPO_NO_DOTENV=1 pnpm --filter @nursebridge/mobile exec expo export --platform ios --output-dir ../../.local-validation/transaction-sprint-patient-export`.

The late-change fixture initially failed because of its schema lookup, then because changing an earnings row inside that same insert causes PostgreSQL's self-update rejection. Moving the deterministic injection to the preceding quote insert tested the intended inter-statement guard and passed. The focused admin tests, quote fixture, and admin build were rerun after review; unrelated suites and phone tests were not repeatedly run.

Database fixtures exercise actual command migrations in isolated PGlite, including the patient request RLS policy. They do not establish real concurrent-session behavior or replace a full Supabase migration/RLS replay. No signed native build, browser interaction, or physical-device test is claimed. Logs and the synthetic export remain ignored under `.local-validation/`.

## Release gates and limitations

- Deploy neither API nor admin code until the corresponding migrations are applied. Follow the coordinated recurring-route cutover in [the atomic recurring-care checkpoint](atomic-recurring-care-2026-09-23.md); old API instances must not write separate review cases alongside the new trigger.
- Keep commercial drafting disabled during migration/admin cutover. No approval to turn it on is implied.
- Full local migration replay, independent-session contention and PostgREST relationship/column-grant checks subsequently passed in the linked follow-up. Hosted-platform parity/advisors and one combined admin/phone pass remain required before release acceptance.
- Local CLI 2.72.8 does not provide database advisors. No live advisor call is authorized here; include advisors in the approved disposable/full-environment verification.
- Native PostgreSQL/container commands were initially absent from PATH. The follow-up provisioned repository-contained PostgreSQL/PostgREST binaries in ignored validation storage; no system-wide installation or production database was used.
- Legacy recurring clients without request keys remain supported but do not receive retry deduplication. Deploy the updated API before the updated mobile bundle. Missing RPCs fail closed rather than falling back to an unsafe insert.
- SecureStore receipts may be unavailable after app/device storage loss. An unconfirmed recurring request then needs reconciliation against existing plans; arbitrary cross-device requests are not content-deduplicated.
- Admin receipts survive refreshes in the same tab, not all browser/device storage loss. Expected-version checks independently prevent two concurrent drafts from creating the same quote version.
- Existing historical quotes are not backfilled with inferred guarantees. Assignment after an unassigned draft does not automatically create earnings; that remains an explicit future workflow.
- No historical duplicates, original repositories, backups, existing generated output, secrets, or user data are removed or rewritten.

## Next target

Review the follow-up's controlled release checklist, then obtain scoped environment/deployment approval and complete a combined device/browser pass. Actual quote offers, patient authorization, assignment-linked guarantee acceptance, and approved payout operations remain separate product/operational gates; do not infer them from a draft ledger.

Implementation follows [Supabase function privilege guidance](https://supabase.com/docs/guides/database/functions) and [RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security): invoker rights where possible, explicit function/column grants, and no client-supplied authorization metadata.
