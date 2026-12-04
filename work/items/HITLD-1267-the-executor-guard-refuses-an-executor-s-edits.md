---
id: HITLD-1267
title: The executor guard refuses an executor's edits to Copilot's hook, agent and plugin files
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- The guard refuses an executor's write, edit, create or apply_patch call, and a shell command, that changes `.github/hooks/**`, `.github/copilot/settings*.json`, `.github/agents/**`, the installed plugin copy (`~/.copilot/installed-plugins/`) or `~/.copilot/hooks`, and a test shows each path and each way of writing it refused.
- The refusal names the rule and the file, and a read of those files is still allowed.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

HITLD-857 stops an executor from editing Claude's hook settings and the plugin copy. On Copilot the same files live elsewhere, and an executor that could edit its own hook file could turn its guard off. It serves the owner, whose guard must hold on any harness.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. Owner-held (guard). Builds on HITLD-1222 (the guard reads Copilot's hook calls, including apply_patch) and extends HITLD-857 to Copilot.

Checked: hook settings, .github/hooks, .github/agents and plugin copy. Found HITLD-857 (Claude's hook settings and plugin copy), HITLD-1222 and HITLD-1238; none refuses edits to Copilot's own hook, agent and plugin files. No duplicate.
