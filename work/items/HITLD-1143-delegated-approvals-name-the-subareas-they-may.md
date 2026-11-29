---
id: HITLD-1143
title: Delegated approvals name the subareas they may clear, and a changed path that is under none of them is refused, so the never-delegated list stops growing by hand
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
needs: [HITLD-872]
constraint_of: [HITLD-67 c?]
---

## Done when

- The `delegated_approvals` policy entry names delegable subareas (folders or globs), and a pull request is cleared by a delegated approval only when every changed path, renames counted under both names, is under one of them. A path under none of them is refused with the existing out-of-scope refusal.
- The fixed never-delegated list from HITLD-872 stays as a second gate that wins over any subarea, so a mistaken policy entry cannot delegate the guard, the merge path, the schemas, CI config, the installer or credentials.
- A test shows a new file added to a core folder the entry does not name (for instance a new top-level script) is refused without anyone adding it to a list.
- The migration for the first entry (HITLD-1141) is stated: today's areas `core`, `evals` and the tracker become named subareas.
- `npm run check` and `hitld work check` pass.

## Why

Three independent reads of PR 719 each found more paths the never-delegated list lacked: the CI runner, the installer, the plugin launcher, the guard's settings file. A list of what is forbidden cannot be shown complete, and an area as wide as `core` delegates everything the list forgot. Naming what may be delegated makes a forgotten path refused by default.

## Notes

Owner-held: merge path and policy. Not blocking HITLD-872, which ships the denylist with the known gap named. Do the first entry (HITLD-1141) with narrow subareas if this lands first.

Checked: searched work/items for allowlist and delegat; HITLD-871 allowlists tracker paths for its own merges, HITLD-872 builds the denylist, none bounds delegation by named subareas.
