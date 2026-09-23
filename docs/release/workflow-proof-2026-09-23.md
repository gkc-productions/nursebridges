# September 23 workflow checkpoint

## Verified scope

One existing synthetic structured-intake visit was exercised on the separate patient and nurse iPhone apps and inspected in the live admin console. This is not a claim that all milestones or release gates are complete.

- User confirmed nurse draft text persisted after leaving and reopening the visit.
- Arrival PIN verification displayed success on the nurse phone.
- Read-only database inspection confirmed completed job status, all ten visit checkpoints, and submitted report status.
- Patient initially displayed stale facility-check-in progress. The local patient fix refreshes job status and coordination data together on foreground return and pull-to-refresh. User subsequently confirmed the updated display.
- Live admin page showed completed status, all ten checkpoints, the submitted four-section report, and patient feedback with rebooking preferences.
- Nurse layout changes were confirmed visible by the user: collapsible responsibilities, readable heading, missing-mobility guidance, and no API hostname in the header.

## Checks and boundaries

- Existing API tests: 86 passed.
- Existing patient tests: 37 passed; typecheck passed.
- Existing nurse tests: 13 passed; typecheck passed.
- Phone evidence is user-observed; automated tests do not simulate the full native UI.
- Patient/nurse source fixes are local; no new release distribution or production deployment is implied.
- Earlier nurse authentication auto-refresh warning remains unresolved. Metro contains network failures, but not the exact error shown on the phone. Authentication health subsequently returned HTTP 200.
- No patient records, report bodies, credentials, PINs, or tokens are reproduced here.

## Next engineering slice

Handle externally cancelled, completed, or no-longer-assigned nurse visits without presenting stale actionable controls or silently discarding unsaved report text. Add focused regression coverage before extending no-show, reassignment, and escalation policies.

Cancellation phone proof, interrupted-visit recovery, permission-boundary checks, broader milestone verification, and closed-beta release gates remain open. Older July/August roadmap snapshots are historical evidence, not current completion claims.

## Exception handling slice — local implementation

- Nurse action eligibility now uses the refreshed job list instead of the stale selected-job snapshot.
- Returning from background triggers a workspace refresh. Unconfirmed assignment state disables visit writes until refreshed successfully.
- PIN verification, checkpoint recording, report saving/submission, messaging, and completion re-read assignment state before writing. Network failure prevents the write; no automatic write retry is introduced.
- Cancelled, completed, missing, or differently assigned visits show a review/operations notice. Stale residence details and fetched conversation history are hidden while access is unconfirmed or no longer active.
- Unsaved report/message text is not overwritten by assignment refresh. Closing an unavailable visit with unsaved text requires explicit local discard confirmation; saved server records are never deleted.
- Nurse typecheck and 14 existing/focused tests pass, including terminal, reassigned, missing, unknown, and unconfirmed assignment decisions.
- These are client-side safeguards, not a database transaction. A status change between the preflight read and a write still depends on server authorization and atomic transition checks. Full report/message mutation race review remains open.
- No production changes, synthetic cancellation, push, or new device build was performed for this slice. Native interruption/cancellation interaction is not yet verified.

### Remaining implementation order

Update: the four-workstream local follow-through is recorded in [the reliability sprint checkpoint](reliability-sprint-2026-09-23.md). The list below is the original sequence; it must not be read as production acceptance. Database deployment, concurrent-session proof and phone auth recovery remain open.

1. Review server report/message/checkpoint boundaries against cancellation and reassignment races; preserve audit/report history and add route-level regression coverage.
2. Define and implement operator-owned interrupted-visit/no-show resolution without falsely marking care complete or assuming safe handoff.
3. Resolve nurse session-refresh warnings with reproducible evidence; improve patient sign-in diagnostics.
4. Verify recurring-care/service-recovery and pricing approval workflows against the existing milestone definitions; payments remain disabled.
