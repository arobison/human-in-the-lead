---
id: HITLD-1112
title: The ledger and the trust log carry requested_by, accountable and acted_by on every event, as ledger v4 and trust-event v2
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
needs: [HITLD-872]
constraint_of: [HITLD-67 c1]
claimed_by: D-01M8NCBEGW8MDT1F
release_note: "Ledger lines are now schema version 4 and trust events version 2: each carries requested_by (a decision or item ID, or owner), accountable (owner) and acted_by (the acting role, and its session or an executor's dispatch), filled by the writer from the session's environment, never from a caller; a delegated merge approval's trust event names the delegating decision as its basis. Older lines read unchanged; a release before this one refuses the new ledger lines rather than misread them, so upgrade every machine that shares a store together."
---

## Done when

- `schemas/ledger-entry.schema.json` (v4) and `schemas/trust-event.schema.json` (v2) add optional `requested_by` (a decision or item ID, or `owner`), `accountable` (the human answerable, by role; `owner` today) and `acted_by` (the acting agent's role and session). The writer fills them from the session's attested role, never from a caller flag.
- A trust event for a delegated approval records the acting role as decider with the delegating decision as its basis, and the merge owner's `clean_run` and latency count only owner approvals.
- Old lines read unchanged: a missing `accountable` reads as `owner`, a missing `acted_by` as unknown. A test shows a v3 line reads unchanged and a v4 line is refused by a v3 reader.
- The plugin's shipped schemas match. `npm run check` and `hitld work check` pass.

## Why

Design 4.5 says the audit trail records which human decided what, so delegated decisions stay accountable, but the ledger has no field for it. Today a delegated approval is written as an owner approval and counts toward earned autonomy. The owner decided on 2026-11-29 to stop counting them and to put the fields in rc.2 (decisions HITLD-1096 and HITLD-1097).

## Notes

Owner-held: public schema change. Both schemas are closed, so the version bump makes an older reader refuse rather than misread. Agent identity on GitHub is already decided as Apps per role (HITLD-944), so no second account is part of this. Needs HITLD-872 because that item defines the delegated squash and trust event this one extends.

Checked: searched work/items for requested_by, accountable, acted_by, ledger v4 and trust-event; only HITLD-1075 and HITLD-82 mention accountable, neither builds the fields.
