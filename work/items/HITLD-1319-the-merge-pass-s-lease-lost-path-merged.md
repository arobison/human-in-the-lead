---
id: HITLD-1319
title: The merge pass's lease-lost path (merged_unrecorded) uses the same retry list as a state-file lock timeout
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
needs: [HITLD-1142]
constraint_of: [HITLD-404 c2]
---

## Done when

- When `hitld merge` loses its lease after the pull request merged on GitHub (`merged_unrecorded`), the merge goes on the same per-pull-request retry list (merge/pull-requests-retry/) that HITLD-1142 adds for a state-file lock timeout, and the next pass folds it in and clears it.
- A test covers a lost lease after a landed merge: the pull request reads as merged between passes and the next pass clears the entry.
- `hitld work check` and `npm run check` pass.

## Why

Raised by the HITLD-1142 executor: its retry list fixes the lock-timeout path, and the lease-lost path has the same shape (GitHub merged, state not recorded) but changes what a session that lost the lease may write, so it was kept out of that change.

## Notes

Owner-held: merge path. Needs HITLD-1142 merged first (it adds the retry list).



Checked: searched work/items for merged_unrecorded, lease and retry list; HITLD-1142 covers only the lock timeout.
