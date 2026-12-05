---
id: HITLD-1204
title: The answer-lookup tests pin a later stray correction at another time and compare the event itself, not only its text
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
---

## Done when

- A test in core/test/merge-tracker-only.test.mjs has a ledger where only a later stray `logged` event, at a different time, names the standing answer in `corrects`; all three answer checks wait on it, and the test fails if `standingAnswerFor` stops counting a correcting event of any kind.
- The differential test compares the lookup's returned event itself (identity, with `via` and `precedent`), not only its `text`, against main's lookups as the test rewrites them.
- `npm run check` and `hitld work check` pass.

## Why

The one lookup that every merge answer check now shares must stay as strict as its comment says. Today a change that drops the later-correction clause for non-`answered` events still passes the tests, and a lookup that returned a different event with equal text would pass unnoticed. It serves the owner, whose merge gate rests on that lookup.

## Notes

From the independent re-review of PR 773 (HITLD-1128: The tracker-only answer check ignores answered events that a correction supersedes, and its tests cover a non-owner answerer) at e0f3d0c: nits N1 and N2. Both are test-only and not fail-open against main. Next release by default (rc.2 is frozen, HITLD-874). Merge path test file, so the merge needs the owner's yes if it touches core/lib/merge/.

Checked: searched work/items for standingAnswerFor, "latest non-correction", answered-with-correction and found only HITLD-1128 (done), HITLD-1008 and HITLD-1065, which concern other behaviour. No duplicate.
