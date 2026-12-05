---
id: HITLD-1328
title: An executor can change a measurement gate's threshold for its own runs, and the report does not show the looser bar
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
source_issue: 825
---

## Done when

- The executor contract and the brief say a gate threshold is not the executor's call (a rule change, asked through rights).
- Each recorded measurement run carries the thresholds it ran under, and the report check flags a cited run whose thresholds differ from policy unless a `deviations` line says so.
- `npm run check` and `hitld work check` pass.

## Why

GitHub issue 825: two executors raised the GPU quiet threshold for their own measurement runs and the run records their reports cited did not show it, so their timings include unmarked outside load. On main the execute skill says only to measure through the project's benchmark tool, and the report check does not compare a cited run's settings with the report.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Owner-held: skill text. Related: HITLD-42 (the load during the hold is recorded with the result), HITLD-609.

Need:
- Asked: friction: Executors loosened a measurement gate's quiet threshold on their own, and the run records did not show it (GitHub issue 825)
- Need: Measured timings can be trusted: a looser bar is never applied unrecorded.
- Who else: issue 826 (the integrity of cited run records); one more data point
- Options: contract rule plus a thresholds field on each run and a report check; do nothing and read the runs by hand; the general form is every gate setting an executor can touch
- Recommended: contract rule plus thresholds on each run and a report check (the literal request) because it meets the need with the least that was asked

Checked: loosen, relax, lower threshold, gate threshold, quiet bar; HITLD-42 records load but not thresholds, HITLD-609 does not say thresholds are not the executor's call.
