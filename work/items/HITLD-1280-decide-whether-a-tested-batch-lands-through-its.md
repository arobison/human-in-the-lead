---
id: HITLD-1280
title: Decide whether a tested batch lands through its own pull request or through each approved pull request (reopens HITLD-816)
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The owner answers the question (one at a time), and the answer is recorded as a decision that supersedes or confirms HITLD-816; the design and the queue match it.
- If each approved pull request lands by its own squash, the single-squash fallback is dropped and a test shows `merge-approved` names a commit that reaches main.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Approvals are `{number, head}` and `approvalHolds` needs the same number, but a batch pull request lands commits the queue wrote, not the approved heads: the owner's Signed-off-by would sit on a merged tree the owner never saw, the individual pull requests end closed rather than merged, and `merge-approved` would name a commit that never reaches main. It serves the owner, whose approval must be of what lands.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), out of the independent review recorded in the scratchpad file named in each Notes. The review of the batching and trust-engine designs (findings B1 to B3) recommends testing the batch once and landing each pull request by its own squash. Owner-held (merge path). Related: HITLD-815, HITLD-816, HITLD-818. Next release by default (the rc.2 freeze, HITLD-874).

Checked: batch, lands on main, approvalHolds and single squash. Found HITLD-815, 816 (done: the batch pull request and its fallbacks), 817 and 818; none asks whether the approved heads are what lands. No duplicate.
