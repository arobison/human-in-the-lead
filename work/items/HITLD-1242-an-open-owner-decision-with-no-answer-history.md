---
id: HITLD-1242
title: An open owner decision with no answer history takes a stated fallback time on the wall-time path, not zero
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- `wallTimesOf` gives an open owner decision a stated fallback time when the ledger holds no answered owner decision with an ask time (today it takes 0, so the owner's wait adds nothing to the path), and the fallback is a policy value the project can set; a test shows a path through an owner decision is longer than the same path without it when there is no history.
- The report says what the fallback is based on (the item's tokens at the pooled rate, or a stated number of minutes) and why.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Without any answered decision on record the wall-time path treats the owner as instantaneous, so a path that ends in an owner decision looks shorter than it will be and the queue can pick the wrong one. It serves the owner, whose wait is the longest step on most paths.

## Notes

From the independent review of the pull request for [HITLD-1045](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1045-the-ledger-records-how-long-each-dispatch-took.md): in `wallTimesOf` an owner decision takes `Math.max(0, Number(ownerLatencyMs) || 0)`, which is 0 when `ownerAnswerLatency` returns null. A non-blocking finding. Next release by default (the rc.2 freeze, HITLD-874).

Checked: wall time, latency and ownerAnswerLatency. Found HITLD-1045 (the item that built the path), HITLD-995 (queue ranking) and HITLD-509 (burn rate); none sets a fallback for an owner decision without history No duplicate.
