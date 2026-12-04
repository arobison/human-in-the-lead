---
id: HITLD-1256
title: How a device's signing key is replaced in the private store
kind: decision
state: done
created: 2026-12-04
project: HITLD-15
decider: owner
answer: "A. An approved device signs the new key in: Another approved device, or the owner confirming a fingerprint in their own turn, signs the new key; the old key is marked removed from that point and earlier signatures stay valid."
answered_at: 2026-12-04T05:40:28.171Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-333]
---

## Question

How is a device's signing key replaced, for example after a stolen laptop?

Decided by the owner in the chief of staff session on 2026-12-04, in the walk-through HITLD-333 asks for. An independent review found that the store's approval record is not itself authenticated; the details are in a private security advisory and are not repeated here.

Reversibility: two-way.

## Options and recommendation

- A. An approved device signs the new key in: Another approved device, or the owner confirming a fingerprint in their own turn, signs the new key; the old key is marked removed from that point and earlier signatures stay valid.
- B. The owner confirms every rotation by hand: Each rotation shows a fingerprint and needs the owner's own answer.
- C. No rotation now: remove and re-enrol: A rotated device is removed and enrolled again as a new device.

Recommended: An approved device signs the new key in. It reuses the approval path, so one flow is built and tested.

## Answer

Recorded in the front matter once answered.
