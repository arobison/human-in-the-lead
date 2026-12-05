---
id: HITLD-1316
title: The PR 799 comments call an equality check an invariant it does not enforce, and its property test is a fixed case list
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
constraint_of: [HITLD-404 c2]
---

## Done when

- The comments and docstrings in `core/lib/merge/owner.mjs` and `queue.mjs`, and the HITLD-1127 pull request text, say what the landing-files comparison does: it detects a difference between two listings, it adds no protection of its own, and the real protection is the final judgment on base..final before the fast-forward.
- `core/test/merge-owner-local-answers.test.mjs` names its shape list as a case table, or the test generates its shapes from a seeded source.
- `hitld work check` passes.

## Why

The independent read of PR 799 at head 39c5a65a found that the two listings run the same command, so they can differ only when the buffer limits differ, and that the test called a property test is 10 hand-written shapes against 3 spellings with no random source.

## Notes

Fold into HITLD-1314's rework if that touches the same lines; file kept so the wording is not lost. Checked: searched work/items for invariant and property test; none covers PR 799's wording.
