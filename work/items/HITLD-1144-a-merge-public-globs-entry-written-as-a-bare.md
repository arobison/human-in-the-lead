---
id: HITLD-1144
title: A merge.public_globs entry written as a bare folder covers everything under it, as a merge.owner_paths entry now does
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-404 c?]
---

## Done when

- A `merge.public_globs` entry such as `src/api/` or `src/api` matches every file under that folder, in the public-surface check (`publicSurface` in core/lib/merge/owner.mjs) and in the delegation check, the way `ownerPathGlobs` reads a `merge.owner_paths` entry after HITLD-1053.
- A `!` entry takes back everything under the folder it names, whichever form the entry it cancels uses.
- A test shows a bare-folder entry matches a nested file and a `!` entry cancels it; the design text (14-integration) says the two lists read entries the same way.
- `npm run check` and `hitld work check` pass.

## Why

HITLD-1053 made `owner_paths` read a bare folder as everything under it. `public_globs` still reads such an entry as matching nothing, so a project that writes it the same way gets no public-surface check and a delegated approval can clear a change to files the owner meant to keep public. The independent read of PR 719 found it.

## Notes

Owner-held: merge path and policy. Not blocking HITLD-872, which names the gap in the item Notes.

Checked: searched work/items for public_globs; HITLD-654, 656 and 136 mention it in passing and none changes how an entry is read.
