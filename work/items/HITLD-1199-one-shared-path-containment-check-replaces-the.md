---
id: HITLD-1199
title: One shared path-containment check replaces the startsWith-dot-dot idiom in the store, tasks, report output and settings code
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
---

## Done when



- One shared helper decides whether a path is inside a directory, treating a path as outside only when the relative path is `..`, starts with `..` plus a separator, or is absolute. It resolves symlinks in the parent directory.
- The containment checks in core/lib/store/store.mjs, core/lib/env/tasks.mjs, report-output.mjs, core/lib/settings/layers.mjs, migrate.mjs and files.mjs use it. A test shows a file name that starts with two dots counts as inside.
- Plugin copies stay identical.

## Notes

From the independent review of PR 760 (HITLD-938), where `--key-file ..k.key` passed an "inside the checkout" guard that used `startsWith('..')`; the same idiom was seen in the six places above. That PR fixes its own copy; this item does the rest. The line numbers were seen on branch fd177638 and may have moved.

Checked: searched the tracker for "isInside" and "startsWith" on 2026-11-30. HITLD-1030 is a nit clean-up of other PRs and does not cover this.
