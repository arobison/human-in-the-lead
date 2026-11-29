---
id: HITLD-1152
title: The Agent-Model trailer stays required on executor commits; HITLD-1137 (make it optional) is dropped
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Drop HITLD-1137: HITLD-1137 is dropped. HITLD-203 stands: the Agent-Model trailer carries the model ID and the brief tells executors to add it. A missing trailer is a compliance problem the chief of staff watches, not a rule change."
answered_at: 2026-11-29T17:37:29.574Z
answered_via: question-tool
answered_by: owner
---

## Question

Decision HITLD-203 says every agent commit carries the model ID in an Agent-Model trailer. HITLD-1137 (proposed) would make the trailer optional because an executor session's built-in rule forbids model identifiers in commit messages. Do we drop HITLD-1137 and keep HITLD-203 as decided?

2026-11-29. The HITLD-1114 and HITLD-1115 executors left Agent-Model off some commits because of their session rule, and the owner reminded the chief of staff that HITLD-203 already decided model names in commits are fine. Executors can still add the trailer when the brief says so (HITLD-1001 added the brief line and the close check); the harness rule is a default the brief overrides.

Reversibility: two-way.

## Options and recommendation

- A. Drop HITLD-1137: HITLD-1137 is dropped. HITLD-203 stands: the Agent-Model trailer carries the model ID and the brief tells executors to add it. A missing trailer is a compliance problem the chief of staff watches, not a rule change.
- B. Keep HITLD-1137: Design the trailer as optional (the dispatch ledger as the source of the model) and bring HITLD-203 in line.

Recommended: Drop HITLD-1137. The policy was already decided in HITLD-203; making the trailer optional would reverse it to suit one harness default that the brief can override.

## Answer

Recorded in the front matter once answered.
