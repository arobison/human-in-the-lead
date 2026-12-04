---
id: HITLD-901
title: The release packages design text and the code agree, with the owner deciding each row where they differ
kind: work
state: planned
created: 2026-11-22
project: HITLD-15
constraint_of: [HITLD-67 c2]
---

## Why

Design 03 (release trains) and part 16.5, as the curator wrote them in PR 521, and the code from PR 527 disagree: the version key (`version_from` vs `version_source`, JSON files only), default channels (`rc` alone vs `alpha, beta, rc`), the record path and field names, how a dependency's pin is read, the train and migration commands (`--item` vs `--train`; `work migrate` vs `release migrate --apply`), a migration step that adds `package: main` to milestones and release items, and a derived `packages` field. The design still reads 'decided, not built'. Groups and trains are also refused on the release pull-request path, so 'one owner approval' works only for a person at a terminal who can push tags.

## Done when

- For each row that differs, the owner decides whether the design or the code changes, one at a time, and each choice is a decision.
- The design text and the code then agree, and the design says what is built.
- The release pull-request path either supports groups and trains or the design says it does not.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Notes

From the Fable independent read of the delegated merges (2026-11-22), finding R3; decision HITLD-897. Joins Consumer live (HITLD-67) clause c2 as a recorded exception to the freeze: it is a defect in the release path rc.2 depends on, and it should land before the owner applies `release migrate` (HITLD-854).

## Owner decisions recorded 2026-11-29

- Row 2: the default channels are alpha, beta, rc, and a project may declare others (HITLD-1107).
- Row 3: a record is named by version, `work/releases/<package>/<version>.md` (HITLD-1108).
- Row 6: the package argument is optional when one package is declared (HITLD-1109).
- Row 8: groups and trains stay terminal-only for now, documented as an interim; the build for the pull-request path is HITLD-1120, ordered before any project ships two packages (HITLD-1110).
- Rows 1, 4, 5, 7, 9: the design text changes to match the code (`version_source` as built until HITLD-912/922 move it into the profile; `--train` and `release migrate`; `packages` and per-package `released_in` marked decided, not built, with HITLD-1119 for the read API).
- Row 10: handled by procedure (HITLD-854); an optional warning is HITLD-1118.

What remains is the design PR from the curator executor, one design PR for design parts 3, 16 and 22 (D03, D16.2, D16.5, D22:378), merged only with the owner's own yes.

Checked: searched work/items for the same rows; HITLD-759, 762, 898 and 912 are done and are not reopened.
