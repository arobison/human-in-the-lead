---
id: HITLD-1271
title: "The chief of staff proposes a standing batch for the owner's quiet hours: items, a token budget and an end time, so executors and reviews keep running while the owner is away"
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- Before the owner leaves (or at the person file's quiet hours, HITLD-84), the chief of staff proposes a standing batch to the owner as one question: the items, a token budget and an end time, built on the run scope of HITLD-877; on the owner's yes the orchestrator dispatches within it and send-back rounds proceed without the owner.
- Merges stay with the owner, or are delegated under HITLD-872 for low-risk paths, and are presented as one batch when the owner returns; a test shows nothing outside the batch's items, budget or end time starts.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Over 2026-11-24 to 11-30 the whole system had nothing running for 78% of the window and 82% of PR lead time: 17 of 39 PRs crossed a gap, the median lead time was 139 minutes against 57 active, and one gap was 5.3 hours after a hand-over that waited on an answer. It serves the owner, who waits for work that could have run.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. From the velocity report of 2026-11 (PRs 627 to 759; the report is kept with the scratchpad material). The estimated saving is a third to a half of mean lead time, [Guessing]. A scheduled wake after a hand-over is the next item. Next release by default (the rc.2 freeze, HITLD-874).

Checked: quiet hours, standing batch and run scope. Found HITLD-877 (run scope), HITLD-872 (delegated merges), HITLD-84 (the attention budget, quiet hours) and HITLD-291; none proposes a batch for the owner's absence. No duplicate.
