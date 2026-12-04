---
id: HITLD-1165
title: "Two gaps in the executor-bypass fix are filed: a write-path guard clause on the trust milestone, and blame-linked evidence against unlocked merges"
kind: decision
state: done
created: 2026-11-30
project: HITLD-15
decider: owner
answer: "B. File both: The clause item and a proposed blame-linked evidence item."
answered_at: 2026-11-30T04:02:01.818Z
answered_via: question-tool
answered_by: owner
---

## Question

Walk-through 1 of 12 of Fable design implications.md (reports/, 2026-11-28), recommendation 1. The tracker already covers the non-shell routes (HITLD-1073, 1146, 1147, 944, 952). Two parts are not filed: the guard as a done-when clause of HITLD-566, and evidence against an unlocked merge from blame. File them?

Walked through with the owner on 2026-11-30, one question at a time, from Fable design implications.md (reports/, 2026-11-28). The owner chose against the recommendation.

Reversibility: two-way.

## Options and recommendation

- A. File (b) only: One item making the guard and store isolation a done-when clause of HITLD-566; blame-linking noted on HITLD-553.
- B. File both: The clause item and a proposed blame-linked evidence item.
- C. File neither: No new items.

Recommended: File (b) only. Blame-linking is speculative until a kind unlocks.

## Answer

Recorded in the front matter once answered.
