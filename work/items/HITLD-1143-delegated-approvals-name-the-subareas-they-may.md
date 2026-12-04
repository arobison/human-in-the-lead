---
id: HITLD-1143
title: Delegated approvals name the subareas they may clear, and a changed path that is under none of them is refused, so the never-delegated list stops growing by hand
kind: work
state: done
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

Built on PR 719's branch (HITLD-872) as the fifth round and merged with it as a979a5c; the owner approved at 00bf5c34 after an independent read of the allowlist. The first entry (HITLD-1141) is still to be filed in the project policy with narrow subareas.

Checked: searched work/items for allowlist and delegat; HITLD-871 allowlists tracker paths for its own merges, HITLD-872 builds the denylist, none bounds delegation by named subareas.

## Built under HITLD-872 (2026-11-29, decision HITLD-1145)

A policy entry names its subareas next to its areas. Each is a folder, a file or a glob and covers what it matches and everything under it. A built plugin's copy counts only when a glob takes it in. For example:

```json
{
  "decision": "HITLD-1140",
  "areas": ["core", "evals", "tracker"],
  "subareas": ["**/core/lib/digest", "**/core/lib/report", "core/test/*.test.mjs", "evals/README.md", "work/items"],
  "until": "2026-12-06"
}
```

A changed file under none of the subareas is refused with the out-of-scope refusal (`waits-for-owner`). A rename counts under its old and its new name, because the queue lists changes with `git diff --no-renames`. `.gitattributes` and `evals/scenarios/**` are covered only by a subarea that names them, so `evals/**` or `**` leaves them out. The fixed never-delegated list still wins over any subarea. An entry written before this, with areas and no subareas, still loads but clears no file, and the refusal says the entry names no subareas.

Migration for the first entry (HITLD-1141): the areas `core`, `evals` and the tracker stay as areas, and the entry adds subareas as narrow as the example: the core folders the owner chooses by name (each with `**/` so the plugin copy counts), ordinary test files, the evals README, and `work/items`. Everything else in those areas, including any new top-level folder or script, waits for the owner until they name it.

The delegated approval now reads the owner's recorded sign-off from the queue state it changes, under the short lock, so an owner approval made after the first read cannot leave it carrying a stale sign-off (`signoff-mismatch`).
