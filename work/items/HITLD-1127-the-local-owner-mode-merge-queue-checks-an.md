---
id: HITLD-1127
title: The local owner-mode merge queue checks an added or answered decision the way --tracker-only does
kind: work
state: planned
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-404 c2]
---

## Done when

- A local (non-pull-request) owner-mode queue merge of a branch that adds a decision, or answers one already on main, applies the same regenerated-file answer check as `hitld merge --tracker-only` (the answer text comes from the ledger, the file must equal what the rights flow's writers make), or refuses the branch.
- A test covers a local owner-mode branch with a decision that differs from its recorded answer.
- `hitld work check` and `npm run check` pass.

## Why

HITLD-871 (PR 661) closes the answer check on the tracker-only path and the pull-request path. The local owner-mode queue is a third path that reads the branch itself and still trusts the file.

## Notes

Owner-held: merge path. The owner chose on 2026-11-29 to file this before PR 661 merges. Also fold in the stale duplicate-id and conflict check for local branches if it shares the code.

The owner decided in HITLD-1302 (after three review rounds of PR 799, each finding a new way past the check) that the local path takes the simpler rule: in owner mode, a branch that adds or changes any decision, or touches the tracker beyond its own item, always waits for the owner, judged on the rebased commit the queue will fast-forward; the answer check stays on the pull-request path and --tracker-only. This meets the "or refuses the branch" half of the first Done-when line. PR 799 is reworked to that rule, with its eight tests as the starting spec.

The independent read of PR 799 at head 39c5a65a (round 5) sent it back on a different mechanism. The owner decided in HITLD-1313 to take the owner check out of the queue worktree (HITLD-1314) instead of a sixth patch. PR 799 stays unmerged; HITLD-1315 and HITLD-1316 hold the other findings. The owner moved 1127 from rc.2 to rc.3 (HITLD-404 c2) so rc.2 ships without it.

Checked: searched work/items for owner-mode queue, answer check and tracker-only; HITLD-871 and HITLD-1077 do not cover the local owner-mode path.
