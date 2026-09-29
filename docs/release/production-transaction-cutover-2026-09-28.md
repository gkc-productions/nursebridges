# Production transaction cutover — September 28, 2026

Project: `bkhxrlvxtzeutdnatgwd`. Production API and admin VM: `nursebridge-vm`.

## Preparation

- Restored the prior production database archive into an isolated Supabase Postgres 17 container, including roles, ownership and grants. No network or public ports.
- Rehearsed the five planned migrations against restored data. A rollback-only synthetic workflow exposed that the existing recurring-care `updated_at` trigger overwrote the explicit transition timestamp with transaction start time.
- Added a dedicated recurring-care timestamp trigger in `20260928120000_recurring_care_monotonic_updated_at.sql`. The shared trigger for other tables was not changed.
- Rehearsed all six migrations with the production `postgres` role, preserving every pre-existing `public` and `app_private` table value. The synthetic workflow verified retry deduplication, case/audit linkage, valid and stale transitions, and critical role permissions. Its rows were rolled back.
- Staged the matching API/admin build in `/home/nurseapp/releases/b2cd830-rollout-20260925`. Frozen-lockfile install, builds, 152 package tests and package type checks passed.

## Cutover

- Preserved the previous API/admin systemd release configuration under `/home/nurseapp/restore-checkpoint-20260925T0210Z`.
- Stopped both services. An initial status-check script error caused a safe early stop and restart of the old services before any backup or migration. The status check was corrected, and the services were stopped again for the actual cutover.
- Created a fresh ignored, permission-restricted archive at `.local-validation/production-db-backup-20260929T010014Z`: custom-format database dump 587,358 bytes; roles export 5,342 bytes; 67 table-data entries. TOC parsing and complete archive decoding passed. Earlier equivalent backup was successfully restored in isolation; this particular fresh archive was not separately restored.
- Applied the six migrations and their six ledger entries in one transaction, together with the rollback-only synthetic workflow. The transaction committed successfully.
- Switched both services to the staged release and verified local API health and admin login returned HTTP 200.

## Post-cutover checks

- Hosted ledger has all six expected entries; new recurring trigger is installed.
- Synthetic request left zero persisted rows.
- `authenticated` cannot execute the service-only quote draft command.
- API/admin services are active with the staged working directory.
- Public API health returned HTTP 200. Unauthenticated recurring-care endpoint returned HTTP 401.
- Public admin login is gated by Cloudflare Access; unauthenticated probes returned 302 or 403 depending on client, so authenticated browser acceptance remains unverified.
- Commercial ledger remains disabled in the existing environment configuration. No payment activation was part of this cutover.

## Recovery boundary

The previous API release must not be restarted against the new recurring-case trigger: it separately creates review cases. If a fault appears, stop affected writes and use a compatible forward repair or an explicitly planned database/application rollback from the preserved checkpoint. The database backup excludes Storage object bytes, role passwords and external platform configuration.

No original repository, staging copy, backup or historical production release was deleted. No Git push was performed.
