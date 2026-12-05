---
id: HITLD-1182
title: Seeded-fault canaries are put through the real merge gate on a schedule, and the catch rate is shown with an unlock proposal
kind: work
state: planned
created: 2026-11-30
project: HITLD-15
needs: [HITLD-552]
constraint_of: [HITLD-566 c2]
---

## Done when

- A set of known-bad changes (a fault with passing tests, a weakened assertion, a change outside `touches`) built from sealed material runs through the real merge gate on a schedule, kept out of the trust count.
- The gate's catch rate over time is recorded and shown in the unlock proposal (HITLD-519).
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

Fifteen clean merges bound the failure rate only below about 18 percent, and 'clean' means nobody noticed. A canary measures the gate's recall for tokens, not owner attention. Decision HITLD-1166, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

No blind audit of unlocked merges: the owner chose canaries and reasons only (HITLD-1166). Canaries executors can recognize measure nothing, so build them from sealed material (design 18.3).

Checked: searched work/items for canary and seeded fault; no item builds them.
