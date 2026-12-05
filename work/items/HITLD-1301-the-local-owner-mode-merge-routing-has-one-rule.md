---
id: HITLD-1301
title: The local owner-mode merge routing has one rule, that a check which cannot be completed sends the branch to the owner, with a test table of every way a check can fail
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- core/lib/merge/owner.mjs states one invariant in one place: when any step of the owner check cannot be completed (git error, oversized output, unreadable tip or merge base, a head that moved after the file list was read, a missing record store, an exception), the branch goes to the owner with a reason, never to the queue.
- A test table exercises every way a step can fail or be bypassed that the reviews of HITLD-1127 found (an orphan branch, a renamed decision, a diff over the output limit, a file list read at an older tip, an unreadable ref, paths with unusual characters) and asserts each waits for the owner.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

HITLD-1127 (PR 799, the local owner-mode queue's answer check) needed three review rounds, and each independent read found a new way for a branch to skip the owner (an orphan branch, a rename, a diff over 1 MiB that read as an empty list, a file list taken from an older tip). Each fix was a patch on a path that fails open by default. One invariant with a table of cases turns every future change into a test failure instead of a review finding. It touches the merge path, so the owner's own yes is needed at merge.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Suggested by orch-23 on 2026-12-04. Related: HITLD-1127, HITLD-871, HITLD-1077.

After HITLD-1302 (the local path holds any branch that changes a decision, with no answer check) several cases in the table disappear by construction; keep the cases that remain and the one stated invariant. Build it after HITLD-1127 lands.

Checked: owner.mjs, fail open, cannot verify. Found HITLD-1127 (the answer check this follows), HITLD-871 (the same check on the other paths); neither states the invariant. No duplicate.
