---
id: HITLD-1249
title: Comments and doc strings in `judgeDispatch` and `withCommit` match what reconcile now does when a fix commit follows the close
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The comments, doc strings and error text in core/lib/dispatch/reconcile.mjs (`judgeDispatch`, `withCommit`) and in core/lib/cli/commands/reconcile.mjs describe the behaviour after the change: the report is read from the latest commit of the round that carries one, not only the closing commit, and a follow-up round's commits carry its own dispatch id.
- A grep for the old wording finds nothing, and `npm run check` passes.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Some comments still describe a report that is always on the closing commit. A reader of the code is told the old rule. It serves the next person to change reconcile.

## Notes

From the independent review of the pull request for [HITLD-1149](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1149-dispatch-reconcile-reads-a-round-s-report-when.md): stale wording only, no behaviour. A non-blocking finding. Next release by default (the rc.2 freeze, HITLD-874).

Checked: judgeDispatch and withCommit. Found HITLD-1149; no item fixes the wording No duplicate.
