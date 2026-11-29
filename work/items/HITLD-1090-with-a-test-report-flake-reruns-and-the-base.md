---
id: HITLD-1090
title: With a test report, flake reruns and the base comparison run only the failing tests
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-189 c?]
---

## Done when

- `flake.rerun_command` exists; with a test report (`$HITLD_TEST_REPORT`), `merge.flake_reruns` and `flake.compare_runs` rerun only the failing test IDs, on the base and on the candidate.
- With no report, the comparison falls back to the whole suite with `compare_runs` capped at 3, and the digest says why.
- A fixture flake costs reruns of one test, not about 22 full suites.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

One failing suite today costs one rerun plus 10 whole-suite runs on each side of the base comparison, plus bisection probes, up to about 22 full runs for one flake.

## Notes

Owner-held. Design and findings: the Opus read of 2026-11-29 on testing defaults (the diagnosis of where one change reaches four full runs, and the thirteen default rules). Settings live in a new `tests` policy section (the owner's choice, 2026-11-29), beside `merge.*` and `flake.*`. Needs HITLD-926 (result files name the failing tests). Merge path and flake schema: owner-held. The default of 10 per side was decided in part 22 and stays for per-test reruns. rc.3. Related: HITLD-21 (flaky handling, done), 926.

Checked: HITLD-21 (reruns and comparison, whole suite), HITLD-926 (names the failing tests only).
