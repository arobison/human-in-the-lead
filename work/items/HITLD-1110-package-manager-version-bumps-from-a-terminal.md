---
id: HITLD-1110
title: "Package-manager version bumps from a terminal: interim doc plus an ordered build item"
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Interim doc + ordered build item: Document the manual terminal step now; file a build item ordered before the autonomy items that need it removed."
answered_at: 2026-11-29T05:06:25.227Z
answered_via: question-tool
answered_by: owner
---

## Question

How is the terminal-only step in the release row handled until agents can do it?

HITLD-901 row 8. A terminal-only step conflicts with the autonomy direction in HITLD-948 and HITLD-949, so it is documented now and an ordered build item removes it.

Reversibility: two-way.

## Options and recommendation

- A. Interim doc + ordered build item: Document the manual terminal step now; file a build item ordered before the autonomy items that need it removed.
- B. Terminal-only for good: Keep the step as a human terminal action.
- C. Build first: Hold the release until the build exists.

Recommended: Interim doc + ordered build item. Does not block rc.2 and keeps the autonomy path open.

## Answer

Recorded in the front matter once answered.
