---
id: HITLD-1239
title: Dispatch reconcile reads a Copilot executor's end from its session-state record (session.shutdown) as well as the closing commit, and treats the sessionEnd hook as a hint
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- For a dispatch run on Copilot, reconcile finds the session's `~/.copilot/session-state/<id>/events.jsonl` (the session id is the one the launcher set or the hook payload carries) and reads its `session.shutdown` record: shutdown seen, final credits, premium requests, token details by type, model, code changes.
- The closing commit stays the authoritative end; a shutdown record with no closing commit is reported as an executor that stopped without closing, and a test shows it.
- The `sessionEnd` hook is recorded as a hint only: on a local VS Code session it fired at the end of every turn (reason `complete`), on a worktree session once after the last turn (reason `user_exit`), so it never closes a dispatch by itself.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The spike HITLD-1227 found two different end signals on Copilot: a hook that fires per turn on one surface and once at the end on another, and a final record in the session file that has the usage totals. A reconcile that trusted the hook would close dispatches early or never. It serves the owner, who pays by the usage figure and needs an honest end.

## Notes

From the spike HITLD-1227 (Result section). Hook timings on the owner's laptop: local session agentStop and sessionEnd 40 ms apart at the end of a turn; worktree sessions sessionEnd 40 to 80 s after agentStop with reason user_exit, followed within 20 ms by `session.shutdown`. What triggers the worktree sessionEnd (Mark as Done, reload, navigating away) is not separated. Related: HITLD-746 and HITLD-1124 (completion observed for Claude print-mode executors), HITLD-1082 (dispatch status), HITLD-1226 (the usage mapping), HITLD-1213 (the decision: closing commit is the fallback signal).

Checked: searched work/items for sessionEnd, session end, close signal and reconcile. Found HITLD-746, 1124 and 1149 (completion and reconcile for Claude executors), HITLD-1082 (dispatch status), HITLD-1227 (the spike); none reads Copilot's session file. No duplicate.
