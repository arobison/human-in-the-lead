---
id: HITLD-1338
title: The adopt skill says install without --ref pins the checkout path, which is now true only when the project has no marketplace source yet
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
needs: [HITLD-263]
---

## Done when

- skills/adopt/SKILL.md (line 45 at the time of writing) and its plugin copy say what `hitld install` does after HITLD-263: without `--ref` or `--marketplace` it keeps a marketplace source the project already has, and writes a directory source (the checkout path) only when there is none or `--marketplace` is given.
- `npm run check` and `hitld work check` pass.

## Why

Found in the independent read of PR 831 (HITLD-263). The adopt skill still says that `hitld install` without `--ref` pins the checkout path; after HITLD-263 that holds only for a project with no marketplace source yet.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it with HITLD-263. Owner-held: skill text.

Checked: searched work/items for adopt skill and install pin; HITLD-263 changes the code and one design sentence and leaves the skill text.
