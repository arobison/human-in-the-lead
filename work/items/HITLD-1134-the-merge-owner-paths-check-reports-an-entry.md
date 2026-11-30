---
id: HITLD-1134
title: The merge-owner-paths check reports an entry that matches nothing at merge time and CI, and flags a positive entry a later ! entry cancels
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-404 c2]
---

## Done when

- The check that reports a `merge.owner_paths` entry matching no file (`unmatchedOwnerPaths`) also runs at merge time and in CI, not only when `hitld check policy` is invoked, and does not skip silently outside a git repository.
- A positive entry that a later `!` entry cancels completely is reported.
- A test covers a never-matching entry, a cancelled entry and a run outside a git repository. `npm run check` and `hitld work check` pass.

## Why

Found in the review of the HITLD-1053 pull request (2026-11-29): a mistyped owner path silently protects nothing until someone runs the policy check by hand.

## Notes

Owner-held: merge path. Related: HITLD-1053.

Checked: searched work/items for matches nothing, check policy and unmatchedOwnerPaths; only HITLD-1053 (the item that added the check) covers it, and it left these two gaps.

Moved on 2026-11-30 from HITLD-67 to HITLD-404 c2 by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
