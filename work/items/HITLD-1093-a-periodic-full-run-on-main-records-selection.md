---
id: HITLD-1093
title: A periodic full run on main records selection misses and proposes map entries
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-189 c?]
---

## Done when

- Once a slow tier or a narrowed gate exists, a periodic full run on main (`tests.main_full_every`, default 24 hours with merges) runs and records every failure that no branch's selection picked as a selection miss.
- Each miss produces a proposal for a map entry, never a policy edit; after `n` misses in an area, executors run `all` for that area until the map is fixed.
- A `hitld cadence due` row names the run; a test seeds a miss and checks the proposal.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Narrowing what runs needs a net: the batch suite is one, but on the pull-request path no batch exists until HITLD-814, and misses must feed back into the map or selection stays wrong.

## Notes

Owner-held. Design and findings: the Opus read of 2026-11-29 on testing defaults (the diagnosis of where one change reaches four full runs, and the thirteen default rules). Settings live in a new `tests` policy section (the owner's choice, 2026-11-29), beside `merge.*` and `flake.*`. rc.4, with the pull-request batch (HITLD-814). Policy and cadence: owner-held. Related: HITLD-1088, 1087, 21.

Checked: HITLD-814 (batching), HITLD-21 (flakes, not selection misses).
