---
id: HITLD-1106
title: rc.2 ships the probe and the merge and sync rules only
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Probe + merge/sync rules only: rc.2 ships the probe, the committed rules and the skill change; the hook waits for the probe result (rc.3)."
answered_at: 2026-11-29T05:06:04.146Z
answered_via: question-tool
answered_by: owner
---

## Question

What of HITLD-805 ships in rc.2?

HITLD-805 Q5. The probe (B1) and the committed rules for merge and sync (B2, B5) are small; the store-attach hook (B4) depends on the probe.

Reversibility: two-way.

## Options and recommendation

- A. Probe + merge/sync rules only: rc.2 ships the probe, the committed rules and the skill change; the hook waits for the probe result (rc.3).
- B. Everything in rc.2: Includes the hook.
- C. Design only: No build in rc.2.

Recommended: Probe + merge/sync rules only. Keeps rc.2 small and builds on evidence.

## Answer

Recorded in the front matter once answered.
