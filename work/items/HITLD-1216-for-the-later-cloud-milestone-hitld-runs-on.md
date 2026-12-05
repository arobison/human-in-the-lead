---
id: HITLD-1216
title: "For the later cloud milestone: hitld runs on cloud executors by shell, fetched at a pinned version by a default-branch sessionStart hook with the guard refusing until it is present, and dispatch is by REST issue assignment; the MCP server (HITLD-54) comes later"
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "A. Shell, fetched at a pinned version, REST issue assignment: hitld is fetched by a sessionStart hook on the default branch; the guard refuses until it is present; the cloud agent is dispatched by assigning an issue through the REST API; MCP comes in a later release."
answered_at: 2026-12-02T04:28:34.418Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

How does hitld reach a Copilot cloud executor, and how is it dispatched?

A cloud session has no plugin install step and no MCP server of ours. Direction only; cloud executors are out of rc.3. HITLD-70 c3 names the MCP server for the Copilot cloud profile and is rewritten under this decision (owner-held).

Reversibility: two-way.

## Options and recommendation

- A. Shell, fetched at a pinned version, REST issue assignment: hitld is fetched by a sessionStart hook on the default branch; the guard refuses until it is present; the cloud agent is dispatched by assigning an issue through the REST API; MCP comes in a later release.
- B. MCP server first: Build `hitld mcp` (HITLD-54) before any cloud executor runs.

Recommended: Shell, fetched at a pinned version, REST issue assignment. Smallest thing that works; MCP is a larger build.

## Answer

Recorded in the front matter once answered.
