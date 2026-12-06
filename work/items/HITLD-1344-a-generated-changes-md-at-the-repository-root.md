---
id: HITLD-1344
title: A generated CHANGES.md at the repository root lists each release's notes for people reading the repository
kind: work
state: planned
created: 2026-12-06
project: HITLD-15
constraint_of: [HITLD-67 c1]
---

## Done when

- `CHANGES.md` at the repository root lists every release, newest first: the tag, the date, the bump and that release's `## Notes` as written in its record under `work/releases/`, each line keeping its item ID and any credit. Pre-releases are listed under their own tags. It carries a one-line header saying it is generated and from what.
- It is generated, not written by hand: `hitld release make` writes it in the same release pull request as the release record, so the file and the record cannot disagree, and a command regenerates it from the records alone (it reads only; the records are the source).
- `npm run check` fails when the committed `CHANGES.md` differs from what the records produce, so a hand edit or a missed regeneration is caught before merge.
- The file's first section is v0.1.0-rc.1, taken from `work/releases/v0.1.0-rc.1.md`; v0.1.0-rc.2 is added by the rc.2 release pull request.
- Design part 16.5 (release mechanics) and the README's "Releases" line say where the changelog lives; the release record stays the source, and the GitHub release body and the tag message stay the same text.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The owner asked on 2026-12-06, while preparing rc.2, whether the repository has a changelog for people reading it. It does not: the notes exist only inside `work/releases/<tag>.md`, in the tag message and in the draft release, so a person on the repository's front page finds none. Design part 2.7 and part 16 already say the changelog is generated from the repository's own item files; this item gives it a file a person finds. The owner answered "yes, a generated CHANGES.md for humans looking at the repo".

## Notes

Need:
- Asked: a changelog a person can read in the repository, as rc.2 is prepared.
- Need: a person looking at the repository sees what changed in each release without reading tracker files.
- Who else: every consumer deciding whether to upgrade; `hitld upgrade plan` already serves an installed project.
- Options: a hand-written CHANGES.md (drifts from the records); a generated file in the release pull request (chosen); only the GitHub release page (not in the repository).
- Recommended: the generated file, because it adds no second source.

Checked: HITLD-742, HITLD-1193, HITLD-1195 (README), HITLD-110 (upgrade plan reads the records), design 02-loops 2.7 and 16-packaging; no item builds a changelog file. Touches the release path: owner-held, needs the owner's yes before merge.
