---
id: HITLD-1327
title: A branch whose work reached main by squash or replay is recognized as merged by worktree removal, branch deletion and the claims check
kind: work
state: in-progress
created: 2026-12-05
project: HITLD-15
constraint_of: [HITLD-67 c2]
claimed_by: D-01M94N5SAAJDSEPG
source_issue: 828
release_note: "A ledger `merged` event now records `tip`, the branch head the merge took in (and the local queue's now names its `branch`). Worktree removal, branch deletion and `hitld work claims` count a branch as merged when its head is that tip, or behind it, under a main commit main holds, so a squashed or replayed branch is removed and deleted without a hand check."
---

## Done when

- The merge records the main commit that carries each branch tip, and worktree removal, branch deletion and `work claims` read that record as merged.
- A test covers a squash-merged branch and a replayed branch.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

GitHub issue 828: after a squash replay merged a branch, the unmerged check still did not count it as merged, so the merged worktree was kept and the orchestrator checked it by hand. On main every merged test is `merge-base --is-ancestor` (core/lib/env/worktree.mjs, core/lib/env/teardown.mjs); teardown also accepts a ledger `merged` event for the branch, so a squash by HITLd's own pull-request path lets the worktree go, but the branch is kept, and a replay done outside HITLd records nothing. The failure is on the safe side (a worktree is kept), but it makes removal a hand step, against HITLD-67 c2.

## Notes

Related: HITLD-283 (an already merged branch is not recognized, issue 154), HITLD-980 (claims that main has superseded, issue 585), HITLD-1160 (replayed trains, issue 735); this item records the commit so those can rely on it. Owner-held: merge path.

Need:
- Asked: friction: A branch merged by squash replay is not recognized as merged (GitHub issue 828)
- Need: HITLd knows a branch is merged however it reached main.
- Who else: 3 data points: issues 154, 585 and 735 are the same gap seen from other sides
- Options: record the main commit against the branch tip at merge time; do nothing and check by hand; one merged-ness rule used everywhere
- Recommended: record the main commit against the branch tip at merge time (the literal request, which is also the general form) because it meets the need with the least that was asked

Checked: squash, squash replay, replay, cherry, patch-id, superseded, already merged; HITLD-283, 980 and 1160 cover parts but not a recorded replay commit.
