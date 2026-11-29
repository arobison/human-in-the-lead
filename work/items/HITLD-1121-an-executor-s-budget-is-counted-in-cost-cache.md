---
id: HITLD-1121
title: An executor's budget is counted in cost, cache reads included
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Cost: List-price dollars including cache reads, from the session record when it exists; the cap is a high-quantile forecast from similar finished dispatches."
answered_at: 2026-11-29T05:12:42.568Z
answered_via: question-tool
answered_by: owner
---

## Question

What unit is an executor's cap counted in?

HITLD-1076 second design pass, 2026-11-29. The meter leaves out cache reads (about 79% of the cost in the 871 turn); all 19 recorded figures were typed by hand.

Reversibility: two-way.

## Options and recommendation

- A. Cost: List-price dollars including cache reads, from the session record when it exists; the cap is a high-quantile forecast from similar finished dispatches.
- B. Output tokens: Counts output only; ignores cache reads.
- C. Total tokens: Counts all tokens equally.

Recommended: Cost. It tracks what the plan percentage charges; the other units are patches.

## Answer

Recorded in the front matter once answered.
