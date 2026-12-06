---
id: HITLD-1318
title: The generated executor brief tells a cloud executor to push its branch and gives it an Agent-Effort value
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
constraint_of: [HITLD-404 c1]
---

## Done when

- The generated brief for a cloud executor (a session that cannot reach the orchestrator's checkout) says to push its branch with the bare `git push -u origin <branch>` once it closes, never main or another branch, and the branch is on the remote before the report is sent.
- The generated brief gives the Agent-Effort value alongside the Agent-Model value, so the closing commit carries both trailers.
- A test checks the generated brief text for both lines.
- `hitld work check` and `npm run check` pass.

## Why

The HITLD-1142 executor (dispatch D-01M922ZBWBW8GG37) closed with its branch only in its own checkout: the tier-3 brief did not tell it to push, and the merge queue cannot open a pull request for a branch that is not on the remote. It cost a no-code follow-up round (D-01M923V9XJSNZAPC) that shared the same token cap (HITLD-1076). The 1127 brief had the push line in its section 3, written by hand. The same close carried no Agent-Effort trailer because the brief gave no value.

## Notes

Owner-held: contract text if it changes the template under skills or the contract; the generator's text is code. Related: HITLD-1079 (a brief names its start point by sha from the remote), HITLD-1137 (dropped; HITLD-203 stands).

Checked: searched work/items for brief, push and Agent-Effort; HITLD-1079 covers the start point, HITLD-203 and 228 the trailers, none the push line or an effort value.

## Seen on 2026-12-06

The auto-mode permission check refused an executor's send_message to the orchestrator (HITLD-1326), and the orchestrator's own `quota declare`, `rights log` and `dispatch start` until the owner typed in its session. The repository's allow rules reach only a session with one repository, and the orchestrator has two (HITLD-1348 covers finding a finished executor from its branch).
