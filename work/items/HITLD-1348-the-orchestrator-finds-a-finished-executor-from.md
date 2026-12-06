---
id: HITLD-1348
title: The orchestrator finds a finished executor from its pushed branch and closing commit when the executor's own message to it is refused
kind: work
state: proposed
created: 2026-12-06
project: HITLD-15
constraint_of: [HITLD-404 c1]
---

## Done when

- When a dispatched executor's session has ended and its branch holds a closing commit with a report for the dispatch, `hitld dispatch watch` (or the orchestrator's wake) finds it from the branch and treats it as the report, without the executor's own message to the orchestrator.
- The report is read from the closing commit as the contract says ("the closing commit is your report"); a branch with no closing commit for the dispatch is still stalled, not done.
- A test shows a dispatch whose executor sent nothing, with a pushed closing commit, is reconciled and its report read.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Executors started from a chief of staff session cannot message the orchestrator: the auto-mode permission check refuses the send as unsanctioned communication (seen on HITLD-1326, and noted for 1142, 1325 and 263). The orchestrator then waits for a wake that never comes, and the chief of staff relays the report by hand. The contract already says a message is only a wake and the commit is the record, so the orchestrator should look at the record.

## Notes

Checked: HITLD-1342 (reconcile does not find a multiline report), HITLD-1318 (brief text), HITLD-804, 805 and 254 (permission rules for owner-authorized commands); none covers a refused executor message. Related to 1342; the same reconcile path.
