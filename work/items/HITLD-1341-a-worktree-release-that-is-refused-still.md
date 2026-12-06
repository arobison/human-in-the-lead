---
id: HITLD-1341
title: A worktree release that is refused still releases its dispatch's port and serial-resource locks
kind: work
state: proposed
created: 2026-12-06
project: HITLD-15
needs: [HITLD-1325]
---

## Done when

- When releasing a worktree is refused or fails (a stale index lock, an operation in progress, a commit hook that always fails, an unborn HEAD), `releaseHolder` (core/lib/env/manager.mjs) still releases the dispatch's port and serial-resource locks, then rethrows or reports the refusal; the lease and worktree stay for a retry.
- A test: a worktree that refuses leaves no port or lock held for that dispatch.
- A refused prune that persists is surfaced (not only in the env events log), and the failed-worktree count past `failed_worktrees_kept` is reported.
- `npm run check` and `hitld work check` pass.

## Why

Found in the independent read of PR 830 (HITLD-1325, round 2). `releaseHolder` calls `releaseWorktree` first; when that throws, `releasePort` and the forced lock release never run, so a worktree stuck on a refusal keeps its port and locks until the owner force-releases them, which can block other dispatches that need those locks. Before HITLD-1325 only a held index lock threw; the refusal set is now larger, so it is reachable more often. A refused prune is retried on every later failed release and logged only in the env events log.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Owner-held: merge path and worktree lifecycle. Related: HITLD-1339 (an escape when the save is refused).

Checked: searched work/items for releaseHolder, port and lock release and prune_refused; HITLD-1325 handles the refusal and the prune but not the holder's own release.
