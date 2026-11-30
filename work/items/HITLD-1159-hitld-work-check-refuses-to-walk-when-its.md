---
id: HITLD-1159
title: `hitld work check` refuses to walk when its resolved root is `/`, the home directory or a directory with no tracker settings, and a run has a bound
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-191 c?]
source_issue: 733
---

## Done when

- `hitld work check` (and the other tracker commands that walk the tree) refuse with a clear message when the repository root they resolve is `/`, the user's home directory, or a directory without the project's tracker settings. No walk starts.
- The walk stays inside the tracker's `work` folder, and a run has a limit (files or time) past which it stops with an error that names the limit.
- A test starts each command from a throwaway directory with no tracker settings and from a path that resolves to `/`, and sees the refusal. A second test shows the bound stops a walk over a very large tree.
- `npm run check` and `hitld work check` pass.

## Why

Issue #733: a `work check` process ran for about half a day after a gate or executor started it in a git worktree whose resolved root came out as `/`; an earlier run in a test's temporary repository also spun. Neither printed an error. Seen on macOS with a release candidate.

## Notes

Cause not confirmed [Guessing]: a worktree or temporary repository whose root lookup returned `/`. The first step is a reproduction (HITLD-30 pattern). Related: HITLD-600 (read commands read only what they need, with a cost budget) covers a bound for reads in general; this item is the refusal for a wrong root and the bound for the check.

Checked: searched work/items for filesystem root, walk, home directory and runaway; HITLD-600 (proposed) is the nearest, it does not refuse a root of `/`.

Moved on 2026-11-30 from HITLD-67 to HITLD-191 c? by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
