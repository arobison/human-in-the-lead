---
id: HITLD-1087
title: Every test run records its wall clock, and the digest shows full runs per merged change and the suite's trend
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-189 c?]
---

## Done when

- The queue result and the ledger carry `duration_ms`, the tier (fast, burn-in, full suite), the selected count and whether the result was reused, for every test run; on the pull-request path the durations come from the check runs on the forge.
- The digest shows p50 and p90 wall clock per tier, full runs per merged change, and a 30-day trend, and asks the owner one decision when the full tier's p50 passes `tests.full_budget_minutes` or grows more than `tests.growth_alert_pct` over 30 days; the system changes nothing itself.
- Executor reports gain a `tests:` field (what ran, how long) that feeds the same record.
- A fixture run of three branches shows the figures and the alert.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Nothing records how long a suite run takes. The queue counts `suite_runs` and keeps no duration, so a suite that grows until work grinds to a halt cannot be seen in any measure today.

## Notes

Owner-held. Design and findings: the Opus read of 2026-11-29 on testing defaults (the diagnosis of where one change reaches four full runs, and the thirteen default rules). Settings live in a new `tests` policy section (the owner's choice, 2026-11-29), beside `merge.*` and `flake.*`. First of the testing-defaults items: measure first. Merge-path, ledger and policy changes. rc.3. Related: HITLD-315 (the learning loop reads these figures), HITLD-1068, 1069.

Checked: HITLD-315 (asks for the wall-clock evidence, proposed, no build), HITLD-1069 (setup time per step only).
