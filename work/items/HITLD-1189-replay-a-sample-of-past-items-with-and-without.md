---
id: HITLD-1189
title: Replay a sample of past items with and without the knowledge-base pages a brief cites, and report pass rate, tokens and wall time
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
needs: [HITLD-55]
constraint_of: [HITLD-405 c1]
---

## Done when

- A fixed sample of past items is replayed (design 11.5) with and without the cited pages, and the pass rate, tokens and wall time of each are reported.
- The result decides how far the curator's larger jobs grow.
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

One poster found context files did not help and cost 20 to 23 percent more; it tested generic files, not cited pages. Decision HITLD-1173, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

Proposed for rc.4; the replay corpus is only partly built.

Checked: searched work/items for knowledge base and replay; HITLD-55 builds `kb`, none measures it.
