---
id: HITLD-1312
title: HITLD-1142 is promoted from proposed to planned now, so rc.2 can close with it
kind: decision
state: done
created: 2026-12-05
project: HITLD-15
decider: owner
answer: "A. Promote to planned now: 1142 becomes planned and the orchestrator can dispatch it alongside the HITLD-1127 round; owner-held at merge (merge path)."
answered_at: 2026-12-05T03:09:37.368Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-1142, HITLD-1292]
---

## Question

HITLD-1142 (a merge that lands on GitHub but cannot take the state file's lock leaves the pull request marked unmerged until the next pass) was kept in rc.2 at HITLD-1292 but is still proposed, so nothing dispatches it. When is it promoted to planned?

Asked in the chief of staff session. Promoting a proposed item stays the owner's (HITLD-503).

Reversibility: two-way.

## Options and recommendation

- A. Promote to planned now: 1142 becomes planned and the orchestrator can dispatch it alongside the HITLD-1127 round; owner-held at merge (merge path).
- B. Promote after 1127 merges: 1142 stays proposed until HITLD-1127 has landed, so merge-path reviews do not overlap.
- C. Move it to rc.3: 1142 takes a constraint_of on HITLD-404 and leaves HITLD-67; rc.2 closes without it.

Recommended: Promote to planned now. The owner kept it in rc.2, and rc.2 cannot close while it is proposed.

## Answer

Recorded in the front matter once answered.
