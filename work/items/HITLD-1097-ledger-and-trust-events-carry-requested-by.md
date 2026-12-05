---
id: HITLD-1097
title: Ledger and trust events carry requested_by, accountable and acted_by in rc.2
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Yes, in rc.2: Ledger v4 and trust-event v2 add the three fields, written from the attested role; older lines read with defaults."
answered_at: 2026-11-29T05:05:29.252Z
answered_via: question-tool
answered_by: owner
---

## Question

Should every ledger event and trust event carry who requested the action, which human is accountable, and which agent acted, and should that ship in rc.2?

Design 4.5 says the audit trail records which human decided what, with no field for it. Both schemas are closed public schemas (ledger v3, trust event v1); the change bumps them to v4 and v2. Apps per role (HITLD-944) already decide agent identity on GitHub, so no second account is needed.

Reversibility: two-way.

## Options and recommendation

- A. Yes, in rc.2: Ledger v4 and trust-event v2 add the three fields, written from the attested role; older lines read with defaults.
- B. Yes, in rc.3: Same change one release later; every delegated merge until then lacks the fields.
- C. No: Keep the current fields.

Recommended: Yes, in rc.2. Every delegated merge until the fields exist is a record that cannot be repaired later, and the cost is small.

## Answer

Recorded in the front matter once answered.
