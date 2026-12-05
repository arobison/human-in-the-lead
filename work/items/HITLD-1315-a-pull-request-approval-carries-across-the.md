---
id: HITLD-1315
title: A pull request approval carries across the queue's own rebuild commit even when the rebuild wrote files outside the generated globs
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
constraint_of: [HITLD-404 c2]
---

## Done when

- On the pull-request path the queue's rebuild commit stages only generated files (as the local path's `stageGenerated` does) or an approval no longer carries across an update commit that touches a file outside the generated globs.
- A test: an approved pull request whose setup or build writes an answered decision during the rebuild is held for the owner, not squash-merged.
- `hitld work check` and `npm run check` pass.

## Why

Found in the independent read of PR 799 (HITLD-1127), by reading the code, not run end to end. `core/lib/merge/pull-request.mjs` stages everything with `stageAll` after setup and the generators, both of which can run branch code. `approvalHolds` keeps an owner or delegated approval across any commit in the queue's own updates, including that rebuild commit, so a decision written during setup lands under an approval given for a head that did not contain it. An unapproved pull request is fine: the next pass judges it again.

## Notes

Owner-held: merge path. Touches the same file as HITLD-1142 (the executor was told not to touch queue.mjs and owner.mjs only), so land it after that one.

Checked: searched work/items for stageAll, approvalHolds and rebuild; no item covers the pull-request path's rebuild staging.
