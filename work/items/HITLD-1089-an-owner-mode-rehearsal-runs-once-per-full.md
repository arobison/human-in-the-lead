---
id: HITLD-1089
title: An owner-mode rehearsal runs once per full batch, not once per completion
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-189 c?]
---

## Done when

- With N completions and main unmoved, the owner-mode rehearsal runs one batch suite, not N; branches already tested on an unchanged held ref keep their fast-check results.
- The rehearsal runs when `merge.batch_max` branches wait, when no executor is due within `merge.rehearse_after_minutes`, or just before the owner is asked.
- The orchestrate skill stops saying to run `hitld merge` after every completion; an eval counts `suite_runs` for three completions and shows one.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Every `hitld merge` after a new completion re-runs the whole held batch and deletes the held ref, so N completions before the owner answers cost N batch suites.

## Notes

Owner-held. Design and findings: the Opus read of 2026-11-29 on testing defaults (the diagnosis of where one change reaches four full runs, and the thirteen default rules). Settings live in a new `tests` policy section (the owner's choice, 2026-11-29), beside `merge.*` and `flake.*`. Merge path and orchestrate skill: owner-held. rc.3. Related: HITLD-1011 (gate priority, local path), HITLD-1068, HITLD-814.

Checked: HITLD-1011 (priority of the gate over executor jobs, not how often it runs), HITLD-814 (batching on the pull-request path).
