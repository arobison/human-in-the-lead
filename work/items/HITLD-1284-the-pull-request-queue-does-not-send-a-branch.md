---
id: HITLD-1284
title: The pull-request queue does not send a branch back for a cancelled, stale or action-required check
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- `checkState` (core/lib/merge/github.mjs) treats `cancelled`, `stale` and `action_required` as pending or as their own state, not as failure, so a branch is not sent back and its approval is not deleted for them, and a test shows each.
- `readPullState` (core/lib/merge/pull-request.mjs) says so, rather than returning empty approvals, when the state file does not parse, and a test shows it.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Both listed values count as `failure` today, which sends the branch back and removes the owner's approval for a check that was cancelled or is only waiting; and an unparsable state file silently empties the approvals. It serves the owner, whose approvals must not vanish without a trace.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), out of the independent review recorded in the scratchpad file named in each Notes. Finding B13 and a second finding from the same review; read on main on 2026-12-04 (github.mjs line 47, pull-request.mjs lines 187 to 195). Owner-held (merge path). The two causes can be split if the builder prefers. Next release by default (the rc.2 freeze, HITLD-874).

Checked: cancelled, stale, action_required and readPullState. Found HITLD-916 (exit status decides a merge result) and HITLD-1160; none changes how a cancelled or stale check is read. No duplicate.
