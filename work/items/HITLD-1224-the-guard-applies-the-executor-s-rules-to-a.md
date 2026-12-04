---
id: HITLD-1224
title: The guard applies the executor's rules to a subagent's calls and names the parent, using the agent and parent ids in the hook payload
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- A call made by a subagent inside an executor session (the payload carries `agent_id`, `agent_type` and `parent_agent_id`) is judged by the same rules as its parent's, and a test shows a denied command is denied when a subagent makes it.
- The guard logs the subagent's agent id and its parent's id with a denial, so the ledger and the report name which agent was stopped.
- A reviewer or test-writer subagent that the orchestrator starts on purpose is told apart from an executor's own subagent by the role it is given, and a test shows each gets its own role's rules.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Copilot's `task` tool starts an in-session agent, and the guard sees its calls with a session id that is the child's, not the executor's. Rules keyed on the session id alone would stop applying to a subagent. It serves the owner, because an executor could otherwise delegate a denied action to a child.

## Notes

From the messaging probe of 2026-12-01: hook payloads of a child's calls carry `session_id` equal to the child's agent id, plus `agent_id`, `agent_type` and `parent_agent_id`; the hook sees the `task` tool as `Agent`. The parent's own calls carry only `session_id`. Related: HITLD-1212, HITLD-1215 (reviewers use a different model).

Checked: searched work/items for subagent and parent_agent_id. Found HITLD-781 (the guard identifies an executor by its claim branch), HITLD-1073 (an executor cannot act through any tool but the shell) and HITLD-868 (an identity record); none covers a Copilot subagent's identity in the guard. No duplicate.
