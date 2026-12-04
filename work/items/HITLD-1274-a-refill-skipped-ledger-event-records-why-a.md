---
id: HITLD-1274
title: A `refill-skipped` ledger event records why a free executor slot was not filled
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- When the orchestrator leaves an executor slot unfilled while the cap allows one, it appends a `refill-skipped` ledger event with the reason (no ready item, the owner's queue is full, an overlap hold, the budget, or the orchestrator was not polling), and a test shows each reason.
- `hitld ledger summary` counts skipped refills by reason.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The cap is 8 executors, the mean was 1.74 while any executor ran, and about 13% of capacity was used in the hours the system ran; nothing records why the other slots were empty, so the cause cannot be found. It serves the owner, who pays for the idle capacity in lead time.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. From the velocity report of 2026-11. Changing the cap is policy and owner-held; this item only records. Neighbours: HITLD-559, HITLD-509, HITLD-1046. Next release by default (the rc.2 freeze, HITLD-874).

Checked: refill-skipped, free slot and idle slot. Found HITLD-153, HITLD-559, HITLD-509 and HITLD-1046; none records why a slot was left empty. No duplicate.
