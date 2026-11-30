---
id: HITLD-1166
title: The merge gate is measured by recorded rejection reasons and seeded-fault canaries, with no blind audit
kind: decision
state: done
created: 2026-11-30
project: HITLD-15
decider: owner
answer: "A. Record reasons plus canaries, no blind audit: Record a reason class on each rejected green branch; seeded-fault canaries on a schedule; no blind audit; restate the unlock bar."
answered_at: 2026-11-30T04:02:07.512Z
answered_via: question-tool
answered_by: owner
---

## Question

Walk-through 2 of 12, recommendation 2 (HITLD-1074). 15 clean merges aged 7 days bound the failure rate only below about 18 percent at 95 percent confidence. How does the owner learn whether the merge gate works before any kind unlocks?

Walked through with the owner on 2026-11-30, one question at a time, from Fable design implications.md (reports/, 2026-11-28).

Reversibility: two-way.

## Options and recommendation

- A. Record reasons plus canaries, no blind audit: Record a reason class on each rejected green branch; seeded-fault canaries on a schedule; no blind audit; restate the unlock bar.
- B. Record reasons only: Only reason classes; canaries and audit wait for a first unlock proposal.
- C. Reasons, canaries and a small blind audit: Adds a monthly blind read of unlocked merges; reopens HITLD-477.
- D. Keep HITLD-477 as is: No sampling, no measurement.

Recommended: Record reasons plus canaries, no blind audit. Canaries cost tokens, not attention, and measure recall.

## Answer

Recorded in the front matter once answered.
