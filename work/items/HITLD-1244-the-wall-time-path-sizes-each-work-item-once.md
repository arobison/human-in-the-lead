---
id: HITLD-1244
title: "The wall-time path sizes each work item once: its tier and its weight come from one sizing pass"
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The caller of `wallTimesOf` gets a work item's sizing tier and its token weight from one sizing pass over the items (today `tierOf` and `weightsOf` each size them), and a test shows one pass gives the same two figures as the two did.
- A test counts the sizing calls for a backlog and shows it is one per item.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Sizing an item twice costs time on a large backlog and lets the two figures disagree if the history changes between the passes. It serves the owner by keeping the queue's order and its timing from one source.

## Notes

From the independent review of the pull request for [HITLD-1045](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1045-the-ledger-records-how-long-each-dispatch-took.md): the queue builds `tierOf` (queue.mjs) and `weightsOf` (queue.mjs, also used by loop.mjs and the rights urgency) separately for the same items. A non-blocking finding. Next release by default (the rc.2 freeze, HITLD-874).

Checked: tierOf, weightsOf and sizing. Found HITLD-1045 and HITLD-995; none merges the two passes No duplicate.
