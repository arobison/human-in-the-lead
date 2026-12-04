---
id: HITLD-1126
title: A tracker-only merge that sets another branch's item done records a merge for that item only when its branch is the one merged
kind: work
state: done
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c?]
release_note: "`hitld merge --tracker-only` no longer records another branch's item merged: an item it sets done whose dispatch is in flight, reported and not yet merged, or queued to merge from its own branch gets no `merged` event, and the result names it under a new `not_recorded` field with that item's own branches."
claimed_by: D-01M8T8KNAXPWJQB2
---

## Done when

- When `hitld merge --tracker-only` merges a publish branch whose diff closes an item that belongs to a different branch (a dispatch's claim branch), it does not write a `merged` event for that item: either it refuses the branch or it records nothing for the other branch's work. A test covers a publish branch that sets another branch's claimed item done.
- `hitld work check` and `npm run check` pass.

## Why

Reviewer nit 4 on PR 661 (HITLD-871): `recordPullMerges` is shared by the queue and `--tracker-only` and writes a `merged` event for each work item the merge sets done. A publish branch that edits another branch's item to done would make the ledger say that item merged when its own branch did not.

## Notes

Owner-held: merge path. Raised by the owner's choice on 2026-11-29 to file the known gaps before merging PR 661. Sequencing: HITLD-1077 (locked queue-state helper) lands first or with it, since both touch the shared ledger write.

Checked: searched work/items for another branch, tracker-only and recordPullMerges; HITLD-1077 is the neighbour (queue-state locking) and does not cover this ledger write.
