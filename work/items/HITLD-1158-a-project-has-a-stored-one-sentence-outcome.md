---
id: HITLD-1158
title: A project has a stored one-sentence outcome that `hitld work query` returns, and `work check` names a planned project without one
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-191 c?]
source_issue: 420
---

## Done when

- A project record has an `outcome` field, one sentence, with the same rule as a milestone's: the state for users or the question answered, not a list of outputs.
- `hitld work query --json` returns it for a project. `hitld work check` reports a planned project that has none, the way `to_shape` reports what a milestone still owes.
- Changing a project's outcome goes through a decision, as it does for a milestone (the reversibility table in 3.2).
- A test covers the field, the query and the check. `npm run check` and `hitld work check` pass.

## Why

Issue #420: a view that shows each project as a bet has nowhere to read the bet from; the design keeps it in prose in the body's Why section, so views parse prose or borrow a milestone's sentence.

## Notes

Owner-held: item and project schema, the shaping step. The owner does not set values by hand, so the field is drafted at shaping and decided, never filled in on a form.

Checked: searched work/items for outcome and project outcome; HITLD-45 gave milestones their outcome field, and no item adds one to a project.

Moved on 2026-11-30 from HITLD-67 to HITLD-191 c? by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
