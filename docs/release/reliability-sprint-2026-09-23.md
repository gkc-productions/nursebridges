# September 23 reliability sprint — local checkpoint

Status: local implementation and automated checks. **Not deployed, not pushed, and not a declaration that milestones 3–5 are fully released.**

## Delivered work

| Workstream | Local implementation | Remaining proof |
| --- | --- | --- |
| Visit mutation safety | Checkpoint, report and message writes validate canonical assignment and active status. A database trigger locks the same job row used by assignment/terminal commands. Ordered checkpoints use server time. Restricted report revisions preserve prior text; submitted reports cannot become drafts or be overwritten after completion. Safe conflict responses do not expose upstream details. | Full schema replay, real concurrent sessions, RLS/PostgREST integration and cancellation phone smoke. |
| Interrupted visits and no-shows | Admin can open and claim a linked exception. Resolution requires type, handoff evidence or an explicit reason handoff is unnecessary, a summary, and a follow-up plan. Service-only command checks actor/team/owner/version, updates the case and writes audit atomically. No change to job status, assignment, money, or patient data. | Signed-in browser interaction and isolated deployed workflow smoke. |
| Authentication recovery | Patient and nurse foreground/background refresh lifecycle; token rotation no longer resets the open workspace. Returned session errors are inspected. Network failures do not trigger local sign-out. Login errors are actionable and sanitized; nurse password input is masked. Admin 403 no longer logs out the operator; invalid-session cleanup is local. | Phone background/token-expiry/network recovery, including reproduction of the original auto-refresh warning. |
| Recurring-care / pricing review | Team lookup failures deny access; an inactive roster is not treated as empty bootstrap. Recurring transitions check status and update timestamp. New RLS policy permits patient requests for review, not direct approval/edit/delete. Source visits and preferred-nurse relationships are checked. Finance remains a disabled draft ledger, not payments. | Full RLS replay; recurring case/audit atomicity, quote/earnings atomicity and patient price-acceptance design remain open. |

React review led to async identity guards, lifecycle cleanup, accessible input labels and failure-safe loading states. Postgres review led to row locking, restricted history, fail-closed policies, service-only resolution, and atomic audit.

## Verification

- Workspace tests: **192 passed** (shared 17, API 92, admin 32, patient 37, nurse 14).
- All five workspace TypeScript checks passed.
- Admin Next.js production build passed with the new resolution route.
- Patient and nurse iOS JavaScript/Hermes exports both passed. These are bundle checks, not signed native builds or installs.
- Isolated PGlite PostgreSQL checks: **11 passed** across two migration suites. Tests execute the actual new SQL against synthetic fixtures, including denied roles, terminal/reassigned visits, checkpoint ordering, report preservation, version conflicts, audit rollback, direct-resolution/owner-change denial, and recurring-care RLS.
- One initial regression failed because the shared refresh-token matcher did not accept string errors; fixed without weakening the test, then reran the complete suite successfully.
- `git diff --check` passed.

These are **not** full Supabase migration replay, Security Advisor output, independent database connection race tests, native Xcode builds, or physical-device verification. No live account, production data, server, profile, certificate, environment file, or remote branch was changed.

## Commands / reproducibility

Local implementation checkpoints (not pushed):

- `cfa4b09` — visit mutation guards, report history, and audited operations exception resolution.
- `05492b2` — patient/nurse/admin authentication recovery and workspace preservation.
- `933f8a3` — recurring-care policy and finance/continuity permission hardening.

Run from the consolidation repository root:

```sh
pnpm exec supabase migration new guard_visit_writes_and_exception_resolution
pnpm exec supabase migration new restrict_recurring_care_client_transitions
npm install --prefix .local-validation --no-save --package-lock=false @electric-sql/pglite@0.5.8
node --test scripts/test-visit-write-migration.mjs scripts/test-recurring-care-migration.mjs
pnpm -r --if-present typecheck
pnpm -r --if-present test
pnpm --filter @nursebridge/admin build
pnpm --filter @nursebridge/mobile exec expo export --platform ios --output-dir ../../.local-validation/patient-export
pnpm --filter @nursebridge/nurse exec expo export --platform ios --output-dir ../../.local-validation/nurse-export
git diff --check
```

Migration creation commands document provenance; **do not rerun them to validate**. Run the test commands against the checked-in migrations instead. PGlite is a local validation tool, not a new application dependency. Logs, dependency cache, and exported bundles live under ignored `.local-validation/`; bundles may contain public runtime configuration and must not be committed or uploaded as test evidence.

## Deployment order and safety gates

1. Replay the existing migration chain plus the two new migrations on an approved isolated Supabase project. Check actual RLS policies, function ownership and default grants; run security advisors.
2. Use two database sessions to race cancellation/reassignment against each supported write. Recheck direct REST attempts, report upsert, and rollback behavior. This is mandatory before claiming race safety in production.
3. Review legacy resolved job-linked support cases. No historical rows are rewritten by this migration; future terminal edits require structured resolution. Existing report authors are immutable: reassignment does not silently transfer/overwrite their report.
4. Plan supervised case ownership transfer separately. The generic update endpoint cannot remove/replace an already claimed visit-case owner; an authorized supervisor may resolve it while preserving ownership. No new transfer command is included.
5. With separate deployment approval, apply migrations before publishing the corresponding API/admin release. Confirm role-denial and exception resolution using synthetic records only. Keep commercial ledger writes and all money movement disabled.
6. Perform one combined patient/nurse phone pass: sign in, background/resume, transient offline recovery, draft preservation on token rotation, cancelled/reassigned write rejection, patient final progress/report display. No automatic installation or launch is authorized by this local checkpoint.

## Known limits / next engineering work

- This does not resolve the original phone auto-refresh warning by evidence; it improves lifecycle and error handling. No warning suppression was added.
- Report history protects accepted prior saves; unsaved drafts remain memory-only and two active clients can still produce last-writer-wins report content with archived history. Multi-author/amendment and optimistic-version UX need a separate policy.
- Arrival-PIN verification remains a separate command and is not made transactional with cancellation by this sprint.
- Recurring-plan creation plus operations-case creation, recurring transition plus case/audit update, and quote plus earning-record creation are still multi-write workflows. They require an atomic command/idempotency pass before broader beta or enabling the commercial ledger.
- A recurring plan's active status still does not schedule, assign or charge individual visits. The draft-quote screen is not a patient pricing-acceptance/payment workflow.
- Family delivery proof, legal/clinical scope approval, Android verification, broader milestone acceptance and release/distribution gates remain separate.

## Exclusions preserved

No source originals/backups were modified. Existing tracked API `dist` changes were left untouched and excluded from commits. Untracked API/shared `dist`, native build directories, admin `tsconfig.tsbuildinfo`, runtime configuration, environment files, credentials, and local validation artifacts remain unstaged. No push or production migration is part of this checkpoint.
