---
id: HITLD-1325
title: Saving a worktree's uncommitted changes before removal never commits the deletion of most of the tree, and never runs in a worktree in the middle of a reset, rebase or merge
kind: work
state: in-progress
created: 2026-12-05
project: HITLD-15
constraint_of: [HITLD-67 c2]
claimed_by: D-01M93J7DKK8NGSYX
source_issue: 827
---

## Done when

- `saveUncommitted` (core/lib/env/worktree.mjs) refuses, removes nothing and says why when git has an operation in progress (merge, rebase, cherry-pick, reset or an index lock) or when the staged diff deletes more than a set share of the tracked files.
- The save commit runs the project's commit hooks (or the classification check) instead of skipping them with `--no-verify`.
- A test covers a half-reset worktree and a mid-rebase worktree; neither gets a commit.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

GitHub issue 827, from a run on v0.1.0-rc.1: the save step ran in a replay worktree that was halfway through a reset, ran `git add -A` and committed the deletion of nearly every file as a commit on the item's branch; cleaning up the branch then needed the owner's approval. On main `saveUncommitted` still checks nothing before `git add -A` and `git commit --no-verify`. It runs from teardown after a merge, from `env cleanup` and from pruning. Worktree removal is part of Consumer live (HITLD-67 c2), so the self-hosted run uses this path.

## Notes

Owner-held at merge only if it touches policy or the merge path; the change is in core/lib/env. Planned for rc.2 on the owner's instruction in the chief of staff session (decision recorded with this item's filing). Related: HITLD-1161 (archive a branch tip before deleting it).

Need:
- Asked: bug: The save-before-removal step committed a mass deletion from a half-reset worktree (GitHub issue 827)
- Need: Worktree removal must never rewrite or destroy a branch's work.
- Who else: one data point; the same function is behind issue 826
- Options: refuse on an operation in progress or a mass deletion; do nothing and lose the save; save to a separate saved branch instead of the item's branch
- Recommended: refuse on an operation in progress or a mass deletion (the literal request) because it meets the need with the least that was asked

Checked: save uncommitted, saveUncommitted, before removal, mass delete, half reset, mid rebase, junk commit; HITLD-1161 archives a tip before deletion but does not guard the save step.
