---
id: HITLD-1281
title: When a tested batch fails, it reruns once and falls back to the serial path, and bisection waits for failure data (HITLD-817)
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The design and the queue say a failed batch reruns once and then falls back to the serial path; a bisect is added only once failure data shows it is needed, and the text separates bisecting on GitHub checks from the local queue's bisect, with a test for the rerun and the fallback.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Bisecting on the forge's checks is not the same as the local queue's bisect, and it costs a check run per step, so it is built without data on how often batches fail. It serves the owner, who pays for the check minutes.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), out of the independent review recorded in the scratchpad file named in each Notes. Finding B4 against decision HITLD-817. Owner-held (merge path). Next release by default (the rc.2 freeze, HITLD-874).

Checked: batch fails, bisect and rerun. Found HITLD-817 (done) and HITLD-818; none limits bisection until failure data exists. No duplicate.
