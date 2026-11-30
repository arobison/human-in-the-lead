---
id: HITLD-1186
title: Each offline eval scenario has a no-op run that must fail and a reference run that must pass, and the merge presentation lists every changed file
kind: work
state: planned
created: 2026-11-30
project: HITLD-15
constraint_of: [HITLD-70 c2]
---

## Done when

- Every offline eval scenario has a no-op run that fails it and a reference run that passes it, and the suite fails if either does not.
- The injection and adversarial scenarios have a cheating run that fails.
- A test shows the merge presentation lists every changed file, with the suite's added wall time reported.
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

A gate that cannot fail gives no evidence. The report cites a gate that failed because its evidence list was cut to 20 messages. Decision HITLD-1170, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

Owner-held only if a scenario format changes.

Checked: searched work/items and design 17 for no-op, oracle and reference run; none requires one.
