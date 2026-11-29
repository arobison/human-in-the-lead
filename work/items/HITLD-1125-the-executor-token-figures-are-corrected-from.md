---
id: HITLD-1125
title: The executor token figures are corrected from their session records, and ledger correct-tokens refuses a total that disagrees with its parts
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c1]
claimed_by: D-01M8MK58P0D2YD86
---

## Done when

- HITLD-1054's recorded total reads 210,997 (its parts sum to that, not the typed 330,997), by `hitld ledger correct-tokens`.
- HITLD-871's figures for each round are taken from its session records and corrected the same way.
- `hitld ledger correct-tokens` takes the parts and computes the total, and refuses a total that disagrees with them; a test covers it.
- `hitld work check` and `npm run check` pass.

## Why

All 19 recorded executor figures were typed by hand, and at least HITLD-1054 was recorded wrong. Found by the HITLD-1076 design pass (decisions HITLD-1121 to HITLD-1124, 2026-11-29).

## Notes

Not owner-held except the `correct-tokens` change if it touches the ledger schema; the data corrections are routine. Related: HITLD-1076, HITLD-846.

Checked: searched work/items for correct-tokens and the 1054 figure; HITLD-1076 mentions the figures but does not own the correction.
