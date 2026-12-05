---
id: HITLD-1310
title: The HITLD-1127 executor's token cap is raised once, to 340,016 in total, for round 5
kind: decision
state: done
created: 2026-12-05
project: HITLD-15
decider: owner
answer: "A. One-off raise to 340k: The total cap for the 1127 executor becomes 340,016 tokens for round 5, written once in a follow-up claim that cites this decision, and the figure comes from this decision, not from the executor."
answered_at: 2026-12-05T02:43:53.158Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-1127, HITLD-1076]
---

## Question

The HITLD-1127 executor's cap (234,626 tokens, written in its first claim) covers its whole transcript and four rounds spent it (240,016); hitld has no command to raise a cap and a fresh dispatch of an item awaiting merge is refused. Round 5 (the owner check on the final commit the queue fast-forwards to, plus case and path normalisation and tests) is about 80 to 100k. Should the cap be raised once, and to what?

Asked in the chief of staff session after orch-24 declined to have the executor write a larger cap itself. The owner answered 'give it a one off raise' and asked whether five rounds mean a structural problem; the chief of staff recommended 340k and the owner took the raise.

Reversibility: two-way.

## Options and recommendation

- A. One-off raise to 340k: The total cap for the 1127 executor becomes 340,016 tokens for round 5, written once in a follow-up claim that cites this decision, and the figure comes from this decision, not from the executor.
- B. One-off raise to 400k: Same, with a total of 400,016 tokens.
- C. No raise: file round 5 as its own item: No budget is raised; round 5 becomes a new item dispatched later.

Recommended: One-off raise to 340k. Round 5 is sized at 80 to 100k and the figure leaves headroom for one full check rerun.

## Answer

Recorded in the front matter once answered.
