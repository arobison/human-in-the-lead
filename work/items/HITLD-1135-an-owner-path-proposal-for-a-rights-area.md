---
id: HITLD-1135
title: An owner-path proposal for a rights area appends a path no wider than the area, not a bare folder name
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-404 c2]
---

## Done when

- When `rights.areas` entries are turned into `merge.owner_paths` proposals (`ownerPathsIn`), an area given as a folder name yields a path glob exactly as wide as the area, and a `!` entry is never appended wider than the area it carves out.
- A test covers a folder-name area and a negated entry. `npm run check` and `hitld work check` pass.

## Why

Found in the HITLD-1053 review (2026-11-29): with the new `!` meaning, a folder name in an area can produce a negation wider than the area and open paths the owner meant to keep guarded.

## Notes

Owner-held: rights and merge path. Related: HITLD-311 (areas), HITLD-1053.

Checked: searched work/items for rights.areas and ownerPathsIn; HITLD-311 defined the areas and does not cover this proposal path.

Moved on 2026-11-30 from HITLD-67 to HITLD-404 c2 by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
