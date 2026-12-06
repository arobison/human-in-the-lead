---
id: HITLD-1347
title: The worktree evidence guard holds with GIT_LITERAL_PATHSPECS set, with a slash-dot or double slash in an evidence path, and with run IDs cited off the contract's form
kind: work
state: proposed
created: 2026-12-06
project: HITLD-15
constraint_of: [HITLD-404 c1]
---

## Done when

- Worktree removal's two protections (the declared evidence paths and the cited-run search) give the same result when `GIT_LITERAL_PATHSPECS` is set in the environment: the two `ls-files` calls run with that variable cleared, and a test sets it and shows a declared path and a cited run's record are still protected.
- An evidence path with a `.` segment or a doubled slash (`results/.`, `results/./x`, `results//sub`) is either normalised before it is matched or refused by the schema; the test shows the files under it are copied and none is lost silently.
- A `bench_runs` line that names two runs (`R-1251 (p95), R-1300 (p50)`), a run followed by `;`, `-` or `:` (`R-1251 (p95); R-1300`, `R-1252 - p50`, `R-1251: p95 -27%`) or a timestamp ID with colons names every run in it, as far as the contract's form allows, and each form has a test.
- The large-ignored-tree test (paths of about 3,000 bytes) skips where the file system refuses such paths (macOS, Windows) instead of failing.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The independent review of pull request 840 (HITLD-1326) called these four points nits and the owner agreed to merge with them filed as a follow-up. Each is a way the guard can silently lose the evidence it exists to keep, on an unusual setting or a report off the contract's form.

## Notes

Checked: HITLD-1326, 609 (the measurement tool's run records); no item covers these. The review's repro scripts were scratch files and are not kept. Touches the env path and its schema; owner-held (policy schema) before merge.
