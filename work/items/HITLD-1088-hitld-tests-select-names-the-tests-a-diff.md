---
id: HITLD-1088
title: hitld tests select names the tests a diff affects, or says it cannot
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-189 c?]
---

## Done when

- `hitld tests select --base <ref> --json` returns `{mode: selected|all|unknown, targets, why}`, taking in order: the `tests.map` globs from paths to test targets; the ecosystem profile's affected-tests command; the package or area scope from the declared paths; otherwise `unknown`. A change to a top-level manifest or a `tests.shared` path selects `all`.
- The executor, `merge.fast_checks` and CI call the same command; this repository's `check:fast` becomes its profile.
- A test in three fixture layouts checks each rung of the order and the unknown answer, and that `unknown` makes executors run the package scope plus the fast tier.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Selecting the tests a change affects is the largest cut to run time once a suite is big, and it must work across languages, so it needs one generic order of sources and an honest `unknown` answer.

## Notes

Owner-held. Design and findings: the Opus read of 2026-11-29 on testing defaults (the diagnosis of where one change reaches four full runs, and the thirteen default rules). Settings live in a new `tests` policy section (the owner's choice, 2026-11-29), beside `merge.*` and `flake.*`. rc.3. Needs HITLD-1086 for the cadence rule and HITLD-1091 for the per-language commands. Related: HITLD-315, 131.

Checked: HITLD-131 (check:fast, this repository only, done), HITLD-315 (cadence, no selection command).
