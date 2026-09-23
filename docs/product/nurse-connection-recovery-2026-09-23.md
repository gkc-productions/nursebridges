# Nurse connection recovery

- Failed schedule reads now surface a load error and preserve the previous workspace instead of replacing jobs with an empty list.
- Workspace loads triggered by authentication events now catch failures and provide refresh guidance.
- Requests time out after 20 seconds, including response-body reads. Timeout guidance asks the nurse to check whether an action was saved before retrying; mutations are never retried automatically.
- Network failures, interrupted requests, malformed upstream responses, expired sessions, forbidden actions, conflicts, and rate limits have controlled messages. Raw upstream bodies are not displayed.
- Successful report saves still use the write response introduced in the previous checkpoint.

Verification: nurse TypeScript check and all 13 tests passed. Request tests cover JSON success, empty 204, HTML upstream failures, conflict bodies, network failure, timeout, and cancellation. No live service or device interaction was performed.

Remaining limits: request payloads are typed but are not runtime schema-validated; selected visit status reconciliation and native recovery behavior still need further verification. This checkpoint does not change API authorization or deployment.
