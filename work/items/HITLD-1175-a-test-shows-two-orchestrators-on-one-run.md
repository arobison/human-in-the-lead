---
id: HITLD-1175
title: A test shows two orchestrators on one run cannot both dispatch an item
kind: decision
state: done
created: 2026-11-30
project: HITLD-15
decider: owner
answer: "A. File a planned item under HITLD-190: A test, with a fix if it fails."
answered_at: 2026-11-30T04:02:54.272Z
answered_via: question-tool
answered_by: owner
---

## Question

Walk-through 11 of 12. Leases were removed on purpose (HITLD-484). File a test that two orchestrators started by mistake cannot both dispatch the same item?

Walked through with the owner on 2026-11-30, one question at a time, from Fable design implications.md (reports/, 2026-11-28).

Reversibility: two-way.

## Options and recommendation

- A. File a planned item under HITLD-190: A test, with a fix if it fails.
- B. Do not file: The claim mechanism is trusted.

Recommended: File a planned item under HITLD-190. Orch-18 lost its lease while idle in this run.

## Answer

Recorded in the front matter once answered.
