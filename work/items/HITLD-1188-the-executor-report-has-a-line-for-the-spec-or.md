---
id: HITLD-1188
title: The executor report has a line for 'the spec or the test looks wrong', and a raised question never counts against an executor's record
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
constraint_of: [HITLD-404 c1]
---

## Done when

- The contract and the report parser accept a line saying the spec or the test looks wrong.
- A question or such a line is never counted against an executor's record (HITLD-548).
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

Contract rule 5 already sends a call back as a question; the explicit line makes reporting a bad spec cheaper than making it pass. Evidence is one 9-problem workshop paper. Decision HITLD-1172, from the owner's walk-through of `Fable design implications.md` on 2026-11-30 (the owner chose to file it against the recommendation).

## Notes

Owner-held: the contract change is the owner's own yes.

Checked: searched work/items for looks wrong and spec wrong; none.
