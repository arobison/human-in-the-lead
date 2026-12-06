---
id: HITLD-1351
title: A revert of a tracker-only merge cancels the merged-tip record the merge wrote
kind: work
state: dropped
reason: "Filed in error by the chief of staff on 2026-12-06 and dropped the same day: the second independent review of pull request 842 and the executor found a tracker-only merge that closes no item writes no merged event, so there is no tip to cancel, and one that closes items carries each item, so a revert cancels it."
created: 2026-12-06
project: HITLD-15
needs: [HITLD-1327]
---

## Done when

- A revert of a `merge --tracker-only` merge cancels the merged-tip record that merge wrote: the merge records something a revert can match (the item or the pull request), so the branch reads "not merged" again after the revert.
- A test merges a tracker-only branch, reverts it, and shows the branch is no longer read as merged by worktree removal, branch deletion and `work claims`.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The independent review of pull request 842 (HITLD-1327) found that the merged-tip record is cancelled by a later `reverted` event matched by item, and a tracker-only merge records `item: null`, so its revert cannot cancel it. Those branches change only tracker files, so the stakes are low, and the review left it as a nit.

## Notes

Checked: HITLD-1327, 283, 980, 1160; none covers revert of a tracker-only merge. Touches the merge path and the ledger: owner-held before merge. Needs HITLD-1327 merged first.

## Dropped on 2026-12-06

The second independent review of pull request 842 and the executor both found the nit was wrong: a tracker-only merge that closes no item writes no merged event, so it records no tip and there is nothing to cancel; a tracker-only merge that closes items carries each item, so a `reverted` event cancels its tip. No work is needed.
