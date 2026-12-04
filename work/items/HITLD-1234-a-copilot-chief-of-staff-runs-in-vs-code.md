---
id: HITLD-1234
title: A Copilot chief of staff runs in VS Code, parents the orchestrator session, and talks to the owner through the same tracker and question path
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c3]
---

## Done when

- The chief of staff skill and its commands work from a Copilot session in VS Code: it reads the tracker, files and publishes items, puts a question to the owner and records the answer, and a recorded run shows each.
- The chief of staff starts the orchestrator session and receives its summary, and a test shows it neither dispatches work items nor holds ACP processes itself (the launcher does).
- The chief of staff's own permission settings are in the plugin or repository settings the owner approves, with no auto-approval of permission requests.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The chief of staff is the owner's one conversation. For a run with no Claude session in it, that conversation has to happen in Copilot. It serves the owner, who talks only to the chief of staff.

## Notes

The decisions HITLD-1209 (placement) and HITLD-1220 (the launcher). The chief of staff has no sandbox to start (HITLD-1218). Related: HITLD-994 (a Claude Code project as the chief-of-staff chat, spike), HITLD-643, HITLD-1206.

Checked: searched work/items for chief of staff, VS Code and Copilot. Found HITLD-994 (Claude project as chat), HITLD-405 (what the chief of staff says), HITLD-643 and HITLD-642 (adapter design); none puts the chief of staff on Copilot. No duplicate.
