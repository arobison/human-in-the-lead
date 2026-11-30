---
id: HITLD-1164
title: Fifteen proposed items leave the rc.2 gate for the milestones of the next releases; HITLD-1142 and HITLD-1144 stay
kind: decision
state: done
created: 2026-11-30
project: HITLD-15
decider: owner
answer: "A. Move the fifteen out of rc.2: Each item's constraint moves from HITLD-67 to a milestone the release after rc.2 needs (HITLD-404, HITLD-191 or HITLD-405). HITLD-1142 and HITLD-1144 stay in HITLD-67. rc.2 waits for fewer items."
answered_at: 2026-11-30T03:28:20.637Z
answered_via: chat
answered_by: owner
---

## Question

HITLD-874 froze the rc.2 constraint set: new friction goes to the next release by default and changing a constraint is a decision. Fifteen proposed items sit under HITLD-67 (Consumer live) and so gate rc.2: HITLD-1117 to 1120, 1134 to 1136 and 1155 to 1162. Move them to milestones of the next releases, and keep HITLD-1142 and HITLD-1144 (merge-path correctness) in rc.2?

2026-11-30. The eight triage items (HITLD-1155 to 1162) were filed on 2026-11-29 under HITLD-67 c1 by the chief of staff, against the freeze. The other seven were filed during the 871/872 and 1115 rounds under the unassigned clause. All fifteen are proposed, not planned; the owner has not committed them.

Reversibility: two-way.

## Options and recommendation

- A. Move the fifteen out of rc.2: Each item's constraint moves from HITLD-67 to a milestone the release after rc.2 needs (HITLD-404, HITLD-191 or HITLD-405). HITLD-1142 and HITLD-1144 stay in HITLD-67. rc.2 waits for fewer items.
- B. Keep all in rc.2: No change; all fifteen keep gating rc.2.

Recommended: Move the fifteen out of rc.2. The freeze says new friction waits for the next release, none of the fifteen is a defect in what rc.2 ships, and keeping them makes rc.2 wait on work nobody committed to.

## Answer

Recorded in the front matter once answered.
