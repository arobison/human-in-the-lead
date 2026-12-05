---
id: HITLD-1127
title: The local owner-mode merge queue checks an added or answered decision the way --tracker-only does
kind: work
state: done
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c?]
claimed_by: D-01M91N128W9EXHZG
release_note: In owner merge mode without pull requests, the queue holds for the owner any branch whose rebased commit adds, changes or removes a decision, changes the tracker beyond its own item's claim and close, or changes a file under the owner's paths, and sends back one that promotes an item out of proposed.
---

## Done when

- A local (non-pull-request) owner-mode queue merge of a branch that adds a decision, or answers one already on main, refuses the branch: under decision HITLD-1302 the queue holds it for the owner (a hold counts as refusing the branch), judged on the exact commit main would move to, so no decision reaches main without the owner.
- A test covers a local owner-mode branch with a decision that differs from its recorded answer.
- `hitld work check` and `npm run check` pass.

## Why

HITLD-871 (PR 661) closes the answer check on the tracker-only path and the pull-request path. The local owner-mode queue is a third path that reads the branch itself and still trusts the file.

## Notes

Owner-held: merge path. The owner chose on 2026-11-29 to file this before PR 661 merges. Also fold in the stale duplicate-id and conflict check for local branches if it shares the code.

The owner decided in HITLD-1302 (after three review rounds of PR 799, each finding a new way past the check) that the local path takes the simpler rule: in owner mode, a branch that adds or changes any decision, or touches the tracker beyond its own item, always waits for the owner, judged on the rebased commit the queue will fast-forward; the answer check stays on the pull-request path and --tracker-only. This meets the "or refuses the branch" half of the first Done-when line. PR 799 is reworked to that rule, with its eight tests as the starting spec.

Checked: searched work/items for owner-mode queue, answer check and tracker-only; HITLD-871 and HITLD-1077 do not cover the local owner-mode path.
