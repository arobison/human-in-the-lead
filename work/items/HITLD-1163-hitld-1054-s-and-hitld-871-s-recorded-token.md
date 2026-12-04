---
id: HITLD-1163
title: HITLD-1054's and HITLD-871's recorded token figures are corrected from their session records
kind: work
state: done
created: 2026-11-30
project: HITLD-15
needs: [HITLD-1125]
constraint_of: [HITLD-67 c1]
---

## Done when

- HITLD-1054's recorded total reads 210,997 (its parts sum to that, not the typed 330,997), by `hitld ledger correct-tokens` with the parts form.
- HITLD-871's figures for each round are taken from its session records (input, output and cache write; cache reads excluded) and corrected the same way.
- `hitld work check` passes.

## Why

These two lines were Done-when lines 1 and 2 of HITLD-1125. The chief of staff splits them out (owner's choice, 2026-11-30) because the corrections need the parts form that HITLD-1125 lands, and the merge queue takes only `done` reports, so an item that holds data corrections after its code cannot ride one pull request. All 19 recorded executor figures were typed by hand and at least HITLD-1054 was recorded wrong (HITLD-1076 design pass, decisions HITLD-1121 to HITLD-1124).

## Notes

Routine data work, done by the chief of staff with `hitld ledger correct-tokens` once HITLD-1125 is on main; no code. Related: HITLD-1125, HITLD-1076, HITLD-846, HITLD-1162 (a source label for part-based corrections).

Checked: searched work/items for correct-tokens, 1054 and 871 figures; the corrections were only lines in HITLD-1125, nothing else owns them.

The three token corrections ran through orch-21 and are recorded as ledger events E-01M8NA7V7DA1K81H, E-01M8NA7ZFVXYYEM3 and E-01M8NA7ZRMN1T3AV.
