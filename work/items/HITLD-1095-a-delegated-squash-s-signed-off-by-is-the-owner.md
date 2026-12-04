---
id: HITLD-1095
title: A delegated squash's Signed-off-by is the owner's standing certification of origin, not a review
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Standing certification: The owner records one decision that output of their sessions is submitted under the project licence. Squashes keep the owner's Signed-off-by by delegation, plus a Delegated-by trailer naming that decision; Approved-by and Reviewed-by are separate trailers. Outside contributors keep their own sign-offs."
answered_at: 2026-11-29T05:04:53.417Z
answered_via: question-tool
answered_by: owner
---

## Question

What should the owner's Signed-off-by on agent squashes mean once agents merge without the owner's review?

The DCO certifies the right to submit work under the licence, not that anyone reviewed it. Design part 9 and Q20 gave the sign-off to the person who approves the merge because the approver can certify origin; when the owner stops reviewing, that line would claim a review nobody made. The DCO main check still needs a person's sign-off on every commit that lands on main (core/lib/dco/check.mjs). HITLD-1075 design read, 2026-11-29.

Reversibility: two-way.

## Options and recommendation

- A. Standing certification: The owner records one decision that output of their sessions is submitted under the project licence. Squashes keep the owner's Signed-off-by by delegation, plus a Delegated-by trailer naming that decision; Approved-by and Reviewed-by are separate trailers. Outside contributors keep their own sign-offs.
- B. Drop DCO for agent commits: Keep the DCO check only for outside contributors; agent commits on main carry no person's sign-off. Needs a rule change in the check and in design 09 and Q20.
- C. Keep it as approval: The sign-off keeps meaning the owner reviewed it; delegated merges stay a false claim in permanent history. (hard to undo)

Recommended: Standing certification. Keeps the human certification the DCO exists for, needs no DCO weakening, and separates origin from approval. The legal weight is untested; a provenance scan (HITLD-1094) is the evidence behind it.

## Answer

Recorded in the front matter once answered.
