---
id: HITLD-1288
title: The feedback publish refusal for a missing private term list gives its fix once
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The refusal in `core/lib/feedback/publish.mjs` (about lines 448 to 452) says how to fix it once: it no longer adds 'Pull the private store where this device can open it...' after the warning from `private-terms.mjs` that already ends 'Check again where the store is before anything is published', and a test pins the text.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The refusal says the same thing twice, which reads as a bug. It serves the person publishing feedback.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), out of the independent review recorded in the scratchpad file named in each Notes. A cosmetic finding of the re-review of the pull request for HITLD-187, still on main. Next release by default (the rc.2 freeze, HITLD-874).

Checked: feedback publish, private-list-invalid text. Found HITLD-187, HITLD-660 and HITLD-717; none fixes the duplicated refusal text. No duplicate.
