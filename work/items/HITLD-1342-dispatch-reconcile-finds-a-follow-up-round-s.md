---
id: HITLD-1342
title: Dispatch reconcile finds a follow-up round's report wherever the item line sits in the commit body
kind: work
state: proposed
created: 2026-12-06
project: HITLD-15
constraint_of: [HITLD-404 c1]
---

## Done when

- `dispatch reconcile` finds a follow-up round's report wherever the `item:` line sits in the commit body (the pattern in core/lib/dispatch/reconcile.mjs, `REPORT_ITEM`, matches a line start anywhere, not only the first line), or the closing and follow-up commands refuse a report that does not lead with it.
- A test: a round-2 commit whose body starts with a prose paragraph and whose subject is not `close:` is found by its Dispatch trailer.
- `npm run check` and `hitld work check` pass.

## Why

Found in the independent read of PR 830 (HITLD-1325, round 2): `REPORT_ITEM = /^item:[ \t]*(\S+)/` has no multiline flag, so the report is found only if the body starts with `item:`. A follow-up round has no `work close` (the item is already done, so close is refused), so its report goes in the commit body, and the orchestrator had to record the dispatch by hand. The same came up in HITLD-263's round 2.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it in HITLD-404 c1 with the other report-parser items. Owner-held: dispatch lifecycle. Related: HITLD-1076 (a follow-up round's budget), HITLD-1318 (the brief).

Checked: searched work/items for reconcile, REPORT_ITEM and follow-up report; HITLD-780 built reconcile for a closing commit and does not cover a follow-up round without a close.
