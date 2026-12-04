---
id: HITLD-1230
title: "A sandbox exchange folder carries files in and out: the inbox is read-only for the executor, the outbox is write-only, verified and logged"
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c2]
---

## Done when

- A sandboxed executor reads from an inbox it cannot write and writes to an outbox it cannot read back, and a test shows each direction's refusal.
- Each file leaving through the outbox is logged with its hash, size and the dispatch that wrote it, and the log is not writable by the executor; the outbox is not reviewed by hand (the decision HITLD-1218).
- A bundle brought in through the inbox is verified before the executor sees it (its source and hash are checked), and a test shows an unverified bundle is refused.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

A sandboxed executor still has to receive its task and give back its result. Without a narrow, logged path, the sandbox either leaks or cannot be used. It serves the owner, who gets the audit trail of what left.

## Notes

The owner called the exchange folder "a good starting point" on 2026-12-01 and decided the outbox is logged, not reviewed (HITLD-1218). A requirement for the sandbox design of HITLD-955 and HITLD-959, filed as its own item so it is built and tested. Related: HITLD-890.

Checked: searched work/items for exchange folder, inbox, outbox and sandbox. Found HITLD-955, HITLD-959, HITLD-951 (done) and HITLD-890; none names an inbox and outbox. No duplicate.

## Added on 2026-12-04 (from the chief of staff's draft of the requirement, scratchpad sweep HITLD-1253)

- A bundle brought in through the inbox is fetched into a quarantine ref that the host never checks out or runs.
- The host owner can always copy a file by hand with the operating system's own tools; the owner is the trust root, and the exchange folder is for the agent.
