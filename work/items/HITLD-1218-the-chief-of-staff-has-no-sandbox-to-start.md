---
id: HITLD-1218
title: The chief of staff has no sandbox to start; prompt-injection defences that do not limit writes are planned, and the sandbox outbox is logged, not reviewed
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "B. No sandbox to start; add restrictions if needed: The defences are planned, not built; rc.3 builds the audit log; the sandbox outbox is logged, not reviewed."
answered_at: 2026-12-02T04:28:45.030Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

Does the Copilot chief of staff run in a sandbox, and is the sandbox outbox reviewed?

The chief of staff needs write paths to the tracker and to pull requests. Four defences that do not limit writes are written down for the HITLD-959 walk-through: a quarantined reader for untrusted text, confirmation of risky actions after untrusted input, a gate at the landing point, and egress limits with an audit log. rc.3 takes only the audit log.

Reversibility: two-way.

## Options and recommendation

- A. A sandbox for the chief of staff now: The chief of staff runs sandboxed with the write paths it needs listed.
- B. No sandbox to start; add restrictions if needed: The defences are planned, not built; rc.3 builds the audit log; the sandbox outbox is logged, not reviewed.

Recommended: No sandbox to start; add restrictions if needed. Matches the owner's answer: the chief of staff still needs the write paths.

## Answer

Recorded in the front matter once answered.
