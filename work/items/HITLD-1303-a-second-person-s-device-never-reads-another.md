---
id: HITLD-1303
title: "A second person's device never reads another person's private records or approves devices: a per-person store design note"
kind: work
state: proposed
created: 2026-12-05
project: HITLD-53
---

## Done when

- A design note decides between one private store per person and one shared store, and records the owner's answer in part 22 of the design.
- It closes the limit in design 0003 section 9 that an approved device key can approve another key, for any key that is not the owner's.
- It keeps the Q23 rule that a person's own calibration records are read only by that person, and says where run leases and ledgers live when two people use one repository.
- `hitld work check` passes.

## Why

The research report (docs/reference/software-factories-and-team-surfaces.md, on the docs branch claude/kind-sagan-m4hvjr until it lands) found that the private store is encrypted to devices the owner approved, any approved key can write approvals and so approve another key, and a second human's enrolled device reads everything and can enroll more devices: two humans on one store are two owners in practice. HITLD-53 (several humans) has rules for share lists and gate editing but no design for this; no existing item decides it. It is the step that has to come before signed answers per person (HITLD-36) and signed device approvals (HITLD-333).

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Related: HITLD-53, HITLD-44, HITLD-36, HITLD-333, HITLD-516, HITLD-501.

Checked: searched work/items for per-person store, second person, one store per person; found HITLD-527 (trust engine, unrelated), HITLD-53 (project holding the rules), HITLD-44 and HITLD-36 (later steps); none decides the store split.
