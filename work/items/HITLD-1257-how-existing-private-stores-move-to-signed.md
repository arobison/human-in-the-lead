---
id: HITLD-1257
title: How existing private stores move to signed approvals
kind: decision
state: done
created: 2026-12-04
project: HITLD-15
decider: owner
answer: "A. Upgrade in place, the owner pins each device by hand: Each existing device shows its fingerprint, the owner confirms it in their own turn, and its public key is pinned in the store header; history is kept; an approval already in the history counts only if its device is on the pinned list."
answered_at: 2026-12-04T05:40:32.809Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-333, HITLD-433]
---

## Question

How do existing stores move to signed approvals?

Decided by the owner in the chief of staff session on 2026-12-04, in the walk-through HITLD-333 asks for. An independent review found that the store's approval record is not itself authenticated; the details are in a private security advisory and are not repeated here.

Rule basis: one-way-door. Reversibility: one-way.

## Options and recommendation

- A. Upgrade in place, the owner pins each device by hand: Each existing device shows its fingerprint, the owner confirms it in their own turn, and its public key is pinned in the store header; history is kept; an approval already in the history counts only if its device is on the pinned list. (hard to undo)
- B. Re-create the store: Start a fresh signed store and copy the content in; history is lost and every device enrols again. (hard to undo)
- C. Accept old history as is: Old approvals stay trusted; only new ones need signatures. (hard to undo)

Recommended: Upgrade in place, the owner pins each device by hand. It keeps the history and removes any approval that is not from a pinned device.

## Answer

Recorded in the front matter once answered.
