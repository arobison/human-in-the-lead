---
id: HITLD-1114
title: A cloud probe shows whether a committed .claude/settings.json is read in a session, and whether a hook can allow the store attach
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c1]
claimed_by: D-01M8JW8CTB7G9AT7
---

## Done when

- A probe in a cloud session with one repository shows whether the harness reads the committed `.claude/settings.json` `permissions.allow` rules for that session, and whether it reads them in a session that attaches a second repository.
- A second probe shows whether a PreToolUse hook that allows `add_repo` for one named repository takes effect, or whether a hook can only deny.
- The result is written as a short note on HITLD-804 and HITLD-805, each fact tagged as observed or inferred.
- The probe leaves no change on main. `hitld work check` passes.

## Why

Owner decisions HITLD-1102 and HITLD-1103 (2026-11-29) pick committed settings rules and a store-attach hook "if the probe passes". Nothing yet shows either works in a cloud session, and the permission design depends on it.

## Notes

Probe B1 of the HITLD-805 design. Blocks the committed-rules build, the hook item and any claim in design text. The owner's own yes is needed only for any step that changes a guard.

Checked: searched work/items for probe, hook-allow, settings.json and preauthorized; HITLD-464 mentions hooks for secrets and HITLD-792 enables the plugin in cloud, neither probes permission rules.
