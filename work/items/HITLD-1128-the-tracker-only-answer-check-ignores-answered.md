---
id: HITLD-1128
title: The tracker-only answer check ignores answered events that a correction supersedes, and its tests cover a non-owner answerer
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c?]
claimed_by: D-01M8T8KT3JP6KJAR
---

## Done when

- `onlyAnswered` in `core/lib/merge/answers.mjs` skips answered events that a later `corrects` event supersedes, as `recordedAnswer` does; a test shows a file naming a corrected answer's `answered_at` waits.
- The test for an ask record without deciders answers as a non-owner, so it exercises the `rec.deciders.includes` path.
- `hitld work check` and `npm run check` pass.

## Why

Independent review of PR 661 at 0de88832 (2026-11-29): two low findings outside the approved delta. The first takes ledger text, not file text, so it is not a bypass, but it accepts a superseded answer. The second is a test gap; the code covers it.

## Notes

Owner-held: merge path. Not blocking PR 661.

Checked: searched work/items for corrects, onlyAnswered and answered_at; HITLD-436 and 831 concern token corrections and ledger append, not this check.
