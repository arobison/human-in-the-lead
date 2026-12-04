---
id: HITLD-1297
title: The prose-placement sweep clears a placement a later decision retracts, and reads more phrasings
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- A later decision that retracts a placement ("P does not ship in rc.3") clears the earlier decision's placement in the prose-placement sweep (core/lib/tracker/files/placement.mjs), so the sweep does not advise adding the edge the owner took away; a test covers a placement followed by its retraction.
- The sweep reads the phrasings the independent read found missed ("rc.3 takes P", "is in rc.2", a clause where only one of two items is negated, the spellings RC.3 and rc3) or the item records why each stays unread; a test covers each one it reads.
- A title that carries a version number only (for example "Bump Node to 22.0.0") is not read as a placement in a release no item makes; a test covers it.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The independent read of PR 796 (HITLD-1264, the prose-placement sweep) found these as nits: the sweep keeps the earlier placement when a later decision only retracts it (placement.mjs lines 147 to 176), so it can advise the opposite of what the owner decided; it misses some phrasings; and a title fallback can read a version number as a release. The sweep is advisory, so none blocks HITLD-1264.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Related: HITLD-1264.

Checked: prose-placement, placement.mjs, retract. Found HITLD-1264 (builds the sweep kind); no item covers its nits. No duplicate.
