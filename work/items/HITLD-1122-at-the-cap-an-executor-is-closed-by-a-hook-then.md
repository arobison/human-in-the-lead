---
id: HITLD-1122
title: At the cap an executor is closed by a hook, then given a fixed few closing calls
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Hook wrap + call count: A hook commits, writes a partial close with a hand-over packet and pushes at no model cost; the model then gets 4 closing-only calls and every tool is refused after that."
answered_at: 2026-11-29T05:12:46.847Z
answered_via: question-tool
answered_by: owner
---

## Question

How does an executor close when it reaches its cap?

HITLD-1076 second design pass, 2026-11-29. The meter leaves out cache reads (about 79% of the cost in the 871 turn); all 19 recorded figures were typed by hand.

Reversibility: two-way.

## Options and recommendation

- A. Hook wrap + call count: A hook commits, writes a partial close with a hand-over packet and pushes at no model cost; the model then gets 4 closing-only calls and every tool is refused after that.
- B. Reserved budget: Hold back a slice of the cap for closing.
- C. Unbounded closing tools: Closing tools stay unlimited.

Recommended: Hook wrap + call count. Saves the work through git even when the executor never answers, and bounds the spend by the real cost of a turn.

## Answer

Recorded in the front matter once answered.
