---
id: HITLD-1180
title: "Evidence against an unlocked merge also comes from blame: a later fix that touches lines the merge wrote"
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
needs: [HITLD-552]
constraint_of: [HITLD-566 c2]
---

## Done when

- The trust engine counts a later change to lines an unlocked merge wrote, found by blame within a window, as evidence against that merge, as a metric first.
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

HITLD-476 and 553 count reverts, failing checks on main, fix items that cite the merge and the owner's report. A fix an executor does not cite is missed. Decision HITLD-1165, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

Proposed: the report says to start it as a metric; it re-locks only after the owner sees it work.

Checked: searched work/items for blame and evidence against; HITLD-553 and 479 list the evidence kinds and none uses blame.
