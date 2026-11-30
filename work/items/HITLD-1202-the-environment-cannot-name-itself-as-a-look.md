---
id: HITLD-1202
title: The environment cannot name itself as a look-alike of the owner when the ledger and trust log record who acted
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
---

## Done when



- `attestedActor` in core/lib/ledger/writer.mjs refuses any `HITLD_ROLE` that is the word owner or begins with owner (for example owner.x, owner-1, owners), not only the exact word, and the same rule applies wherever the trust log records `acted_by.role`.
- A test shows each look-alike is not recorded as the role, and that chief-of-staff, an executor and the no-role case are unchanged.
- Plugin copies stay identical.

## Notes

From the independent review of PR 759 (HITLD-1112), which refused the exact word owner after the owner's send-back. The review found no reader that matches roles by prefix, so a look-alike is not a hole today; this item makes the record harder to confuse for someone reading it. Next release by default (HITLD-874).

Checked: searched the tracker for "look-alike", "owner role" and "HITLD_ROLE" on 2026-11-30. HITLD-713 (adversary record refuses non-orchestrator sessions) and HITLD-297 (default role for work publish) are about other uses of HITLD_ROLE. None covers this.
