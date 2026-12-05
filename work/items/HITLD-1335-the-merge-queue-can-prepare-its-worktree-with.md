---
id: HITLD-1335
title: The merge queue can prepare its worktree with its own setup, so a project can give merges a lighter install than executors get
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
source_issue: 746
---

## Done when

- An optional `merge.worktree_setup` is used by the queue and falls back to `env.worktree_setup` when unset, so current behavior stays the same.
- `hitld check policy` validates it.
- A test covers the set and the fallback case.
- `npm run check` and `hitld work check` pass.

## Why

GitHub issue 746: the queue prepares its fresh worktree with the executors' setup, so a project cannot make merges lighter without changing setup for both. On main the queue reads `env.worktree_setup` only (core/lib/merge/queue.mjs, pull-request.mjs).

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Owner-held: merge path and policy schema. Related: HITLD-1033 (resources per merge and setup step), HITLD-1054.

Need:
- Asked: idea: Let the merge queue use its own worktree setup instead of the executor worktree setup (GitHub issue 746)
- Need: Merges can install less than executors do.
- Who else: one data point
- Options: a separate `merge.worktree_setup` with a fallback; do nothing; per-step setup selection
- Recommended: a separate setting with a fallback (the literal request) because it meets the need with the least that was asked

Checked: merge setup, worktree_setup, separate setup, lighter install; HITLD-1033 and 1054 cover resources and ordering, not a separate command.
