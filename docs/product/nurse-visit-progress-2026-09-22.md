# Nurse active-visit progress — 2026-09-22

Implemented in the consolidation checkout:

- A nurse timeline shows all ten checkpoints, recorded timestamps, the next checkpoint, and pending steps. Duplicate or escalation events do not inflate the count.
- Report submission explains the handoff and four-section requirements. Draft saving remains available before handoff.
- Completion shows the remaining requirements and blocks incomplete checkpoints, incomplete or unsaved reports, reports not yet submitted, and unsent messages. Event handlers use the same readiness rules as the controls.
- The shared report rule now permits submission after either patient handoff or the final checkpoint while the job remains assigned. Previously, recording the final checkpoint before submitting caused the report endpoint to reject submission. Completed and cancelled jobs remain excluded.

Verification:

- Nurse typecheck and all 12 nurse tests passed.
- Shared workflow build and all 14 tests passed, including report submission after the final checkpoint and rejection for terminal jobs.
- API typecheck and targeted completion-route, privacy, and validator tests passed.
- All 37 patient mobile tests passed.
- Source review confirmed existing patient progress and four-section summary surfaces. The checked-in report policy permits patient owners to read submitted/amended reports; drafts are excluded. Summary rendering does not merge structured residence/access fields into report text. This is not automatic redaction of sensitive text manually entered by a nurse.
- React review: readiness is derived from current state; the timeline component is defined outside App, uses stable checkpoint keys, and communicates status in words as well as color.

Delivery limits:

- No production database, API deployment, phone installation, or native build was performed for this checkpoint.
- The shared workflow change requires rebuilding and deploying the API before the updated after-final-checkpoint submission path works against that API.
- This source review does not establish the live database policy state or a completed end-to-end device test.
