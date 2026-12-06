---
id: HITLD-1354
title: When the owner approves a list or after main moved, the queue re-runs on the branch's current head and can merge a head newer than the diff the owner was shown
kind: work
state: proposed
created: 2026-12-06
project: HITLD-15
---

## Done when

- When the owner approves a presented list, or approves after main has moved, the merge that follows is the head the owner was shown: if the branch's current head differs from the presented head, the approval does not apply to it and the owner is asked again, or the merge refuses and says why.
- A test moves the branch between presentation and approval on both paths and shows a head newer than the diff the owner saw is not merged.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The second independent review of pull request 842 (HITLD-1327) noted, as not part of that change and the same on main before it, that when the owner approves a list or approves after main has moved, `approvePresented` runs the queue again. That run takes the branch's current head, which can include a commit that landed during the held run, and merges it after the owner was shown the diff of the earlier head. The tip it records matches what merged, so nothing is deleted wrongly, but the owner's yes covered a diff that is not the one merged.

## Notes

Checked: HITLD-1327, 1314 (the owner check design), 1127; none covers it. This is the owner's decision-rights path and the merge path: owner-held, and the design question (ask again versus refuse) is the owner's.
