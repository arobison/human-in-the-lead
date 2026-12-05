---
id: HITLD-1304
title: "The merge queue reports a branch merged only when its commits are on main: a rebase that stops without a conflict is no longer skipped silently"
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
---

## Done when

- When the queue's rebase stops with no unmerged files, the branch is held or sent back with the reason (for example no commit identity), never reported merged with nothing on main, and a test shows it.
- A merged report is given only for a branch whose commits are in the history main moved to, and a test shows a skipped commit does not count.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The HITLD-1127 executor and its independent read found that the queue's rebase `--skip` step (core/lib/merge/queue.mjs, in the rebase helper) drops a commit and the branch is still reported merged. On its own it is silent commit loss and a misleading report; combined with another untracked-file effect it can drop a branch's commit while a stray file still lands.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Owner-held at merge (merge path). Related: HITLD-1127.

Checked: searched work/items for rebase skip and skip step; found none. HITLD-777 and HITLD-1284 are about when the queue updates a branch and which check states send it back, not this.
