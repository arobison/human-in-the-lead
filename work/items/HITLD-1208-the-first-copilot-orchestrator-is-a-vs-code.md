---
id: HITLD-1208
title: The first Copilot orchestrator is a VS Code session; the Actions reconciler for unattended work comes in the milestone after rc.3
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "B. The VS Code orchestrator session first: A VS Code session runs the orchestrator loop through the launcher; the Actions reconciler is the unattended piece in the milestone after rc.3."
answered_at: 2026-12-02T04:27:51.101Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

Which orchestrator comes first on Copilot: a VS Code session or a GitHub Actions reconciler?

VS Code agents can create nested sessions, inspect their status and send follow-ups from parent to child; there is no documented child-to-parent message tool (microsoft/vscode#335781). A reconciler in Actions runs unattended but is a different build. The probe of 2026-12-02 showed `write_agent` works parent to child and ACP lets a second controller load and prompt a live session.

Reversibility: two-way.

## Options and recommendation

- A. The Actions reconciler first: An Actions-based reconciler does wake-ups and dispatch first; the VS Code orchestrator follows.
- B. The VS Code orchestrator session first: A VS Code session runs the orchestrator loop through the launcher; the Actions reconciler is the unattended piece in the milestone after rc.3.

Recommended: The Actions reconciler first. It runs unattended and the owner's wake-ups survive a closed laptop.

## Answer

Recorded in the front matter once answered.
