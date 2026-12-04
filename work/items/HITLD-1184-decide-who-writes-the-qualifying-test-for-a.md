---
id: HITLD-1184
title: Decide who writes the qualifying test for a self-merge, and which test files never unlock
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
needs: [HITLD-553]
constraint_of: [HITLD-566 c2]
---

## Done when

- A decision, with the owner: the test that qualifies a change under HITLD-518 comes from a role that did not see the implementation, or the change also clears a mutation score on its changed lines.
- The same decision settles that adding tests may become eligible but changing or deleting a test or fixture, the quarantine file, CI configuration and eval baselines are never-unlock kinds (HITLD-474).
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

Until the acceptance author exists the executor writes the qualifying test, so it scores its own work. HITLD-475 made tests and fixtures one eligible kind. Decision HITLD-1167, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

Proposed: put to the owner before HITLD-553 is built. Owner-held.

Checked: searched work/items for qualifying test, mutation and never-unlock; HITLD-518, 475 and 474 decide the gate and kinds, none the author or the test files.
