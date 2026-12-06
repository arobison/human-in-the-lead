---
id: HITLD-1353
title: A merged event the owner path wrote before HITLD-1327 carries a branch and no tip, so teardown could remove a redispatched worktree once after an upgrade
kind: work
state: proposed
created: 2026-12-06
project: HITLD-15
---

## Done when

- A merged event written by the owner path carries `branch` only together with `tip`, so teardown's name-only match (kept for events with no tip) can never fire for an event the owner path wrote.
- A test approves a batch presented before the upgrade (a presentation with no stored tip) and shows the merged event it writes carries no branch, or a tip, and that a reverted and redispatched item on the same branch name keeps its worktree.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The second independent review of pull request 842 (HITLD-1327) found that the owner path always writes `branch` but writes `tip` only when the presentation has one. A batch presented before HITLD-1327 landed and approved after it writes a merged event with a branch and no tip; if that item is later reverted and dispatched again on the same deterministic branch name, the next teardown removes the new dispatch's worktree as merged once that dispatch has reported. Commits survive (the branch itself is judged by its tip); ignored files outside the evidence paths and an unmerged worktree are lost. It is a one-time window around the upgrade, so the review called it a nit.

## Notes

Checked: HITLD-1327, 1347, 1349; none covers it. Touches the merge path: owner-held before merge.
