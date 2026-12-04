---
id: HITLD-1119
title: The tracker read API returns each item's packages and a released_in per package
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-191 c?]
---

## Done when

- The read API adds `packages` (the release packages whose paths match the files an item touches) and `released_in` per package, as additive fields with no api_version bump.
- With one package the values are trivial and a test shows it. `hitld work check` and `npm run check` pass.

## Why

HITLD-901 row 7: the design text says both fields exist; only `packagesOfItem` in the propose path does.

## Notes

rc.3. Owner-held: public read API (additive). Design text says "decided, not built" until then.

Checked: searched work/items for released_in and packages; HITLD-45 and 1030 mention released_in, neither adds per-package values to the read API.

Moved on 2026-11-30 from HITLD-67 to HITLD-191 c? by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
