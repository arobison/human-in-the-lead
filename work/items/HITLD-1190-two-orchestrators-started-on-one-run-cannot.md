---
id: HITLD-1190
title: "Two orchestrators started on one run cannot both dispatch the same item: a test shows it"
kind: work
state: planned
created: 2026-11-30
project: HITLD-15
constraint_of: [HITLD-190 c2]
---

## Done when

- A test starts two orchestrator sessions on one run and shows only one dispatches an item and the other is refused with a reason, or a fix makes it so.
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

Leases were removed on purpose (HITLD-484); orch-18 lost its lease while idle in this run (HITLD-1082). Decision HITLD-1175, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

Counts toward rc.3.

Checked: searched work/items for two orchestrators and claim; HITLD-470 and 1082 touch continuity and lease expiry, no test of double dispatch.
