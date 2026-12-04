---
id: HITLD-1116
title: The skills stop asking the owner to type allow for commands on the pre-approved list
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1115]
constraint_of: [HITLD-67 c1]
claimed_by: D-01M91MF3F5H6JDS3
---

## Done when

- The chief-of-staff and orchestrate skills no longer tell the owner to type `allow` for a merge or store command on the pre-approved list. They say what to do when a command is refused anyway (stop, report, never work around).
- A bare `allow` with nothing pending is stated as not a standing grant.
- The skills tell the orchestrator and the chief of staff to type the pre-approved commands bare (`hitld merge`, `hitld store pull|push|status`) with no `HITLD_*` assignment before them, because an allow rule does not match past an assignment of a variable that is not known-safe.
- The skill change reaches main with the owner's own yes. `npm run check` and `hitld work check` pass.

## Why

Typing `allow` for routine commands is the friction that the committed rules remove. Owner decision HITLD-1106.

## Notes

Owner-held: skill text. Lands with the committed-rules item above.

Checked: searched work/items for typed allow and permission prompts in skills; none exists. Searched again for the env-prefix wording (HITLD_*, bare command, permissions.allow, known-safe) after the HITLD-1115 executor's report; no item names it, so it is folded in here.
