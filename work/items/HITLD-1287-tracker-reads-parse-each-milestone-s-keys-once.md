---
id: HITLD-1287
title: Tracker reads parse each milestone's keys once per graph build
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
source_issue: 694
---

## Done when

- `buildGraph` (graph.mjs) parses each milestone's clause keys once per build, for example in a WeakMap, and a test shows the count of parses equals the count of milestones on a large fixture.
- `hitld work` read commands on a tracker of more than 1,000 items and hundreds of milestones and branches are measurably faster, and the figure is recorded.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Tracker read commands slow sharply on large trackers (over 1,000 items, hundreds of milestones and branches); the reporter found each milestone's keys are parsed repeatedly and supplied a patch. It serves the owner and every user of a large tracker.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), out of the independent review recorded in the scratchpad file named in each Notes. GitHub issue 694 (friction, one comment from the reporter with a patch), which had no tracker item or reply. Could be folded into HITLD-600 (proposed) instead. Next release by default (the rc.2 freeze, HITLD-874).

Checked: buildGraph, WeakMap and source_issue 694. Found HITLD-600 (read commands read only what they need: a ledger cursor, claims, no store walk); it does not mention parsing milestone keys once per build. No duplicate.
