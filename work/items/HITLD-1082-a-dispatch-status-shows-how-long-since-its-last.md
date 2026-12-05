---
id: HITLD-1082
title: A dispatch status shows how long since its last event and whether its guard has stopped, and reconcile acts on both
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
---

## Done when
- `hitld dispatch status` (or the existing status command) shows, per running dispatch, the time since its last ledger event or executor message and whether its executor guard has stopped.
- An orchestrator's idle time is shown too, so a lease that is about to lapse is visible before it does.
- A test covers a dispatch with no event for longer than a setting: it is listed as stalled, not as running.

## Why

The HITLD-871 executor sat budget-stopped and idle about 22 hours while its dispatch stayed "running" about 85 hours, and the chief of staff called it silent without checking. Orch-18's lease lapsed after about 11 idle hours.

## Notes

HITLD-1076 covers detecting a guard-stopped dispatch and freeing its slot; HITLD-1039 covers classifying failures. This item is only the read-out of age and state. Fits the sensor of HITLD-596 if that lands.

## Amended 2026-11-29 (HITLD-1076 design)

The status read-out shows the three reconcile states `wrapped`, `guard-stopped` and `quiet` from HITLD-1076, and how long since the last event. Decisions HITLD-1122 and HITLD-1124.

Checked: searched work/items for the same change before amending; no duplicate.
