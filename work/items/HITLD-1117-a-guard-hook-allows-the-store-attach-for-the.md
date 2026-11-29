---
id: HITLD-1117
title: A guard hook allows the store attach for the owner-configured store address only
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1114]
constraint_of: [HITLD-67 c?]
---

## Done when

- A PreToolUse hook allows `add_repo` only for the store address the owner configured, and denies any other repository.
- It is built only if the cloud probe shows a hook can allow; if it can only deny, this item is dropped with the finding recorded.
- A test shows a different repository is refused. `npm run check` and `hitld work check` pass.

## Why

Owner decision HITLD-1103 (2026-11-29): a hook, if the probe passes. Removes the last prompt in the orchestrator's cycle without a blanket allow.

## Notes

Owner-held: guard hook. rc.3 (decision HITLD-1106); retarget if the probe is positive early. Related: HITLD-674 (store attach).

Checked: searched work/items for store attach, add_repo and hook; HITLD-674 covers the attach behaviour, none covers a hook for it.
