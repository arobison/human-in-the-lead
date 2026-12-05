---
id: HITLD-1240
title: A VS Code worktree executor works on the dispatch's claim branch, or the guard and claim identify it another way, because VS Code names the worktree branch itself
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
constraint_of: [HITLD-1221 c2]
---

## Done when

- A recorded run shows what branch name and folder a VS Code worktree session gets (observed: folder `<repo>.worktrees/<slug>`, branch `agents/<slug>`, slug from the first words of the prompt) and whether a launcher or a setting can choose them.
- Either the executor's worktree is made on the dispatch's claim branch (the launcher creates the worktree and starts the session in it), or the guard and claim identify the executor by another record (the dispatch ID in the environment or the HITLD-868 record), and a test shows the guard still denies a push of any other branch.
- The item says what happens to the branch and its commits when a session is marked Done (the docs say the changes are committed to the session branch and the worktree folder is removed), and the closing commit rule holds through it.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The executor guard identifies an executor by its claim branch (HITLD-781), but VS Code names a worktree session's branch `agents/<slug>` itself. An executor on that branch would be matched to no claim, or to the wrong one. It serves the owner, whose branch and push rules assume a known branch per dispatch.

## Notes

From the spike HITLD-1227. Observed on the owner's laptop: `repo.worktrees/create-btxt-with-hello` on branch `agents/create-btxt-with-hello`; Mark as Done removed the worktree folder (git worktree list showed only main afterwards). Whether the branch name can be chosen is not yet known. Related: HITLD-781, HITLD-868, HITLD-904 (push only the recorded branch), HITLD-1078, HITLD-1206 (the launcher), HITLD-1233.

Checked: searched work/items for claim branch, worktree and branch. Found HITLD-781 (guard identifies an executor by its claim branch), HITLD-868 and HITLD-904 (identity record; push only the recorded branch), HITLD-1078 (follow-up session on a claim branch); none covers a harness that names the branch itself. No duplicate.
