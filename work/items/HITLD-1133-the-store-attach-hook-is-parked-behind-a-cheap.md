---
id: HITLD-1133
title: The store-attach hook is parked behind a cheap check; the owner types the attach
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Park the probe, record the docs finding: HITLD-1117 stays proposed in rc.3 and is rewritten so it first checks whether a PermissionRequest hook can answer a forced ask; doc findings go on HITLD-804, 805, 1114 and 1117; the owner-typed attach stays the working path."
answered_at: 2026-11-29T05:49:20.516Z
answered_via: question-tool
answered_by: owner
---

## Question

Do we still spend a throwaway-session probe on a store-attach hook, given the docs say a hook allow cannot override a server-forced ask?

HITLD-1114 observed that add_repo asks under server_policy_ask_only even with a committed allow rule. The owner first chose to run the hook probe, then, shown the official docs (a hook allow does not override ask rules or organization-forced asks; committed settings are read only in a one-repository session), parked it.

Reversibility: two-way.

## Options and recommendation

- A. Park the probe, record the docs finding: HITLD-1117 stays proposed in rc.3 and is rewritten so it first checks whether a PermissionRequest hook can answer a forced ask; doc findings go on HITLD-804, 805, 1114 and 1117; the owner-typed attach stays the working path.
- B. Run the hook probe anyway: One throwaway session with the owner present to answer one prompt; the docs predict it fails.
- C. Drop the hook idea: Close HITLD-1117 as impossible by design.

Recommended: Park the probe, record the docs finding. The docs predict failure and the probe costs a session with the owner present.

## Answer

Recorded in the front matter once answered.
