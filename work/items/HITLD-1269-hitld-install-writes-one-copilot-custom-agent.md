---
id: HITLD-1269
title: `hitld install` writes one Copilot custom agent per role, generated from the role definitions, with a restricted tool list
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
constraint_of: [HITLD-1221 c2]
---

## Done when

- `hitld install` writes `.github/agents/hitld-executor.agent.md`, `hitld-reviewer.agent.md` and `hitld-adversary.agent.md`, each generated from the role definitions in design 10.2 with a restricted tool list (execute, read, edit, search; no web and no agent tool), and the model is not forced (Auto and Fusion are allowed, HITLD-1215; the reviewer's model differs from the executor's, HITLD-1232).
- A test keeps the generated files matched to design 10.2, and `packaging/copilot/README.md` says what is installed.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Copilot has no role concept of its own, so the least-privilege roles of design 10.2 have to be written as custom agents, or an executor session runs with the full tool list. It serves the owner, whose roles must hold on any harness.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. Owner-held (role definitions). HITLD-1238 covers the plugin that delivers the guard; this item covers the agent files. packaging/copilot/README.md is a stub.

Checked: custom agent, .github/agents and packaging/copilot. Found HITLD-1238 (plugin-delivered guard), HITLD-643 (the adapter design) and HITLD-1215; none generates per-role agent files. No duplicate.
