# Atomic recurring-care checkpoint — September 23, 2026

Status: implemented and verified locally only. No production migration, deployment, push, device installation, or payment enablement.

Later evidence: [the native database verification](native-database-verification-2026-09-23.md) passed full local migration replay, real-session recurring/quote/visit races, and selected HTTP/RLS boundaries. Hosted Supabase and device acceptance remain gated.

## Changes

- Patient plan insertion creates its linked intake case and audit record within the same transaction. A failed case or audit write rolls back the plan.
- The service-only transition command validates the server-authenticated admin actor, configured operator/supervisor membership, allowed status transition, and the exact version rendered to the operator.
- Plan, review-case disposition, and audit changes commit together. Stale actions are rejected instead of overwriting newer work.
- Closed review history is retained; a subsequent transition creates fresh review work. Legacy unlinked plans adopt an active matching intake case or receive a new one during a successful transition.
- Activating a pattern does not schedule visits, assign nurses, approve individual pricing, or move money.

## Local verification

- `pnpm -r --if-present typecheck`: passed.
- `pnpm -r --if-present test`: 195 tests passed.
- `node --test scripts/test-atomic-recurring-care.mjs scripts/test-recurring-care-migration.mjs scripts/test-visit-write-migration.mjs`: 21 tests passed against synthetic isolated PostgreSQL fixtures using PGlite.
- `pnpm --filter @nursebridge/admin build`: passed.
- `git diff --check`: passed.

Database tests cover forced case/audit failures, rollback, actor restrictions, stale versions, terminal transitions, preservation of previous case history, and legacy case linking. These fixtures are not full production-schema replay, real concurrent-session proof, or device/browser acceptance.

## Required rollout gates

1. Verify the full migration chain, RLS policies, and concurrent writes against a disposable database first.
2. Obtain scoped deployment approval and preserve a recoverable database checkpoint.
3. Quiesce recurring-care creation/status mutations during a coordinated migration/API/admin cutover. The old API separately inserts an intake case; running it with the new creation trigger could create duplicate cases. Do not perform a mixed-version rolling deployment for these routes.
4. Apply prerequisites and `20260923162342_atomic_recurring_care_commands.sql`, then deploy the matching API and admin code before restoring recurring mutations.
5. Verify one synthetic creation and transition, including ownership, case linkage, and audit counts. Do not blindly roll back to the old API while the new trigger remains active.

## Remaining work

- Stable request keys and payload-conflict checks were subsequently implemented locally in [the transaction sprint](transaction-sprint-2026-09-23.md). Legacy clients without keys still require reconciliation after a lost response. Transactional writes alone do not deduplicate requests.
- Local full-schema/concurrency checks subsequently passed; complete hosted-platform parity and deployed UI verification before release acceptance.
- No historical case deduplication or bulk rewrite is included. Existing ambiguous records require separate review.
- Quote/earnings transaction hardening was subsequently implemented in the transaction sprint and verified locally; payments remain disabled.
