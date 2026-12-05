---
id: HITLD-1255
title: Which key signs an approval in the private store
kind: decision
state: done
created: 2026-12-04
project: HITLD-15
decider: owner
answer: "A. The enrolled device's own key: Each device gets a signing key beside its encryption key; an approval is valid only if signed by a device already approved; the person is whoever approved the device."
answered_at: 2026-12-04T05:40:23.685Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-333, HITLD-516]
---

## Question

Which key signs an approval, or any store file, so that someone who can write the store repository but holds no device key cannot forge one?

Decided by the owner in the chief of staff session on 2026-12-04, in the walk-through HITLD-333 asks for. An independent review found that the store's approval record is not itself authenticated; the details are in a private security advisory and are not repeated here. Decides HITLD-516.

Rule basis: one-way-door. Reversibility: one-way.

## Options and recommendation

- A. The enrolled device's own key: Each device gets a signing key beside its encryption key; an approval is valid only if signed by a device already approved; the person is whoever approved the device.
- B. A separate person key: The owner holds one key that signs approvals and answers; devices only sync.
- C. Defer again: Settle the other questions first and pick the key last.

Recommended: The enrolled device's own key. One mechanism and no new key for the owner to hold. A compromised approved device can sign until it is removed, which the design already says.

## Answer

Recorded in the front matter once answered.
