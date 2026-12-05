---
id: HITLD-1323
title: The owner is told when the merge state file's lock stays held across several passes
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
needs: [HITLD-1142]
constraint_of: [HITLD-404 c3]
---

## Done when

- When `state_deferred` repeats across consecutive merge passes (the merge state file's lock stays held), the pass output says the lock appears stuck and names the holder, and the orchestrator hand-over or digest tells the owner.
- A test covers three consecutive deferred passes.
- `hitld work check` and `npm run check` pass.

## Why

Independent read of PR 816 round 2: with HITLD-1142 a held lock makes every merging pass defer and say "run hitld merge again" with no escalation, so the owner is never told the lock is stuck. A lock left by a dead process is reclaimed, so this concerns a live holder.

## Notes

Owner-held: merge path (output text only). Proposed, next release.

Checked: searched work/items for lock timeout and stuck; HITLD-386 is the stuck in_progress check, not the merge state lock.
