---
id: HITLD-1143
title: Delegated approvals name the subareas they may clear, and a changed path that is under none of them is refused, so the never-delegated list stops growing by hand
kind: work
state: planned
created: 2026-11-29
project: HITLD-15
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

Owner-held: merge path and policy. Decision HITLD-1145 (the owner's own call, against the recommendation to ship the denylist first): PR 719 (HITLD-872) does not merge until this lands, as a further round on PR 719's own branch by the same executor, then a fresh independent read and the owner's yes at the new head. The first entry (HITLD-1141) names narrow subareas.

From the fourth independent read of PR 719 (non-blocking there, in scope here): `signoffFor` reads `owner_signoff` before the lock, so a delegated approval can carry a previous sign-off or wrongly refuse a new one as `signoff-mismatch`; re-check it inside the `updatePullState` callback. Also `.gitattributes` and `evals/scenarios/**` can change gate results; the allowlist leaves both out of any delegable subarea unless the entry names them.

Checked: searched work/items for allowlist and delegat; HITLD-871 allowlists tracker paths for its own merges, HITLD-872 builds the denylist, none bounds delegation by named subareas.
