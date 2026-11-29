---
id: HITLD-1124
title: An executor stopped by its guard with no wrap is stopped by reconcile and the owner is told
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Stop it and tell the owner: Mark it interrupted, free the slot, and say in the digest that the work may exist only in the container."
answered_at: 2026-11-29T05:12:55.077Z
answered_via: question-tool
answered_by: owner
---

## Question

What does reconcile do with an idle executor that hit its cap and never wrapped?

HITLD-1076 second design pass, 2026-11-29. The meter leaves out cache reads (about 79% of the cost in the 871 turn); all 19 recorded figures were typed by hand.

Reversibility: two-way.

## Options and recommendation

- A. Stop it and tell the owner: Mark it interrupted, free the slot, and say in the digest that the work may exist only in the container.
- B. Report only: Leave the slot held.

Recommended: Stop it and tell the owner. A held slot with nothing running is how 871 blocked the run.

## Answer

Recorded in the front matter once answered.
