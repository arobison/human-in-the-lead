---
id: HITLD-1339
title: Removing a worktree has a documented escape when the save is refused by a stale index lock or a hook that always fails
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
needs: [HITLD-1325]
---

## Done when

- When the save before a worktree's removal is refused (a stale index lock, a hook that always fails, an operation left in progress), a documented command or flag lets the owner discard or move aside the worktree on purpose (for example `hitld env release --discard-uncommitted`), records it in the ledger, keeps a recoverable copy (a saved ref or archive) and needs the owner's approval like other one-way actions.
- The refusal message names that command.
- A test covers a stale index lock and an always-failing hook.
- `npm run check` and `hitld work check` pass.

## Why

Found in the independent read of PR 830 (HITLD-1325): the save step now refuses instead of committing a deletion, which leaves a worktree that nothing can remove: no option skips the save or forces the removal, so someone fixes it by hand. Teardown reports the same failure on every run until then. The refusal is right; the missing way out is the gap.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Owner-held: it is a one-way action, a rights question. Related: HITLD-1161 (archive a branch tip before deleting it). The same read found that a detached worktree with commits but no uncommitted changes loses those commits on removal, in the old code too; HITLD-1161's archive-before-delete line is the place for it.

Checked: searched work/items for stale index lock, discard uncommitted and worktree removal escape; HITLD-1161 archives tips but has no escape for a refused save.
