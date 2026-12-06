---
id: HITLD-1345
title: "The README states the release it ships with: the status line, the built-today list and the install pins say v0.1.0-rc.2"
kind: work
state: planned
created: 2026-12-06
project: HITLD-15
needs: [HITLD-1344]
constraint_of: [HITLD-67 c1]
---

## Done when

- README.md's status line and its "What is built today" bullets name v0.1.0-rc.2 as the current pre-release and say what it adds over rc.1: this repository runs on HITLd itself (milestone HITLD-67), the quota probe, the worktree and install fixes. They say the owner is still the only person who answers decisions.
- The install block's v0.1.0-rc.1 pins (the tag, the tarball URL and `--ref`) are not changed here: they move in the release pull request, which HITLD-137 lists, so the instructions never point at a release that is not there.
- The "Status and roadmap" paragraph describes rc.2 and what follows it; it keeps the built part honest, as HITLD-1193 required.
- Every link in the changed text resolves, `hitld publish check` passes on the changed text, and `npm run check` passes.

## Why

The README still says v0.1.0-rc.1 is the current release in its status line, its built-today list, its install block and its roadmap paragraph. The owner said on 2026-12-06 that the README must be updated for rc.2.

## Notes

Checked: HITLD-742, 1191, 1192, 1193, 1195 (all done; the vision text stays as approved) and HITLD-1196 (proposed, the roles section; a separate fix, not folded in). The text after the pins is public and product-claiming: owner-held, needs the owner's yes before merge. Needs the CHANGES.md item (HITLD-1344) so the README can point at it.
