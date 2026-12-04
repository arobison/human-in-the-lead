---
id: HITLD-1275
title: The ledger records review-started, review-verdict and ready-for-owner events, and a report's duration is filled in
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The ledger has `review-started` and `review-verdict` events (pass or send-back, with the finding classes) and a `ready-for-owner` event, and a test shows each is appended by its command.
- A reported event's `duration_ms` is filled from the dispatch span (HITLD-1045 gives the span), and no longer null.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

`duration_ms` is null on all 220 reports of the window, and there is no review event and no ready event, so velocity cannot be measured. It serves the owner, who cannot tell where the time goes. Changes the ledger schema, so probably the owner's call.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. From the velocity report of 2026-11. Owner-held (ledger schema). Neighbours: HITLD-1045 (spans and owner latency), HITLD-543. Next release by default (the rc.2 freeze, HITLD-874).

Checked: review-started, review-verdict, ready-for-owner and duration_ms. Found HITLD-1045 and HITLD-543; neither adds review or ready events. No duplicate.
