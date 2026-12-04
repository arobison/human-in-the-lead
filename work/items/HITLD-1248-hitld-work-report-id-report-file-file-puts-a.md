---
id: HITLD-1248
title: `hitld work report <ID> --report-file <file>` puts a report on an item that is already done, so a follow-up round no longer needs an empty commit to carry it
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The command writes an empty commit on the executor's branch whose message is the report in the fixed shape, with the Work-Item, Dispatch and Agent-Role trailers, and refuses when the item is not done or the branch is not the dispatch's.
- `dispatch reconcile` reads that commit as the round's report, and a test shows a follow-up round with no other change reports through it.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

`hitld work close` refuses an item that is already done, so a follow-up round that changes nothing has no way to report except a hand-made empty commit. That is easy to get wrong. It serves the owner, who needs each round's report.

## Notes

From the independent review of the pull request for [HITLD-1149](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1149-dispatch-reconcile-reads-a-round-s-report-when.md): a follow-up round's last commit carries the report, and `work close` on an already-done item refuses, so the report rides an empty commit made by hand. Related: HITLD-746 (the report in the closing commit), HITLD-937. Next release by default (the rc.2 freeze, HITLD-874).

Checked: report-file, empty commit and work close. Found HITLD-746 (the closing commit is the report) and HITLD-937 (the guide on driving a run by hand); none adds a report-only command No duplicate.
