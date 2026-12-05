---
id: HITLD-1261
title: What covers the private store's trust record until signing ships
kind: decision
state: done
created: 2026-12-04
project: HITLD-15
decider: owner
answer: "A. Treat repo write as full store access: Treat write access to the store repository as full access to the store, scope its token to that one repository and keep it from cloud sessions and bots, and check the device list after any change to who can write."
answered_at: 2026-12-04T05:40:52.126Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-333]
---

## Question

What interim handling covers the gap until the signing fix ships?

Decided by the owner in the chief of staff session on 2026-12-04, in the walk-through HITLD-333 asks for. An independent review found that the store's approval record is not itself authenticated; the details are in a private security advisory and are not repeated here. The rules themselves are held in the private advisory, not the public tracker.

Reversibility: two-way.

## Options and recommendation

- A. Treat repo write as full store access: Treat write access to the store repository as full access to the store, scope its token to that one repository and keep it from cloud sessions and bots, and check the device list after any change to who can write.
- B. The same, plus a fingerprint check each digest: As above, and the digest lists approved devices and flags any new one.
- C. Stop using the private store remote: Run the store local only until the fix ships.

Recommended: Treat repo write as full store access. It limits who can write, at no build cost, and keeps the remote the run depends on.

## Answer

Recorded in the front matter once answered.
