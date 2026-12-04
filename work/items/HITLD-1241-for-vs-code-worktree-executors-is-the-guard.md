---
id: HITLD-1241
title: For VS Code worktree executors, is the guard delivered as a user-level hook, or is the plugin-hook route probed first
kind: decision
state: done
created: 2026-12-04
project: HITLD-15
decider: owner
answer: "B. Probe the plugin-hook route first: Hold the user-level route until a plugin hook is tested in a worktree. Costs another probe run on the owner's laptop and delays the VS Code executors."
answered_at: 2026-12-04T04:18:28.971Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-1227, HITLD-1212]
---

## Question

For VS Code worktree executors, may HITLD deliver its guard as a user-level hook file in ~/.copilot/hooks, or should the plugin-hook route be probed first?

The probes of 2026-12-03 and 04 showed that repository hooks did not load in VS Code worktree sessions (VS Code itself later labelled them Won't run) and that a user-level hook did. The docs say hooks from an installed plugin also run regardless of repository trust, but no probe had tried a plugin in a worktree. Writing either is a change to the owner's machine outside the repository.

Reversibility: two-way.

## Options and recommendation

- A. Yes: user-level hook, with the canary in the worktree: HITLD-1238 builds an install step that writes the guard to ~/.copilot/hooks under one event spelling, and the dispatch canary (HITLD-1225) must pass inside the worktree before any dispatch.
- B. Probe the plugin-hook route first: Hold the user-level route until a plugin hook is tested in a worktree. Costs another probe run on the owner's laptop and delays the VS Code executors.
- C. No worktrees: executors use the folder or copilot -p: Skip VS Code worktree sessions for executors for now; use the open-folder session or headless copilot -p. Loses VS Code worktree isolation.

Recommended: Yes: user-level hook, with the canary in the worktree. It was the one route shown to fire in a worktree; the plugin route was untested.

## Answer

Recorded in the front matter once answered.
