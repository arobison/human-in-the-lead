---
id: HITLD-1246
title: The dispatch loop and the owner's decision urgency rank by wall time when the history gives a rate, and by tokens otherwise
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- `decisionUrgency` (core/lib/rights/urgency.mjs), the pending list (core/lib/rights/pending.mjs) and the loop (core/lib/dispatch/loop.mjs) rank a path by its wall time from `wallTimesOf` when the history holds a rate, and by estimated tokens when it does not, and a test shows each path.
- The ready queue and the urgency list agree on which path is longest for the same ledger, and a test shows it.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The ready queue now has a wall-time path, but the dispatch loop and the owner's urgency list still weigh a path by tokens. The order the owner sees and the order the queue runs can then differ. It serves the owner, who reads both.

## Notes

From the independent review of the pull request for [HITLD-1045](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1045-the-ledger-records-how-long-each-dispatch-took.md): `weightsOf` still feeds loop.mjs, pending.mjs and urgency.mjs. A non-blocking finding. Next release by default (the rc.2 freeze, HITLD-874).

Checked: weightsOf, urgency, pending and loop. Found HITLD-995 (ranking by tokens) and HITLD-1045; none moves the loop and urgency to wall time No duplicate.
