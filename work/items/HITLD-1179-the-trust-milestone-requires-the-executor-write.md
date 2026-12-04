---
id: HITLD-1179
title: The trust milestone requires the executor write-path and tool guard and executor store isolation before any kind unlocks
kind: work
state: planned
created: 2026-11-30
project: HITLD-15
needs: [HITLD-1146, HITLD-1147, HITLD-955]
constraint_of: [HITLD-566 c4]
---

## Done when

- Milestone HITLD-566 has a clause c4: the executor tool and file-tool guards (HITLD-1146, 1147) and the executor sandbox (HITLD-955) are in force before any kind of change unlocks for merging.
- The merge-unlock proposal (HITLD-519) shows that the guard test from HITLD-1073 passes at the time of the proposal.
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

Executors can reach merge, approval and the trust record by routes other than the shell, and the forge is the outer wall (HITLD-944, 952). An unlock widens what an unreviewed merge can do, so the walls come first. Decision HITLD-1165, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

Owner-held: it changes a milestone clause and the unlock proposal's content. Adding the clause to the milestone file is part of this item.

Checked: searched work/items for write-path, guard, non-shell and unlock; HITLD-1073 (test, done), 1146, 1147 and 955 build the guards but none makes them a precondition of an unlock.
