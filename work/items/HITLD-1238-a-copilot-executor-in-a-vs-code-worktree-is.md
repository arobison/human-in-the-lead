---
id: HITLD-1238
title: A Copilot executor in a VS Code worktree is guarded by a plugin-delivered hook, with a user-level hook as the fallback, because repository hooks do not load there
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- The guard reaches a Copilot session as an installed plugin whose hook file is in the Copilot layout (`plugin.json` and `hooks.json` at the plugin root, `${PLUGIN_ROOT}` for paths), registered under one event spelling so it runs once per call; the item shows whether HITLD's existing Claude-layout plugin (`.claude-plugin/plugin.json`, `hooks/hooks.json`) already fires in the Copilot harness or a Copilot-layout copy is needed, and a test checks the file content.
- `hitld install` (or a Copilot install command) prints the exact install step for the owner (turn on `chat.plugins.enabled`, add the plugin from its folder or register it with `chat.pluginLocations`), says that VS Code copies the plugin so a change needs a reinstall, and that the plugin appeared only after a restart in the probe.
- The user-level hook (`~/.copilot/hooks`, shown to fire in worktrees) is the fallback when a plugin cannot be installed, and the install says which of the two is in place.
- A recorded run shows the guard fires for a Bash call and a file write (both `create` and `apply_patch`) in a VS Code Agents-window worktree session, and the dispatch canary (HITLD-1225) is run in that worktree and refuses dispatch when it is not denied.
- Installing a plugin or writing a user-level file is a change outside the repository, so it is the owner's own config step; the item says exactly which setting, folder or file the owner approves.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The probes of 2026-12-03 and 04 showed that repository hooks fired in a local VS Code session but in neither of two worktree sessions, while a user-level hook fired in both. A guard delivered as a repository hook would be silently absent from every worktree executor. It serves the owner, who relies on the guard for each executor.

## Notes

From the spike HITLD-1227 (Result section). Cause not separated: a repository hook is skipped in a worktree, and the second session also had Workspace Trust turned off nominally, but the probe could not confirm the trust setting was applied, so trust is not ruled out; user-level hooks work either way. The docs say user, policy and plugin hooks run regardless of repository trust. Refines the decision HITLD-1212 (plugin and repository hooks plus a canary): for VS Code worktrees the repository hook is not enough. Owner-held (settings outside the repository). Related: HITLD-1222, HITLD-1225, HITLD-1060 (install and hook managers).

Checked: searched work/items for user-level, ~/.copilot, worktree, sessionEnd and hook. Found HITLD-1222 (reading Copilot's payload), HITLD-1225 (the canary), HITLD-1060 (hook manager detection for Claude Code installs), HITLD-1212 (the decision) and HITLD-986 (a user-level mention); none installs a user-level Copilot hook. No duplicate.

Added on 2026-12-04: the plugin probe (HITLD-1227, Addendum) showed a plugin-delivered hook runs in a worktree session where the repository hook does not, and the owner's answer HITLD-1241 put the plugin route first. The user-level route stays as the fallback.
