---
id: HITLD-1258
title: What a device on an older release does with a signed private store
kind: decision
state: done
created: 2026-12-04
project: HITLD-15
decider: owner
answer: "A. Refuse and say why: The old device stops, says the store needs a newer release and which, and changes nothing."
answered_at: 2026-12-04T05:40:37.593Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-333]
---

## Question

What does a device on an older release do when it meets a store in the new signed format?

Decided by the owner in the chief of staff session on 2026-12-04, in the walk-through HITLD-333 asks for. An independent review found that the store's approval record is not itself authenticated; the details are in a private security advisory and are not repeated here.

Reversibility: two-way.

## Options and recommendation

- A. Refuse and say why: The old device stops, says the store needs a newer release and which, and changes nothing.
- B. Read-only: An old device may read but never writes.
- C. Keep working unsigned: Old devices ignore the new fields and keep writing.

Recommended: Refuse and say why. A refused device cannot write an unsigned approval into a signed store.

## Answer

Recorded in the front matter once answered.
