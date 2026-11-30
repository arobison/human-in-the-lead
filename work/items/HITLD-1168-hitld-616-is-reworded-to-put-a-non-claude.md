---
id: HITLD-1168
title: HITLD-616 is reworded to put a non-Claude verifier ahead of a non-Claude executor, and a spike item is filed
kind: decision
state: done
created: 2026-11-30
project: HITLD-15
decider: owner
answer: "A. Reword HITLD-616 to verifier-first, add a spike item: Verifier roles first; one spike on a neutral headless harness measuring seeded-bug detection per model."
answered_at: 2026-11-30T04:02:18.518Z
answered_via: question-tool
answered_by: owner
---

## Question

Walk-through 4 of 12, recommendation 5. Every built enforcement is Claude Code's and same-family checking is the weak kind. What do we do about provider independence?

Walked through with the owner on 2026-11-30, one question at a time, from Fable design implications.md (reports/, 2026-11-28).

Reversibility: two-way.

## Options and recommendation

- A. Reword HITLD-616 to verifier-first, add a spike item: Verifier roles first; one spike on a neutral headless harness measuring seeded-bug detection per model.
- B. Leave HITLD-616 as is: Executor-first stays; the argument is added to its notes.
- C. Do not pursue: No change.

Recommended: Reword HITLD-616 to verifier-first, add a spike item. Verifier roles only write tests, so independence pays most there.

## Answer

Recorded in the front matter once answered.
