---
id: HITLD-1295
title: "A web session's two ID forms (cse_ and session_) are accepted or mapped everywhere an orchestrator uses them: dispatch start --session, and the executor brief's report address"
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- `hitld dispatch start --session <ID>` accepts a web session's `session_` ID and the `cse_` form the lease records as the same session, so it does not fail with lease-lost on the form alone.
- The executor brief prints the report address in the form `send_message` can address on the web (`session_...`) wherever the run is on the web, not only the harness-ID form (`cse_...`).
- A test covers both forms for the lease check and a brief written for a web orchestrator.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Seen 2026-12-04 by orch-23 starting HITLD-1264 (dispatch D-01M91M1Y7NJN4NAS): `dispatch start --session <session_ ID>` failed with lease-lost because the lease records the `cse_` form (it omitted the flag as a workaround), and the brief told the executor to report to the `cse_` ID, which `send_message` cannot address on the web, so the chief of staff had to rewrite the address by hand in the executor's prompt.

## Notes

Seen again on 2026-12-04 by orch-23: `hitld dispatch follow-up` also prints the report address in the `cse_` form, which `send_message` cannot address on the web, and the chief of staff had to substitute the `session_` form by hand. Add it to the Done-when: the follow-up message prints the form the harness can address.


Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Related: HITLD-124 (session identity without flags).

Checked: lease-lost, cse_, session_, harness-ref. Found HITLD-124 (session identity without flags), HITLD-497 (follow-up work outliving a session); neither covers the two ID forms. No duplicate.
