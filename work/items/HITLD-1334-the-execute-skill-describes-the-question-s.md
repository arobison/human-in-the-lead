---
id: HITLD-1334
title: The execute skill describes the question's triggers field in the shape the schema accepts
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
source_issue: 747
---

## Done when

- The execute skill and the brief carry a valid example of `triggers` (a list of objects with `basis` and `reason`) and `reversibility`.
- A test or eval validates the example against the question schema.
- `npm run check` and `hitld work check` pass.

## Why

GitHub issue 747: an executor followed the skill's wording ("`triggers` for each rule that holds with a reason"), and its first rights check was refused as an invalid question, costing a round. On main skills/execute/SKILL.md still has no example and does not mention `basis`, which the schema requires.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Owner-held: skill text.

Need:
- Asked: friction: The execute skill describes the rights-check triggers field in a way that does not match the schema (GitHub issue 747)
- Need: An executor's first rights check is accepted.
- Who else: one data point
- Options: a valid example in the skill, checked against the schema; do nothing and pay one round per ask; generate the example from the schema
- Recommended: a valid example in the skill, checked against the schema (the literal request) because it meets the need with the least that was asked

Checked: triggers, basis, question schema, rights who, invalid-question, reversibility; no item covers the skill's wording.
