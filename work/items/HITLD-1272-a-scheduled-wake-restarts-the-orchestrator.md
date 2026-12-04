---
id: HITLD-1272
title: A scheduled wake restarts the orchestrator after a hand-over that is waiting on an answer
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- When a hand-over leaves the lease released and the successor waits on an `asked` event, a scheduled wake starts or resumes the orchestrator without a typed message, and a test shows the orchestrator resumes when the answer arrives.
- The wake is bounded (a retry limit and an end time) and each start is a ledger event.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

After an hand-over that asked the owner a question the system sat idle for 5.3 hours. It serves the owner, who would otherwise have to restart the run by hand.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. From the velocity report of 2026-11; one cause, separate from the standing batch. Next release by default (the rc.2 freeze, HITLD-874).

Checked: scheduled wake, hand-over and restart. Found HITLD-794, HITLD-795 (hand-over policy) and HITLD-1151; none starts the orchestrator by schedule when it waits on an answer. No duplicate.
