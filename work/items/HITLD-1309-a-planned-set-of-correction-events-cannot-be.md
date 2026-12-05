---
id: HITLD-1309
title: A planned set of correction events cannot be appended twice, and the library reads the window start from the decision's answer time
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
---

## Done when

- Recording a planned set of correction events a second time is refused or skipped, so the second copy is never classed as a delegated approval, and a test shows the digest count stays the same.
- The reclassify library takes the window start from the delegation decision's answer time when a decision is named, not from a typed date, and a test shows it.
- `npm run check` and `hitld work check` pass.

## Why

The independent read of PR 798 (HITLD-1113) found that planned events recorded twice are treated as delegated, not as a repeat of the correction, and that the item's stated first window opened at midnight, before HITLD-855 was answered. The one-off append used the right window and was run once, so nothing is wrong now.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Owner-held at merge (trust record, merge path). Related: HITLD-1113, HITLD-1298.

Checked: searched work/items for appended twice, idempotent correction and window start; found HITLD-1113 and HITLD-1298, which add and approve the one-off append, not a guard against repeating it.
