---
id: HITLD-1118
title: hitld release migrate warns when no --surface is given and a surface script exists
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-191 c?]
---

## Done when

- Without `--surface`, `hitld release migrate` prints a warning, and the plan's `next` line names the surface step, when `package.json` has a surface script and `release/surface.txt` is missing.
- A test covers the warning. `npm run check` and `hitld work check` pass.

## Why

HITLD-901 row 10: `migrate` adds the package surface only with `--surface`, and the file must already be committed, so a missing step shows up late as a failed propose or make.

## Notes

Optional, size S. Owner-held: release path. Procedure for HITLD-854 is amended meanwhile.

Checked: searched work/items for migrate and surface; HITLD-854 names the migration, none warns.

Moved on 2026-11-30 from HITLD-67 to HITLD-191 c? by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
