---
id: HITLD-1171
title: A proposed item runs the local queue's and adversary's branch tests without the owner's credentials
kind: decision
state: done
created: 2026-11-30
project: HITLD-15
decider: owner
answer: "A. File a proposed item, rc.4: Run those tests under a separate OS user or namespace with no network; CI for agent branches holds no secret."
answered_at: 2026-11-30T04:02:34.242Z
answered_via: question-tool
answered_by: owner
---

## Question

Walk-through 7 of 12, recommendation 8. HITLD-955 sandboxes local executors but the merge queue and adversary run branch tests as the orchestrator's user beside the GitHub sign-in and the store. File it?

Walked through with the owner on 2026-11-30, one question at a time, from Fable design implications.md (reports/, 2026-11-28).

Reversibility: two-way.

## Options and recommendation

- A. File a proposed item, rc.4: Run those tests under a separate OS user or namespace with no network; CI for agent branches holds no secret.
- B. Fold it into HITLD-955: One more Done-when line on an already large item.
- C. Do not file: Local push mode stays as documented in 6.3.

Recommended: File a proposed item, rc.4. It reuses the 955 sandbox mechanism, so it waits for it.

## Answer

Recorded in the front matter once answered.
