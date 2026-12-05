---
id: HITLD-1317
title: HITLD-1127 moves to rc.3 with HITLD-1314, so rc.2 ships without the local owner-mode decision check
kind: decision
state: done
created: 2026-12-05
project: HITLD-15
decider: owner
answer: "A. Move 1127 to rc.3 and ship rc.2 without it: 1127 takes constraint_of HITLD-404 c2 with HITLD-1314 and leaves HITLD-67; rc.2 closes once HITLD-1142 lands."
answered_at: 2026-12-05T03:28:49.833Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-1127, HITLD-1313]
---

## Question

HITLD-1127 is in rc.2 and PR 799 stays unmerged until the structural fix HITLD-1314 lands (decision HITLD-1313). Does rc.2 wait for that, or does 1127 move to rc.3 alongside 1314?

Asked in the chief of staff session. HITLD-1302 already holds a decision-changing branch for the owner on the honest path; the open gap is a deliberately hostile branch.

Reversibility: two-way.

## Options and recommendation

- A. Move 1127 to rc.3 and ship rc.2 without it: 1127 takes constraint_of HITLD-404 c2 with HITLD-1314 and leaves HITLD-67; rc.2 closes once HITLD-1142 lands.
- B. rc.2 waits for the structural fix: HITLD-1314 is promoted to planned and made an rc.2 item; rc.2 does not close until it merges.
- C. Merge 799 at round 5 with a stated threat model: 799 merges at 39c5a65a; the structural fix follows in rc.3.

Recommended: Move 1127 to rc.3 and ship rc.2 without it. The gap needs a deliberately hostile branch; the honest path is held by the HITLD-1302 rule.

## Answer

Recorded in the front matter once answered.
