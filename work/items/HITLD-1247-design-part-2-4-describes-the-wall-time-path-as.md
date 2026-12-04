---
id: HITLD-1247
title: "Design part 2.4 describes the wall-time path as it is built: the tier rate, the owner's answer latency, the fallbacks and the stall rule"
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- Design part 2.4 (docs/design/0001-human-in-the-lead) states how the queue's wall-time path is computed: the per-tier rate and its pooled fallback, the owner's median answer latency and its fallback, how a stall on a usage limit is left out, and how a decision's wait so far counts, with each rule matching the code after the items that change them.
- The paragraph names the policy values that tune it.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The code of the wall-time path has gone ahead of the design text, which describes a path by tokens only. A reader would not know what the queue does. It serves the owner, who decides the rules by reading the design.

## Notes

From the independent review of the pull request for [HITLD-1045](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1045-the-ledger-records-how-long-each-dispatch-took.md). Owner-held (design rule): the owner reads and signs the wording. Do it after the wall-time items that change the rules (fallback, stall, wait so far, loop and urgency) are decided. Next release by default (the rc.2 freeze, HITLD-874).

Checked: design 2.4 and wall time. Found HITLD-1045; no item updates the design text No duplicate.
