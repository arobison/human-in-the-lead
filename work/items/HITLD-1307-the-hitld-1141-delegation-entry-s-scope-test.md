---
id: HITLD-1307
title: The HITLD-1141 delegation entry's scope test fails on any widening, and the digest line names the narrow subareas
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
---

## Done when

- The scope test in core/test/merge-delegation.test.mjs asserts the entry's decision, areas, subareas and `until` exactly (a deepEqual against the stated list), so widening, narrowing or removing the entry fails it.
- The digest's delegations line names the subareas, not only the areas, so the owner reads the grant as narrow as it is.
- `npm run check` and `hitld work check` pass.

## Why

The independent read of PR 802 (HITLD-1141) found the scope test passes when subareas gain another folder, areas gain docs, or `until` moves, because it computes dates from `entry.until` and does not pin the list; and the digest line shows only areas such as core, evals and tracker, which reads wider than the eight exact subareas. Policy is owner-held, so this is a second line of defence.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Owner-held at merge if it touches the policy file; the test and digest part alone are not. Related: HITLD-1141, HITLD-1140, HITLD-1294.

Checked: searched work/items for deepEqual and scope test; found HITLD-1141 and HITLD-1294 (how delegation ends), neither pins the entry.
