---
id: HITLD-1136
title: The full-suite warning and the describe skill name the test command from the project's policy, not the literal npm run check
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-191 c?]
---

## Done when

- The tracker warning that flags a work item asking for the full suite, and the `describe` skill's wording, take the full-suite command from `merge.full_suite` (or say "the full suite") instead of the literal `npm run check`.
- A project whose full suite is another command gets the warning for that command. `npm run check` and `hitld work check` pass.

## Why

Found in the HITLD-1086 review (2026-11-29): the cadence rule is hardcoded to this repository's command, so another project adopting HITLD gets a warning that names a command it does not have.

## Notes

Related: HITLD-1092 (adopt proposes the three test tiers), HITLD-315, HITLD-1087. Do it with 1092 or after it.

Checked: searched work/items for full_suite and npm run check; HITLD-1092 sets the tiers per project but does not touch the warning text.

Moved on 2026-11-30 from HITLD-67 to HITLD-191 c? by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
