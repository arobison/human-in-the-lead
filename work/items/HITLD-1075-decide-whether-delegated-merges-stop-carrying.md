---
id: HITLD-1075
title: Decide whether delegated merges stop carrying the owner's sign-off and agents get their own identity, with requester, accountable owner and acting agent on every ledger event
kind: work
state: proposed
created: 2026-11-28
project: HITLD-15
constraint_of: [HITLD-405 c?]
---

## Done when
- A decision, with the owner: whether delegated merges (HITLD-855 and HITLD-865) keep carrying the owner's `Signed-off-by` or agents get their own identity, and whether every ledger event records the requester, the accountable owner and the acting agent.
- Whichever is chosen, the decision names what changes in the merge tooling and the skills, and what stays as history (public commits and the ledger are permanent), and it is filed as items.
- `hitld work check` passes.

## Why

Delegated approvals today are recorded with the owner's sign-off line. Public history and the ledger are permanent, so a line that says the owner signed what an agent approved is a record that cannot be corrected later, and it blurs who was accountable when the trust record is read. Found by the Fable read of the landscape report (`Fable design implications.md`, recommendation 4); the DCO meaning of "signed off" is a question for the owner.

## Notes

rc.3, proposed: needs the owner's choice. Merge-path, policy and rights text is owner-held (the owner's own yes). Decide before the delegation is widened.

## Decided 2026-11-29

- The owner's `Signed-off-by` on agent squashes is a standing certification of origin, not a review (HITLD-1095). Text: HITLD-1111. Squash trailers and trust events: amended HITLD-872.
- Delegated approvals stop counting toward earned autonomy, and approvals since 2026-11-22 are reclassified (HITLD-1096): HITLD-1113.
- `requested_by`, `accountable` and `acted_by` go on every ledger and trust event in rc.2 (HITLD-1097): HITLD-1112.
- Agent identity on GitHub is already decided as GitHub Apps per role (HITLD-944, 949, 952); no second account is filed. HITLD-1073's outer-wall wording is corrected.
- The provenance scan, the evidence behind the certification, is HITLD-1094.

This item's Done-when is met by those items; close it once HITLD-1111 to 1113 are filed on main.

Checked: searched work/items for identity and sign-off; the design agent's claim that no item covered agent identity was wrong (HITLD-944), so no new item was filed for it.
