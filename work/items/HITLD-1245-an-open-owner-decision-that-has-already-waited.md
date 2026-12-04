---
id: HITLD-1245
title: An open owner decision that has already waited counts the wait so far in the wall-time path
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The wall-time path treats an open owner decision by how long it has already waited as well as the typical answer time: its remaining time falls as it waits, with the rule written down (for example the typical latency less the wait so far, not below a small floor), and a test shows a decision asked a week ago weighs less than one asked a minute ago.
- A decision that has waited far beyond the typical latency is shown as overdue to the owner's digest, not as zero time.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

A decision that has waited three days is not as far from an answer as a new one, and the queue should not hold work back for it as if it had just been asked. It serves the owner, who is the one waited on.

## Notes

From the independent review of the pull request for [HITLD-1045](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1045-the-ledger-records-how-long-each-dispatch-took.md): every open owner decision on a path takes the same median latency, however long it has waited. A non-blocking finding. Next release by default (the rc.2 freeze, HITLD-874).

Checked: wait so far, answer latency and weight. Found HITLD-1045 and HITLD-995; none weighs a decision by its wait No duplicate.
