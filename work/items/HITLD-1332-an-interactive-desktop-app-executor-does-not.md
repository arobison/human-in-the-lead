---
id: HITLD-1332
title: An interactive desktop-app executor does not stop at a workspace-trust prompt for each new worktree folder
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
source_issue: 750
---

## Done when

- Either worktrees are placed under one root the harness already trusts (documented and set by `install`), or dispatch says an interactive executor needs a trusted root and offers a headless one.
- A probe records whether trust carries down to child folders.
- `npm run check` and `hitld work check` pass.

## Why

GitHub issue 750: every dispatch to an interactive executor showed a workspace-trust prompt for its new worktree folder, so the owner had to be present at each dispatch. On main headless durable executors exist (HITLD-746, 779, 780; `dispatch.tier3_mode` defaults to headless) and `env.worktree_root` exists, but whether a trusted parent folder suppresses the prompt is unverified.

## Notes

Next release by default (the rc.2 freeze, HITLD-874); this repository runs in the cloud, so it is not a self-hosting blocker. Related: HITLD-289 and HITLD-707 (interactive sessions).

Need:
- Asked: friction: Every dispatch to an interactive executor stops at a workspace-trust prompt for its new worktree folder (GitHub issue 750)
- Need: A run does not need the owner at every dispatch.
- Who else: one data point
- Options: a trusted worktree root, or the headless mode; do nothing and answer the prompt each time; a trust-free interactive start
- Recommended: a trusted worktree root, or the headless mode (the literal request) because it meets the need with the least that was asked

Checked: trust prompt, workspace trust, trusted folder, worktree_root, interactive executor, headless; HITLD-289 and 707 do not cover the prompt.
