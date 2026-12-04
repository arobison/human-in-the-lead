---
id: HITLD-333
title: Device approvals are authenticated: signed by an enrolled device, with a migration
kind: work
state: planned
created: 2026-11-16
project: HITLD-15
constraint_of: [HITLD-407 c4, HITLD-64 c?]
---

## Why

Design 3, sections 6 and 9 and the threat model describe how a device is approved and what that protects. An independent review found that the approval record is not itself authenticated: the design and the code differ on who can write it. The details are kept out of this public item and are in a private security advisory. The owner decided (2026-11-16) to track it with a private advisory and this generic item.

This is a one-way door: making approvals verifiable changes the store format, needs a migration for stores that already exist, and has to handle the first device and key rotation. It needs a walk-through with the owner before any build.

## Done when

- The design's threat model and sections 6 and 9 say accurately what each party can and cannot do, before and after the fix.
- Approvals (and enrollment of a device) are verifiable: a device accepts an approval only when it carries a signature from a device already approved, with a defined first-device step and key rotation, and a pull refuses an approval that does not verify.
- Existing stores migrate in place without losing history: each existing device shows its fingerprint, the owner confirms it in their own turn, and its public key is pinned in the store header; an approval already in the history counts only if its device is on the pinned list.
- A device on an older release that meets a signed store refuses, says the store needs a newer release and which, and changes nothing.
- Every sealed store file, not only approvals, is signed by an approved device and a merge refuses content whose signer is not in the local approved set; a history with no common base is refused once a store already has one, and an unsigned head is dropped with the last signed version kept (taken from HITLD-887).
- A test reproduces each forgery (a forged approval, a forged term removal, a re-enrolling removed device) and shows each refused (taken from HITLD-887).
- A device's signing key is replaced by an approved device (or the owner confirming a fingerprint) signing the new key in; the old key is removed from that point and earlier signatures stay valid.
- A test shows that an approval not signed by an approved device is refused.
- One device key the owner flagged for rotation is rotated as part of this item, once the rotation step exists (the owner's decision HITLD-463; the details are held privately, not here).
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Notes

Design choices are the owner's: the first step is a walk-through, one question at a time. Interim handling is discussed privately with the owner.

## Decided so far

- **The first device (the owner, 2026-11-16, decision HITLD-433):** the owner confirms the first device by hand: it shows a fingerprint, the owner confirms in their own turn, and its public key is pinned in the store's header. Every later device needs a signature from an already-approved device.

## Decided on 2026-11-19 (HITLD-515, HITLD-516)

An answer's validity depends on a proof the system can check, not on its channel (HITLD-515). Which key signs an answer (the device key, with the person known by enrollment, or a separate person key) is not decided; it is settled when this item's migration is designed (HITLD-516).

## Decided on 2026-12-04 (the walk-through, owner's answers in the question tool)

- Which key signs: the enrolled device's own key, the person known by enrollment ([HITLD-1255](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1255-which-key-signs-an-approval-in-the-private-store.md), settling HITLD-516).
- Rotation: an approved device signs the new key in ([HITLD-1256](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1256-how-a-device-s-signing-key-is-replaced-in-the.md)).
- Migration: upgrade in place, the owner pins each device by hand ([HITLD-1257](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1257-how-existing-private-stores-move-to-signed.md)).
- A device on an older release refuses and says why ([HITLD-1258](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1258-what-a-device-on-an-older-release-does-with-a.md)).
- Scope: one item; HITLD-887 is folded in here and dropped ([HITLD-1259](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1259-one-item-signs-the-private-store-s-approvals.md)).
- Release: rc.3, and it gates v0.1.0 ([HITLD-1260](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1260-the-signing-fix-for-the-private-store-ships-in.md)).
- Until it ships: write access to the store repository is treated as full access to the store ([HITLD-1261](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1261-what-covers-the-private-store-s-trust-record.md)).
- The design's threat rows are corrected in the same change as the fix ([HITLD-1262](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1262-when-design-0003-s-threat-rows-are-corrected.md)).
