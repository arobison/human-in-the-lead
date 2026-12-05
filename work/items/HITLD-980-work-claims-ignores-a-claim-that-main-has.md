---
id: HITLD-980
title: `work claims` ignores a claim that main has superseded and lists it as stale, and a partial merge is a supported path
kind: work
state: planned
created: 2026-11-24
project: HITLD-15
constraint_of: [HITLD-403 c?]
source_issue: 585
---

## Done when

- `hitld work claims` omits a claim when the item is done on main or the branch tip is already in main's history, and lists those under a separate `stale` key; a test covers a helper branch cut after the claim and a merged replay branch.
- `hitld merge --partial` merges the work without the claim or the close, leaves the item planned on main and records the partial merge in the ledger; a test covers it.
- `env cleanup --result merged` offers to delete the item's other local branches whose tips main contains; a test covers it.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

A board built on `work claims` shows items as in progress that nobody is working on, because helper, replay and partially merged branches keep their claims. It serves consumers who build boards and the owner who reads them.

## Notes

GitHub issue 585. rc.3. A consumer's board listed four items in progress while two were worked, from helper and replay branches and one partial merge. Related: GitHub issue 342 (run status is slow with many worktrees).

GitHub issue 737 (2026-11-29) adds evidence: replay and merge-check branches made by an orchestrator carry the item's claim commit, so `work claims` lists them as orphans, and `unclaim` commits only to main so it cannot release a claim that exists only on a branch. The replay-claim handling and the unclaim part are filed as HITLD-1161.

## Triage note, GitHub issue 753 (a duplicate of #585)

Merging a branch as partial carries its in-progress state and claim onto main, which main's work check refuses, and the board still counts the branch as waiting to merge. Merging as partial should leave the item planned on main, record which done-whens were met, and keep the claim on the branch.
