---
id: HITLD-1156
title: Find out why `work check` reports no problem for the milestone loops the board shows, and the design picks one rule for an item that is a constraint of two milestones
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-191 c?]
source_issue: 388
---

## Done when

- A test builds two milestones that each hold the other's needed item as a constraint (one item shared by both) and shows what `work check` says. If it reports no cycle, the check reports it, naming the milestones and the items that tie them. If it already reports it, the finding is written in the item and the issue answer says so.
- The design text (03-data-model, 3.0 principle 4 and 3.2 "Milestone") and "Validation" agree: either an item is a constraint of one milestone only (and `work check` refuses a second, naming both), or a shared item has one owning milestone and ordering follows the owner. The owner chooses the rule (a decision item, with a recommendation).
- `npm run check` and `hitld work check` pass.

## Why

Issue #388: a consumer's board marked two milestone loops while `work check` reported none. The design says one item may serve several milestones, and also that milestone cycles are an error. The two collide whenever each milestone holds another item that needs the shared one.

## Notes

Owner-held: design rule and the data model. The cycle check exists (`findCycles` in core/lib/tracker/files/graph.mjs, called from check.mjs and views.mjs), so the first step is to find out why the report differs; do not assume the check is missing. HITLD-343, 767 and 784 changed how milestone links live on the item and are the nearest history.

Checked: searched work/items for milestone cycle, one milestone, findCycles and shared item; HITLD-343, 767, 784 and 90 cover membership and merge behavior, none decides one-milestone-per-item or the cycle report.

Moved on 2026-11-30 from HITLD-67 to HITLD-191 c? by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
