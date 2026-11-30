---
id: HITLD-1167
title: A proposed item decides who writes the qualifying test and which test files never unlock
kind: decision
state: done
created: 2026-11-30
project: HITLD-15
decider: owner
answer: "A. File one proposed item under HITLD-553: Decide the test author role or a mutation score, and make changing or deleting tests, the quarantine file, CI configuration and eval baselines never-unlock."
answered_at: 2026-11-30T04:02:13.144Z
answered_via: question-tool
answered_by: owner
---

## Question

Walk-through 3 of 12, recommendation 3. HITLD-518 accepts a test that fails on base and passes on the change, written by the executor until an acceptance author exists; HITLD-475 makes tests and fixtures one eligible kind. What do we do?

Walked through with the owner on 2026-11-30, one question at a time, from Fable design implications.md (reports/, 2026-11-28).

Reversibility: two-way.

## Options and recommendation

- A. File one proposed item under HITLD-553: Decide the test author role or a mutation score, and make changing or deleting tests, the quarantine file, CI configuration and eval baselines never-unlock.
- B. Decide the never-unlock half now: Put the rule to the owner today.
- C. Do not file: 518 and 475 stand.

Recommended: File one proposed item under HITLD-553. The author-scoring gap is likely real; the split is a guess.

## Answer

Recorded in the front matter once answered.
