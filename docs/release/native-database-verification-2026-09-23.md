# Disposable database release verification — September 23, 2026

Status: **local database verification passed; not deployed or distributed.**
Application baseline: `a119cc4` on `consolidation/mac-work-20260730T181122Z`.
No application source, migration, dependency manifest, signing setting, production
configuration, original checkout, backup, or remote branch was changed in this pass.

## Evidence

The new `scripts/test-native-release-database.mjs` starts a fresh native PostgreSQL
17.10 cluster and PostgREST 16.3 on randomly selected loopback ports, replays all
**43 migrations in filename order**, and runs **14 scenario groups successfully**.
Each migration is executed unmodified, separately, preserving transaction/enum
boundaries. The report includes each migration's SHA-256 digest.

Final report: `.local-validation/native-release-9CQcvq/report.json`.
Completed at `2026-09-24T00:48:17.817Z` (September 23 local time).
Synthetic clusters and process logs are preserved
under ignored `.local-validation/`; both owned server processes were stopped.

| Scenario | Evidence |
| --- | --- |
| Recurring request, same-key overlap | One plan, one review case, one audit; changed payload rejected |
| Recurring audit failure | Plan/case rolled back; retry succeeded |
| Quote audit failure | Quote/estimated earning rolled back together |
| Quote same-key overlap | One quote, one earning, one audit |
| Different quote revisions racing | One accepted revision; stale writer rejected with `40001` |
| Recurring approval/cancellation racing | One plan decision, case disposition and audit; stale decision rejected |
| Cancellation versus checkpoint, report insert/update, message | Queued late writes rejected; existing draft retained; no partial history |
| Checkpoint wins before cancellation | Valid committed checkpoint remains; cancellation completes afterward |
| Canonical reassignment versus old nurse | Checkpoint/report/message rejected even with stale accepted-application evidence |
| HTTP recurring retry | Original plan returned even after operator activation; changed details produce `409` |
| HTTP recurring boundaries | Foreign source, nurse caller and direct status update denied; another patient's plan hidden |
| HTTP finance command | Anonymous/authenticated clients denied; service-only call succeeds |
| HTTP quote privacy and relationship | Internal economics/retry columns denied; other patient's quote hidden; nested version query works |
| HTTP report upsert | Updated draft retained, previous draft privately archived, patient cannot read draft, late overwrite rejected |

Concurrency proof uses **independent database sessions**. The first transaction
remains open until `pg_stat_activity` confirms the contender is waiting for a
database lock. This is not a timing-only `Promise.all` test. Cancellation uses
the actual terminal finalizer; reassignment deliberately changes the canonical
assignment while preserving stale accepted-application evidence to test the
write guard, not the full assignment product workflow.

The initial runtime attempt found PostgREST's missing system `libpq`. The harness
now supplies the isolated PostgreSQL package's library via its child-process
environment. One test assertion initially expected `201` for an update branch of
an upsert; PostgREST returned `200`. It now accepts either successful upsert status
and verifies the returned data, stored row and private revision. No warning or
permission was suppressed and no application code was changed to make tests pass.

## Isolation and fidelity limits

- The script does not accept a database URL or load `.env` files. PostgreSQL is
  initialized from scratch in a new repository-contained directory. No production
  seed, account, password, token, patient data, or device state is used.
- `scripts/fixtures/supabase-platform.sql` provides minimal synthetic `auth.users`,
  JWT-based `auth.uid()`, roles and Storage SQL objects needed by app migrations.
  Legacy public-schema default grants are established **before** replay; tests
  do not regrant privileges after the hardening migrations.
- Native PostgreSQL/PostgREST are real processes. This is **not a full Supabase
  stack**: GoTrue, Storage HTTP, Realtime, hosted Auth redirect settings, existing
  production data, actual deployed function ownership/default privileges and
  Supabase Security Advisor have not been verified.
- The PostgREST release and PostgreSQL patch versions are recorded, not claimed
  to match the currently hosted versions. PostgreSQL major version 17 matches
  the repository configuration.
- No Xcode build, device install, browser UI test, notification delivery, family
  delivery, live API smoke, payment operation, or milestone-wide acceptance is
  inferred from these checks.
- The prior application typechecks, workspace tests, admin build and Hermes
  export remain the evidence recorded in the transaction sprint. They were not
  rerun here because this pass changed only verification scripts/documentation.

## Reproduction (Apple Silicon macOS)

Run in the consolidation repository. If the ignored runtime is already present:

```sh
node scripts/test-native-release-database.mjs
```

One-time local runtime provisioning used:

```sh
npm install --prefix .local-validation/native-runtime --cache .local-validation/npm-cache --ignore-scripts --no-audit --no-fund --package-lock=true --save-exact @embedded-postgres/darwin-arm64@17.10.0-beta.17 pg@8.16.3
```

After inspecting its relative symlink manifest and hydration script, we ran
`node scripts/hydrate-symlinks.js` from
`.local-validation/native-runtime/node_modules/@embedded-postgres/darwin-arm64`.
This populates bundled library links only, not system paths. The npm packaging
version is a beta; the binary identifies as PostgreSQL 17.10.

The [official PostgREST installation guidance](https://postgrest.org/en/stable/explanations/install.html)
links to native releases. We downloaded the
[v16.3 Apple Silicon archive](https://github.com/PostgREST/postgrest/releases/download/v16.3/postgrest-v16.3-macos-aarch64.tar.xz)
to `.local-validation/native-runtime/`, verified SHA-256 against the release API,
confirmed its sole archive member was `postgrest`, then extracted it in that same
ignored directory:

```text
b4b6f45030c7ca94a653d775d74ed48037f7428b0a5a52eae6a90d654a2f0e41
```

No Homebrew packages or system services were installed. The harness sets its own
minimal environment and points PostgREST to the bundled `libpq`. Synthetic JWT
signing material is ephemeral and is not written to reports or committed.

## Controlled release checklist — not an instruction to deploy

1. Review local checkpoints and approve the exact release scope. Preserve the
   generated exclusions; build deployable outputs from source rather than
   committing the pre-existing `dist`/device-build artifacts.
2. Read the intended environment's migration ledger and deployed revision.
   Confirm existing migrations match expected history; **do not apply all 43
   migrations blindly to an existing database**. Review real owners, grants,
   exposed schemas and advisors in the approved environment.
3. Preserve a recoverable database checkpoint and record the previous API/admin
   release. Establish a maintenance window for affected mutation endpoints.
4. Keep commercial drafting disabled. Quiesce recurring creation/transitions,
   visit mutations and associated operator actions during schema/API/admin
   cutover. An old API that separately creates review cases must not run against
   the new recurring creation trigger.
5. Apply only missing approved migrations in order. The local September 23 set is:
   `20260923153456`, `20260923161027`, `20260923162342`, `20260923170250`,
   `20260923210020`. Resolve prerequisites from the ledger, not this list alone.
6. Deploy matching API and admin source before reopening writes. Updated mobile
   retry receipts follow API/RPC availability. Legacy mobile requests without
   keys remain supported but do not gain retry deduplication.
7. Run one authorized synthetic creation/retry/transition and role-denial smoke.
   Confirm plan/case/audit counts and safe failure behavior, then one combined
   admin/patient/nurse pass covering background/network recovery, saved drafts,
   terminal progress and cancellation/reassignment. Do not enable payments.
8. If cutover fails, keep affected writes paused. Preserve new records and error
   references; do not reset the database or blindly restore an old API whose
   duplicate case-writing behavior conflicts with the new trigger. Review a
   forward fix or explicitly approved compatible rollback.

Next approval boundary: scoped environment inspection/deployment and combined
device/browser acceptance. This checkpoint does not authorize a push, production
migration, outside-tester beta, installation, distribution, or financial enablement.
