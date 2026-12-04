---
id: HITLD-1236
title: A GitHub Actions reconciler does a Copilot-run project's unattended wake-ups, in the milestone after rc.3
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
---

## Done when

- A workflow in the project's repository runs on a schedule and on events, reads the ledger and the tracker, and does only what the stateless reconciler does (HITLD-779): it observes branches and reports, claims nothing and merges nothing.
- It runs under a public clearance (the decision HITLD-1210) and its permissions are the least the job needs, and a test or a recorded run shows it cannot read above public.
- It starts or wakes a Copilot orchestrator session only through the launcher's interface, and a run with the owner's laptop closed is recorded.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

A VS Code orchestrator only works while the owner's session is open. Unattended wake-ups need something that runs on its own. It serves the owner, who wants the work to continue overnight.

## Notes

The decision HITLD-1208: the orchestrator is a VS Code session first and the reconciler is the unattended piece in the milestone after rc.3. Not set under a milestone, because that milestone does not exist yet; the owner places it. Related: HITLD-779, HITLD-746, HITLD-1207.

Checked: searched work/items for reconciler, unattended and Actions. Found HITLD-779 and HITLD-746 (the stateless reconciler and observed completion for Claude executors, done), HITLD-540 (stay in the harness, the control plane is later) and HITLD-541 (above the harness, a study); none builds an Actions reconciler. No duplicate.
