---
id: HITLD-1260
title: The signing fix for the private store ships in rc.3 and gates v0.1.0
kind: decision
state: done
created: 2026-12-04
project: HITLD-15
decider: owner
answer: "A. rc.3, and it gates v0.1.0: Keep rc.2 out as planned; the fix and HITLD-887 land in rc.3; v0.1.0 cannot ship without it (HITLD-365)."
answered_at: 2026-12-04T05:40:46.774Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-333, HITLD-365, HITLD-974]
---

## Question

Which release carries the private store's signing fix?

Decided by the owner in the chief of staff session on 2026-12-04, in the walk-through HITLD-333 asks for. An independent review found that the store's approval record is not itself authenticated; the details are in a private security advisory and are not repeated here. Moves HITLD-333 to rc.3 with HITLD-887.

Reversibility: two-way.

## Options and recommendation

- A. rc.3, and it gates v0.1.0: Keep rc.2 out as planned; the fix and HITLD-887 land in rc.3; v0.1.0 cannot ship without it (HITLD-365).
- B. rc.2: Add it to the frozen release.
- C. No rc, only before v0.1.0: Build it whenever, as long as it lands before v0.1.0.

Recommended: rc.3, and it gates v0.1.0. Keeps rc.2 out as the owner wants and keeps the item's placement from HITLD-974.

## Answer

Recorded in the front matter once answered.
