---
id: HITLD-1103
title: The store attach is allowed by a hook, if a probe shows hook-allow works
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Hook, if probe passes: Probe first; if hook-allow works, a guard hook allows add_repo for the configured store address only. Otherwise attach stays owner-typed."
answered_at: 2026-11-29T05:05:51.657Z
answered_via: question-tool
answered_by: owner
---

## Question

How is attaching the owner's store allowed for the orchestrator?

HITLD-805 Q2. A guard hook may allow add_repo only for the owner-configured store address, if a probe in a cloud session shows hook-allow works.

Reversibility: two-way.

## Options and recommendation

- A. Hook, if probe passes: Probe first; if hook-allow works, a guard hook allows add_repo for the configured store address only. Otherwise attach stays owner-typed.
- B. Always owner-typed: The owner types allow every time.
- C. Allow add_repo for any repository: A blanket rule.

Recommended: Hook, if probe passes. Narrowest allowance that removes the prompt.

## Answer

Recorded in the front matter once answered.
