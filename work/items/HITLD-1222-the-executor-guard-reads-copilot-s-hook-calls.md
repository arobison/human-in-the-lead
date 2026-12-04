---
id: HITLD-1222
title: "The executor guard reads Copilot's hook calls: it maps the payload fields to the rules it already applies and denies by exit code or JSON"
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- A Copilot `preToolUse` call reaches the guard and is judged by the same role rules as a Claude Code call: the payload's snake_case fields (`tool_name`, `tool_input`, `session_id`, `cwd`), a Bash call's `tool_input.command`, and a Write call's `tool_input.path` and `file_text` (not `file_path` and `content`) are mapped, and an Edit payload is mapped once one has been recorded from the real CLI.
- A denial is delivered in a form Copilot honours (exit code 2, or the nested or top-level `permissionDecision` JSON, all three shown to work in the probes), and a test runs each shape against a stub.
- A file write by the `apply_patch` tool is judged too: its `toolArgs` is a patch string (`*** Begin Patch`, `*** Add File: <path>`, `*** Update File: <path>`, `*** Delete File: <path>`), and the guard reads each path in it, resolves it against the session's `cwd`, and denies the call when any path is outside what the role may write; a test covers a patch that adds, updates, deletes and moves files, and a path written with `..`.
- A call whose payload the guard cannot read is denied, not allowed, with the reason logged.
- The guard registers one event spelling (camelCase or PascalCase), because VS Code ran a hook once for each spelling registered and it would otherwise run twice per call; the two spellings carry the same data under different field names (`toolName` and `toolArgs`, or `tool_name` and `tool_input`), and a test reads each.
- Recorded payloads from the real CLI (Bash, Write, Edit, a subagent call) are kept as test fixtures, so a Copilot update that changes a field fails a test.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The guard is the enforcement for every executor, and today it reads Claude Code's payload. The probes showed Copilot names the same tools in the Claude style but names their fields differently, so a guard that reads `file_path` would see no path in a Copilot Write and could let it through. It serves the owner, whose rules must hold on any harness.

## Notes

From the probes of 2026-12-01 and 02 on Copilot CLI 1.0.118: payload keys are snake_case, `tool_name` is Claude-style (Bash, Write) while the CLI's own list is lowercase, Write carries `path` and `file_text`, and the Edit payload was not seen. The decision HITLD-1212 puts the guard in the plugin and repository hooks. Related: HITLD-643, HITLD-1147 (role rules for file tools), HITLD-1003.

Checked: searched work/items for guard, hook, adapter, payload and Copilot. Found HITLD-643 (adapter design), HITLD-1147 (file-tool role rules for Claude Code), HITLD-1003 and HITLD-1078 (guard fixes for Claude Code) and HITLD-1060 (hook manager detection); none maps Copilot's payload. No duplicate.

Added on 2026-12-04 from the spike HITLD-1227: in VS Code the payload also comes in two spellings (see the second done-when line), and repository hooks did not load in worktree sessions, which HITLD-1238 handles.

Added on 2026-12-04 (plugin probe, HITLD-1227 Addendum): which tool writes a file depends on the model Auto picks (`create` with `path` and `file_text` for one model, `apply_patch` with a patch string for another), so the path check cannot rest on one tool name.

## Added on 2026-12-04 (probe notes, scratchpad sweep HITLD-1253)

- A child (subagent) session gets its own session id in `COPILOT_AGENT_SESSION_ID`; the guard can use it to tell a subagent's call from the parent's.
