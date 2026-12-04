---
id: HITLD-1291
title: The permission path (HITLD-254, 805, 804, 1203, 1153) moves from rc.2 to rc.3
kind: decision
state: done
created: 2026-12-04
project: HITLD-15
decider: owner
answer: "A. Move all five to rc.3: HITLD-254, 805, 804, 1203 and 1153 lose constraint_of HITLD-67 and take constraint_of HITLD-404 c4. rc.2 drops 5 items and about 0.8M estimated tokens. Until rc.3 the orchestrator still needs owner-typed allows and the chief of staff stays the relay."
answered_at: 2026-12-04T22:51:40.374Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-67, HITLD-137]
---

## Question

Move the permission-path chain (HITLD-254 design, HITLD-805, HITLD-804, HITLD-1203, HITLD-1153) out of rc.2 and into rc.3? rc.2 had 22 open constraints and about 3.4M estimated tokens. The chain is a design plus build that removes friction (the orchestrator needing owner-typed allows and the chief of staff as relay); rc.2's Consumer live does not need it. Placement is by constraint_of: the five join HITLD-404 c4 (a delegate's permission denial reaches the chief of staff without the owner carrying it), which rc.3 (HITLD-400) needs.

Asked in the chief of staff session on 2026-12-04 while talking through the rc.2 cut-line. The committed allow rules (HITLD-1115) are already on main.

Reversibility: two-way.

## Options and recommendation

- A. Move all five to rc.3: HITLD-254, 805, 804, 1203 and 1153 lose constraint_of HITLD-67 and take constraint_of HITLD-404 c4. rc.2 drops 5 items and about 0.8M estimated tokens. Until rc.3 the orchestrator still needs owner-typed allows and the chief of staff stays the relay.
- B. Keep all five in rc.2: The permission friction is fixed in this release; rc.2 stays at 22 constraints and about 3.4M tokens, and HITLD-254 must be designed before 804 and 805 can start.
- C. Move only 254, 804 and 805; keep 1203 and 1153: 1203 and 1153 stay in rc.2; the design and build chain moves to rc.3.

Recommended: Move all five to rc.3. The chain is the longest in rc.2 and no consumer step depends on it; rc.2 ships no sooner with it in.

## Answer

Recorded in the front matter once answered.
