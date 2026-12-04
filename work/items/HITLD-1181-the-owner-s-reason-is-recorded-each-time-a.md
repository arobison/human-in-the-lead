---
id: HITLD-1181
title: The owner's reason is recorded each time a green branch is rejected or changed, as a reason class on the merge record
kind: work
state: planned
created: 2026-11-30
project: HITLD-15
constraint_of: [HITLD-566 c2]
---

## Done when

- Each time the owner rejects or sends back a branch whose checks were green, the merge presentation or the ledger records a reason class (for example wrong behavior, wrong scope, missed requirement, taste, risk), by `hitld` command.
- A view or query reports the count per class and the gate-to-acceptance gap, and a test covers the record.
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

The gate has never been measured against the owner's judgment. In owner mode the owner already sees every green branch, so the signal is free. Decision HITLD-1166, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

Owner-held if it adds a field to a public schema. Can start now.

Checked: searched work/items for rejection reason, reason class and green branch; HITLD-1074 names the idea but files no build.
