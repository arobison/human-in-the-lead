---
id: HITLD-1161
title: A replay or merge-check branch's claim is not listed as an orphan, `unclaim` releases a claim on any branch without deleting it, and a cleanup archives an unmerged branch's tip before removing it
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-404 c3]
source_issue: 737
---

## Done when

- Claims on the replay and merge-check branches that HITLD or its orchestrator creates are skipped by `work claims`, or listed as replays and not as orphans.
- `unclaim` releases a claim that exists on any branch, and deletes nothing.
- Before HITLD or its orchestrator deletes a branch, it archives the tip under a dedicated ref namespace and records the tip in the ledger, so the deletion can be undone.
- Deleting an unmerged branch or removing its worktree needs the owner's approval like other one-way actions, and the cleanup command refuses without it. A test covers the refusal.
- `npm run check` and `hitld work check` pass.

## Why

Issue #737: replay branches carry the item's claim commit, so they show as orphaned claims. Asked to release them, the orchestrator found `unclaim` commits only to main, so it deleted the replay branches and worktrees of several items that had not merged. The owner's standing approval covered cleanup only after a merge.

## Notes

Owner-held: rights (a one-way action taken without approval) and the guard. The owner should see this one: an agent deleted unmerged work without the approval the rights say it needs, on a consumer project. The work branches were kept, so nothing was lost [Likely; the issue says "can probably be rebuilt"]. The replay-claim evidence also belongs with HITLD-980 (`work claims` ignores a claim main has superseded).

Checked: searched work/items for replay, orphan, unclaim, delete branch and archive ref; HITLD-980, 248 and 252 cover claims and published refs, and HITLD-1146 and 791 the guard. None archives a branch before deletion or asks approval for deleting an unmerged one.

Moved on 2026-11-30 from HITLD-67 to HITLD-404 c3 by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).

## Seen again in the HITLD-1325 read (2026-12-05)

A detached worktree that holds commits but no uncommitted changes loses those commits when it is removed: the save step finds nothing to save and `git worktree remove --force` deletes the worktree, leaving the commits reachable only through the reflog. Old behaviour, not changed by HITLD-1325. The archive-before-delete line should cover the detached HEAD's commits as well as branch tips.

A sub-case seen in the HITLD-1325 round-2 read: when every saved-branch name (hitld-saved/<holder> and its -2 to -9 variants) is taken, the save throws and says the worktree stays at the saved commit, but the next removal sees a clean detached tree, drops it and leaves a dangling commit. Very unlikely (holder IDs are unique), and the same fix as the detached commits above: archive the detached HEAD's commits before removal.
