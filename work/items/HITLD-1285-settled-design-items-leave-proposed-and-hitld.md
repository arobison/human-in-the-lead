---
id: HITLD-1285
title: Settled design items leave `proposed`, and HITLD-254 stops waiting on an item that needs it
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- HITLD-254 (settled by HITLD-803) and HITLD-681 (its build items are done) leave `proposed`, and the circle is broken: HITLD-804 and HITLD-805 need HITLD-254, and HITLD-254 closes when HITLD-805 is approved.
- `hitld work check` or the sweep names a design item that stays `proposed` after its settling decision is done, with a test.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

HITLD-254 is still proposed although HITLD-803 settled it, and it sits in a loop with 804 and 805, so rc.2's permission-path items wait on a state, not on work. It serves the owner, who wants rc.2 out the door.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), out of the independent review recorded in the scratchpad file named in each Notes. Finding P9 of the rc.2 plan review. HITLD-254, 804 and 805 are rc.2 constraints (HITLD-67). A small tracker fix the chief of staff can make once the owner confirms. Next release by default (the rc.2 freeze, HITLD-874).

Checked: proposed after settled, HITLD-254 and circular needs. Found HITLD-254, 681, 803, 804 and 805; none fixes the state or the loop. No duplicate.
