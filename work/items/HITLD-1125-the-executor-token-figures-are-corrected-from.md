---
id: HITLD-1125
title: The executor token figures are corrected from their session records, and ledger correct-tokens refuses a total that disagrees with its parts
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c1]
claimed_by: D-01M8MK58P0D2YD86
release_note: "`hitld ledger correct-tokens` takes the parts from the session record (`--input-tokens`, `--output-tokens`, `--cache-write-tokens`, with `--cache-read-tokens` kept apart), computes the total from them, records them beside it, and refuses a `--tokens` that disagrees with them."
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

D-01M8MK58P0D2YD86 (2026-11-29) built the third line and left the item in progress: the two data lines are writes to the private ledger by the session holding the lease, which the executor guard refuses (every ledger command, reads included), and HITLD-871's session records are not in an executor's reach. Once this merges, the lease holder runs `correct-tokens` on HITLD-1054's and HITLD-871's reported events with `--input-tokens`, `--output-tokens` and `--cache-write-tokens` from each session record (`--tokens` alone only where no record exists), then closes the item.
