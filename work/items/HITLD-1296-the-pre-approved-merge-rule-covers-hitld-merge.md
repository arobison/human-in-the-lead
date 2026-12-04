---
id: HITLD-1296
title: The pre-approved merge rule covers hitld merge with its ordinary arguments, or the owner decides it stays exact-command only
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The owner decides, as a decision item, whether the pre-approved `hitld merge` rule (policy `rights.preauthorized`, rendered into `.claude/settings.json`) stays the exact command or also covers the arguments a merge pass takes (`--all`, `--only`, `--tracker-only`). Options and the recommendation put to them: `--all` and `--only` carry an owner merge approval, so leaving them prompted is the safer default.
- If the owner widens it, the change is made through the rights policy and the settings check (HITLD-1153), with a test that a widened rule still matches no assignment, no `&&` and no other command.
- `npm run check` and `hitld work check` pass.

## Why

HITLD-1116 (PR 795) tells agents to type the pre-approved commands bare, because each allow rule is the exact command: `hitld merge --tracker-only`, `--all` and `--only` still prompt in a session where nobody can answer. The HITLD-1116 executor asked whether they should join the list. It is a rights-policy change, so only the owner's own yes settles it; the independent read called it a separate follow-up, not a defect in that diff.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Related: HITLD-1115 (the committed settings), HITLD-1153 (a pre-approved rule is tied to an owner decision, moved to rc.3 by HITLD-1291), HITLD-1116.

Checked: preauthorized, hitld merge arguments, tracker-only prompt. Found HITLD-1115 (builds the exact-command rules), HITLD-1153 (ties a rule to its decision), HITLD-1102 (where the rules live); none puts the arguments question. No duplicate.
