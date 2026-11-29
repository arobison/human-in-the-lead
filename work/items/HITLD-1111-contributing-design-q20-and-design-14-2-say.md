---
id: HITLD-1111
title: CONTRIBUTING, design Q20 and design 14.2 say that the owner's sign-off on an agent squash is a standing certification of origin, not a review
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c1]
claimed_by: D-01M8M4JNA5AJDQ2D
release_note: "The executor contract says an agent never adds a `Signed-off-by` and names itself with `Agent-Role`. CONTRIBUTING and the design (9.6, Q20, 14.2) say the owner's `Signed-off-by` on an agent squash, and on any squash made by delegation, is their standing certification that the output of their sessions is submitted under the project license (decision HITLD-1095), not a review; approval is in separate trailers (`Approved-by`, `Delegated-by`, `Reviewed-by`), and outside contributors keep their own sign-offs. A history note under Q20 says what the line meant on chief-of-staff squashes from 2026-11-22 until HITLD-872 landed."
---

## Done when

- CONTRIBUTING.md, the design text for Q20 (part 22) and design 14.2 say that a `Signed-off-by` on a squash made by delegation is the owner's standing certification that output of their sessions is submitted under the project licence. Approval is a separate trailer (`Approved-by`, with `Delegated-by` naming the decision, and `Reviewed-by` when a reviewer gave a verdict). Outside contributors keep their own sign-offs.
- A dated history note states the fact once: from 2026-11-22 until HITLD-872 lands, a `Signed-off-by` on a chief-of-staff squash meant a standing delegated approval under HITLD-855 and HITLD-865, not a personal review.
- The agent contract (`templates/AGENTS.contract.md`) says an agent never adds a `Signed-off-by` and names itself with `Agent-Role`.
- The standing certification is on the record as the owner's decision (HITLD-1095).
- `npm run check` and `hitld work check` pass.

## Why

The owner chose a standing certification on 2026-11-29 (decision HITLD-1095). Design part 9 and Q20 give the sign-off to "the person who approves its merge", so once the owner stops reviewing, the line would claim a review nobody made. The DCO main check still needs a person's sign-off on every commit that lands on main, so the sign-off stays and its meaning changes.

## Notes

Owner-held: policy text and contract. Part of the HITLD-1075 outcome. The legal weight of the certification is untested; the provenance scan (HITLD-1094) is the evidence behind it. HITLD-159 already chose the owner's sign-off plus a delegating-decision trailer for tracker merges.

Checked: searched work/items for Signed-off-by, standing certification, DCO and sign-off; HITLD-159, 179, 59, 655 and 872 touch the squash trailers, none changes what the sign-off means in the text. No item edits CONTRIBUTING, Q20 or 14.2 for this.
