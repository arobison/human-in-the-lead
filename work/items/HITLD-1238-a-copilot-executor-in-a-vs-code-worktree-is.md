---
id: HITLD-1238
title: A Copilot executor in a VS Code worktree is guarded by a user-level hook (or a plugin hook), because repository hooks did not load there
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- `hitld install` (or a Copilot install command) writes the guard's hook file to the user-level Copilot hook folder (`~/.copilot/hooks`), registered under one event spelling so it runs once per call, and says what it wrote and where; a test shows the file content and that a second install changes nothing.
- A recorded run shows the guard fires for a Bash call and a Write call in a VS Code Agents-window worktree session, and the dispatch canary (HITLD-1225) is run in that worktree and refuses dispatch when it is not denied.
- The item records whether a plugin-delivered hook also fires in a worktree session (not yet probed), and which of the two the install uses by default.
- The user-level file is outside the repository, so writing it is the owner's own config step; the item says exactly which file and line the owner approves.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The probes of 2026-12-03 and 04 showed that repository hooks fired in a local VS Code session but in neither of two worktree sessions, while a user-level hook fired in both. A guard delivered as a repository hook would be silently absent from every worktree executor. It serves the owner, who relies on the guard for each executor.

## Notes

From the spike HITLD-1227 (Result section). Cause not separated: a repository hook is skipped in a worktree, and the second session also had Workspace Trust turned off nominally, but the probe could not confirm the trust setting was applied, so trust is not ruled out; user-level hooks work either way. The docs say user, policy and plugin hooks run regardless of repository trust. Refines the decision HITLD-1212 (plugin and repository hooks plus a canary): for VS Code worktrees the repository hook is not enough. Owner-held (settings outside the repository). Related: HITLD-1222, HITLD-1225, HITLD-1060 (install and hook managers).

Checked: searched work/items for user-level, ~/.copilot, worktree, sessionEnd and hook. Found HITLD-1222 (reading Copilot's payload), HITLD-1225 (the canary), HITLD-1060 (hook manager detection for Claude Code installs), HITLD-1212 (the decision) and HITLD-986 (a user-level mention); none installs a user-level Copilot hook. No duplicate.
