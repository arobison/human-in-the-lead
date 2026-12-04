---
id: HITLD-1233
title: A VS Code orchestrator session runs the HITLD loop through the launcher and learns an executor's state from the ledger and its branch, not from a message back
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c3]
---

## Done when

- An orchestrator session in VS Code starts executors only through the launcher (HITLD-1206), sends them follow-up rounds, and reads their state from the ledger, the branch and the launcher's status, with no message from child to parent.
- When the orchestrator session ends or is replaced, a new session picks the run up from the ledger and the launcher's list of sessions, and a test shows no dispatch is lost or repeated.
- The orchestrator's wake-ups while the owner is away are named as the Actions reconciler's work in a later milestone, and the item says what it does until then (it runs while the owner's VS Code session is open).
- The limits of the VS Code session (the hourly limits `chat.agentHost.agentOrchestrationLimits`) are read and the dispatch pace respects them.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The owner chose a VS Code orchestrator first. VS Code agents can create sessions and send follow-ups to them, but nothing sends a message back to the parent, so the loop has to read state instead. It serves the owner, who needs the loop to survive a replaced session.

## Notes

The decisions HITLD-1208 and HITLD-1209. Research on 2026-12-02: VS Code agents can create nested or independent sessions, inspect status and send follow-ups parent to child; a subagent returns one final result; there is no documented child-to-parent message tool (microsoft/vscode#335781); the messaging probe confirmed no such tool in the CLI. `write_agent` works parent to child. Related: HITLD-779 (a durable claim and a stateless reconciler), HITLD-746, HITLD-1206, HITLD-643.

Checked: searched work/items for orchestrator, reconciler, wake-up and VS Code. Found HITLD-779 and HITLD-746 (the durable claim and observed completion for Claude print-mode executors), HITLD-643 (the adapter design), HITLD-994 (a Claude project as the chief-of-staff chat); none builds a VS Code orchestrator. No duplicate.

Added on 2026-12-04 from the spike HITLD-1227: a VS Code executor is started from the Agents window (New Session, This Computer, a folder, isolation New Worktree) in `<repo>.worktrees/<slug>` on a branch VS Code names `agents/<slug>` (HITLD-1240). Its guard must be a user-level or plugin hook (HITLD-1238). Its end is read from the session file and the closing commit (HITLD-1239).
