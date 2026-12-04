---
id: HITLD-1283
title: Decide whether the trust engine's first version runs in shadow mode and unlocks nothing (HITLD-552, HITLD-553)
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The owner answers: the first version records evidence and proposes unlocks but changes no merge rule; evidence comes from git and the forge, not from ledger events an agent wrote; an unlock is a policy change on main; a never-unlock path list exists; new path rules are the owner's decision; self-merges are listed in the digest.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

HITLD-552 and HITLD-553 have no shadow mode, so the first release of the trust engine could change who may merge what on evidence an agent could write itself. It serves the owner, who must be the one who unlocks.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), out of the independent review recorded in the scratchpad file named in each Notes. Findings B7 to B11 of the review of the batching and trust-engine designs. Owner-held (trust and merge rules). Next release by default (the rc.2 freeze, HITLD-874).

Checked: trust engine, shadow mode, never-unlock. Found HITLD-552, 553 (planned), 1182 and 1166 (measuring the merge gate); none has a shadow mode. No duplicate.
