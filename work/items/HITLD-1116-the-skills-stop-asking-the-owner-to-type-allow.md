---
id: HITLD-1116
title: The skills stop asking the owner to type allow for commands on the pre-approved list
kind: work
state: planned
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1115]
constraint_of: [HITLD-67 c1]
---

## Done when

- The chief-of-staff and orchestrate skills no longer tell the owner to type `allow` for a merge or store command on the pre-approved list. They say what to do when a command is refused anyway (stop, report, never work around).
- A bare `allow` with nothing pending is stated as not a standing grant.
- The skill change reaches main with the owner's own yes. `npm run check` and `hitld work check` pass.

## Why

Typing `allow` for routine commands is the friction that the committed rules remove. Owner decision HITLD-1106.

## Notes

Owner-held: skill text. Lands with the committed-rules item above.

Checked: searched work/items for typed allow and permission prompts in skills; none exists.
