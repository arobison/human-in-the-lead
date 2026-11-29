---
id: HITLD-1138
title: The one full run an executor does means the full suite only when the selection needs it
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Only when the selection needs it (as written): The end run is the affected-selection run; the full suite runs only when the selection says it needs it, and a passing `all` run counts as the one full run. The release note says so."
answered_at: 2026-11-29T06:05:10.685Z
answered_via: question-tool
answered_by: owner
---

## Question

In the executor test cadence (HITLD-1086), what does the one full `npm run check` at the end mean?

HITLD-1086 sets the cadence: targeted tests while iterating, one full check at the end. The fast check selects the affected tests and falls back to the full suite when the selection says so.

Reversibility: two-way.

## Options and recommendation

- A. Only when the selection needs it (as written): The end run is the affected-selection run; the full suite runs only when the selection says it needs it, and a passing `all` run counts as the one full run. The release note says so.
- B. Always the full suite: Every executor runs the whole suite once at the end, whatever the selection says.

Recommended: Only when the selection needs it (as written). Same meaning both ways in the text; it keeps the end run cheap without losing the full run when the change reaches wide.

## Answer

Recorded in the front matter once answered.
