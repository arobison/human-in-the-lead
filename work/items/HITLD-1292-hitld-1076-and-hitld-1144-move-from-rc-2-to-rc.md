---
id: HITLD-1292
title: HITLD-1076 and HITLD-1144 move from rc.2 to rc.3; HITLD-1142 stays in rc.2
kind: decision
state: done
created: 2026-12-04
project: HITLD-15
decider: owner
answer: "C. Move 1076 and 1144, keep 1142: 1142, the merge-path correctness gap, stays in rc.2; 1076 and 1144 move to rc.3."
answered_at: 2026-12-04T22:53:10.800Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-1291, HITLD-137]
---

## Question

Move the three hardening gaps (HITLD-1076 a dispatch that reaches its budget frees its slot, HITLD-1142 a merge that lands but cannot record its state file, HITLD-1144 a bare-folder public_globs entry matches nothing) out of rc.2 into rc.3? Each has a workaround. 1142 is the one merge-path correctness gap.

Asked in the chief of staff session on 2026-12-04, the second question of the rc.2 cut-line talk after HITLD-1291. Placement is by constraint_of: 1076 joins HITLD-404 c3; 1144 joins HITLD-404 with the clause left as c? to link at shaping; 1142 keeps its link under HITLD-67.

Reversibility: two-way.

## Options and recommendation

- A. Move all three to rc.3: 1076, 1142 and 1144 take a constraint_of on HITLD-404 and lose HITLD-67. rc.2 drops 3 items and about 0.5M estimated tokens.
- B. Keep all three in rc.2: rc.2 carries all three and stays at 17 open constraints.
- C. Move 1076 and 1144, keep 1142: 1142, the merge-path correctness gap, stays in rc.2; 1076 and 1144 move to rc.3.

Recommended: Move all three to rc.3. Each has a workaround and none gates a consumer step.

## Answer

Recorded in the front matter once answered.
