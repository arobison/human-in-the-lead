---
id: HITLD-1092
title: Adopt proposes fast, affected and full test tiers with a measured budget
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-189 c?]
---

## Done when

- The adopt proposal and `docs/guide/new-project.md` show three tiers: fast (lint, typecheck from the manifest), affected (`hitld tests select`, package scope while there is no map) and full (the CI test step as `merge.full_suite`).
- It sets `tests.full_budget_minutes` from one timed run taken after the owner's yes, and records the baseline.
- The project rules it writes stop telling agents to run the full suite ("while working: <affected>; the full suite runs at merge").
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

A project adopting HITLD today gets one `full_suite` command and a rule that agents run it, so the over-testing starts on day one.

## Notes

Owner-held. Design and findings: the Opus read of 2026-11-29 on testing defaults (the diagnosis of where one change reaches four full runs, and the thirteen default rules). Settings live in a new `tests` policy section (the owner's choice, 2026-11-29), beside `merge.*` and `flake.*`. Adopt skill and guide: owner-held. rc.3. Needs HITLD-1088. Related: HITLD-1086, 1087.

Checked: HITLD-402 milestone (adoption from the guide, no test tiers).
