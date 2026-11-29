---
id: HITLD-1115
title: The committed .claude/settings.json holds permission rules rendered from rights.preauthorized, covering the merge commands and store pull, push and status
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1114]
constraint_of: [HITLD-67 c1]
claimed_by: D-01M8M4JEHTYAMV5A
---

## Done when

- `hitld` renders `.claude/settings.json` `permissions.allow` from `rights.preauthorized`: the merge commands and `store pull`, `store push` and `store status`. Store attach is not on the list.
- A command runs on the list only when a recorded owner decision of the command's kind exists from another writer, is not a default and has not been reversed. A test shows a default-answered decision does not authorize. Proof of the answer gets stronger when HITLD-36 and HITLD-564 land.
- Taking a command off the list is a policy pull request, not a run-start rewrite.
- The first orchestrator session started after this lands records whether the committed rules still applied after the owner-typed store attach (the second-repository case HITLD-1114 could not observe). If they do not, that is filed as a finding before any claim is made.
- The probe result (HITLD-1114) is cited. `npm run check` and `hitld work check` pass.

## Why

Owner decisions HITLD-1102, 1104 and 1105 (2026-11-29). hitld cannot grant a permission itself, so the committed rules are the way an owner decision reaches the permission check.

## Notes

Owner-held: rights and permission rules. rc.2 builds only the probe and the merge and sync rules (decision HITLD-1106). This is the build part of HITLD-804.

Checked: searched work/items for preauthorized and settings.json; HITLD-804 and 805 describe the design and the original build, and are amended to point here rather than duplicated.
