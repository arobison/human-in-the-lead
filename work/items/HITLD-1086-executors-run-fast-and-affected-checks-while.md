---
id: HITLD-1086
title: "Executors run fast and affected checks while working and the full suite at most once per round: the brief, the execute skill, the contract and Done-when wording say so"
kind: work
state: done
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-189 c?]
claimed_by: D-01M8JVNDR7KP406X
release_note: "The executor contract, the brief, the execute skill and CONTRIBUTING give one test cadence: the fast checks and the tests the diff touches while working, and the full check at most once per dispatch round, after the last code change, only when the fast check's selection says all or unknown or a Done-when line names it. A passing `npm run check:fast` whose selection is all counts as that one full run, with `npm run format:check`; item writers never name the full check in a Done-when line, and an executor that meets one handles it with that one run, at the end. `check:fast --list` prints `all`. `hitld work check` warns on an item created from 2026-11-30 whose Done when names `npm run check` (rule `full-check-done-when`)."
---

## Done when

- The brief for every dispatch (`core/lib/dispatch/brief.mjs`) tells the executor the cadence: while working, run the fast checks and the tests the diff touches; run the full suite at most once per dispatch round, only when the selection says all or unknown; report what it ran and how long it took.
- The execute skill and `templates/AGENTS.contract.md` say the same; `CONTRIBUTING.md` calls the full check the gate before a merge, not before every push or report.
- The item-writing rule in the chief of staff and curate skills says a Done-when names the merge checks, not `npm run check`; `hitld work check` warns on a new Done-when line that names the full command.
- A test or eval checks that a generated brief carries the cadence text and that the warning fires on a new item.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

HITLD gives executors no test cadence. The brief points at the item's Done-when, about 412 items end with the full check, and CONTRIBUTING calls it the gate before a report, so executors run the full suite, usually more than once per change; CI and the merge queue then run it again.

## Notes

Owner-held. Design and findings: the Opus read of 2026-11-29 on testing defaults (the diagnosis of where one change reaches four full runs, and the thirteen default rules). Settings live in a new `tests` policy section (the owner's choice, 2026-11-29), beside `merge.*` and `flake.*`. Skill, contract and brief wording: the owner's own yes at merge. Text only, no schema or policy change, so it is the one piece that cuts executor runs now: rc.2, as the owner decided on 2026-11-29. The first build of HITLD-315, split out of it. History is left as written: only new items change wording. Related: HITLD-315, 1087, 1088.

Checked: HITLD-315 (the design this is split from), HITLD-131 (check:fast, done), HITLD-1085 rule applied by hand.
