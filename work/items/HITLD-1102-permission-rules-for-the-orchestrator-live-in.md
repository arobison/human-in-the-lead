---
id: HITLD-1102
title: Permission rules for the orchestrator live in the committed settings file
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Committed settings.json: Render .claude/settings.json from rights.preauthorized in the repository."
answered_at: 2026-11-29T05:05:47.464Z
answered_via: question-tool
answered_by: owner
---

## Question

Where do the orchestrator's pre-approved command rules live?

HITLD-805 Q1. hitld cannot grant a permission itself; the committed .claude/settings.json permissions.allow can be rendered from rights.preauthorized.

Reversibility: two-way.

## Options and recommendation

- A. Committed settings.json: Render .claude/settings.json from rights.preauthorized in the repository.
- B. Per-user settings: Each user keeps their own rules.
- C. Prompt text only: Only skill text asks.

Recommended: Committed settings.json. It is reviewable, versioned and applies to every session.

## Answer

Recorded in the front matter once answered.
