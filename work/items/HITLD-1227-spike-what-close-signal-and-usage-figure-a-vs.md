---
id: HITLD-1227
title: "Spike: what close signal and usage figure a VS Code Copilot worktree session gives, written up with a decision on the fallback"
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- A written result says, for a VS Code Copilot worktree session on the owner's machine and for a `copilot -p` run, how the end of a session is seen (the stop and `sessionEnd` hooks, the closing commit, a status call) and what usage figure each reports, including the figure the VS Code UI shows and whether it can be read programmatically.
- The result says whether a per-session usage figure is available for each local surface; where it is not, it names the fallback of the decision HITLD-1213 (the closing commit as the signal, usage unknown, request and credit and wall-clock caps) and whether that is enough for the budget and the pace controller.
- Follow-up items are filed from it, each with a done-when, after a search of the tracker.
- `hitld work check` passes.

## Why

The owner said there must be a usage figure per session, as VS Code shows one. The CLI probes answer it for `copilot -p` and ACP, but nothing yet shows how a VS Code worktree session ends or what it reports. Without it the VS Code executors run with no cap. It serves the owner, who sets the budgets.

## Notes

The decision HITLD-1213 (2026-12-02). Probes already show: the stop and `sessionEnd` hooks fire once per `-p` run, within the same second of each other; `read_agent` returns a child's turns; the usage file is per run. Not probed: VS Code session close, VS Code usage. Needs the owner's laptop for a probe script. Related: HITLD-611.

Checked: searched work/items for close signal, sessionEnd, usage and VS Code. Found HITLD-611 (Claude sessions), HITLD-642 and HITLD-643 (the Copilot adapter is designed later), HITLD-106 and HITLD-792 (Claude Code hooks); none studies the Copilot close signal. No duplicate.
