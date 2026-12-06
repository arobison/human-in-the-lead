---
id: HITLD-1340
title: The install check of a kept marketplace source reads its marketplace.json, resolves a relative path in the hint, names a missing path, and redacts credentials when it quotes a malformed entry
kind: work
state: proposed
created: 2026-12-06
project: HITLD-15
needs: [HITLD-263]
---

## Done when

- `hitld install` treats a kept directory source as a marketplace checkout only when its `.claude-plugin/marketplace.json` exists and parses; otherwise it warns and leaves the `marketplace add` line out of `next`.
- A relative directory path prints resolved against the project root in the `marketplace add` hint.
- A directory source with no `path` is reported as such, not as "names undefined".
- When install quotes a malformed entry in a warning, it redacts the userinfo of any URL in it.
- A test covers each of the four.
- `npm run check` and `hitld work check` pass.

## Why

Low-severity findings of the independent read of PR 831 (HITLD-263, round 2): the check is presence-only, so an invalid marketplace.json passes and still gets the add hint; a relative path is printed as written and works only from the project root; a directory source with no `path` reads "names undefined"; and the quoted old entry can echo credentials from a URL (they were already in the committed settings file, so this is exposure, not a leak). One more gap: the malformed-entry test runs only with `--marketplace`, so `{}` with no flags is untested.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Owner-held: install. Add a test for `{}` with no flags too.

Checked: searched work/items for install marketplace check and redact; HITLD-263 covers the kept source and the two warnings, not these four.
