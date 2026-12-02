---
id: HITLD-1231
title: Every tool call a Copilot executor makes is written to an audit log the executor cannot change, with its session, agent and dispatch identity
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c2]
---

## Done when

- The guard appends each call it judges (tool, a bounded form of its input, decision, time, session id, agent id, parent agent id, dispatch id) to a log outside the executor's reach, and a test shows the executor cannot write or delete it.
- A command that reaches a network host is logged with the host; the log says how it is read and how long it is kept.
- A bounded size and a redaction rule keep secrets and file contents out of the log, and a test shows a token in a command is not stored.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

With no sandbox on the chief of staff and an interim rule on executors, the owner's check after the fact is the log. It is the one prompt-injection defence rc.3 takes. It serves the owner, who needs to see what an executor did.

## Notes

The decision HITLD-1218 (2026-12-02): the chief of staff has no sandbox to start, the sandbox outbox is logged, and rc.3 takes only the audit log from the four planned defences. Related: HITLD-959 (the other three are walk-through items there), HITLD-1082.

Checked: searched work/items for audit log, tool call log and egress. Found none with an audit log of tool calls; HITLD-959 (the planned walk-through) and HITLD-1082 (dispatch status) are the nearest. No duplicate.
