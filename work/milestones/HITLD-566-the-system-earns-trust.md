---
id: HITLD-566
title: The system earns trust
kind: milestone
state: proposed
created: 2026-11-19
project: HITLD-15
outcome: Merging, committing to work and fixing emergencies each earn standing from evidence, under one trust engine, and the owner sees and decides every unlock.
done_when:
  - "c1: One trust engine holds each kind's mode and its evidence, derived from the ledger and tracker, and the owner sees them in one view."
  - "c2: Merging and commitment earn and lose standing on it, and an unlock reaches the owner as a proposal showing the evidence and a sample."
  - "c3: An emergent escalation is detected or declared, goes ahead of planned work, and its fix may start within a cap."
  - "c4: The executor write-path and tool guard and executor store isolation are in force before any kind unlocks."
check: demo a kind earning an unlock from aged clean decisions and losing it at once on a miss, with the owner answering the unlock proposal, run by the owner
---

## Notes

Made from the design walk-throughs of 2026-11-19 (HITLD-507, 472, 291, 441 and the decisions HITLD-525 to 548). The release stage is the owner's decision HITLD-551 (a new stage before v0.1.0). The placement is the chief of staff's, a proposal for the owner to move.

## Changed on 2026-11-20 (HITLD-602, 605)

HITLD-441 (emergent escalations design), HITLD-154 (a wait that eats the owner's attention) and HITLD-155 (executor filing of bugs and found work) joined clause c3 on the owner's decisions HITLD-602 and HITLD-605.

## Changed on 2026-11-30 (HITLD-1165)

Clause c4 added on the owner's decision HITLD-1165, from the walk-through of the Fable design implications report: the executor guards and executor store isolation come before any unlock.
