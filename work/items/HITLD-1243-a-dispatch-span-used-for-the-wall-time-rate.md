---
id: HITLD-1243
title: A dispatch span used for the wall-time rate leaves out the time the dispatch waited on a usage limit
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The span from `dispatched` to `reported` that feeds a tier's milliseconds-per-token rate excludes the time a dispatch was stopped by a usage limit (the quota gate's stop and the rate-limit stalls the ledger records), and a test shows a dispatch with a long stall gives the same rate as one without.
- When the ledger cannot say how long the stall was, the dispatch is left out of the rate, and a test shows it.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

A stall on a usage limit is waiting, not work, but it sits inside the span, so it makes a tier look slower than it is and every path through that tier look longer. It serves the owner, who reads the queue's order.

## Notes

From the independent review of the pull request for [HITLD-1045](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1045-the-ledger-records-how-long-each-dispatch-took.md): the rate is the median of span over tokens for reported dispatches (`tierRates`), and a span that crossed a quota stop counts the stop. A non-blocking finding. Next release by default (the rc.2 freeze, HITLD-874).

Checked: wall time, usage limit, tierRates and quota stop. Found HITLD-1045, HITLD-164 and HITLD-170 (the quota gate, done); none leaves stalls out of a dispatch span No duplicate.
