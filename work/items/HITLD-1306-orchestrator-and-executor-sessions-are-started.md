---
id: HITLD-1306
title: Orchestrator and executor sessions are started with the project repository and its private store repository attached
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
---

## Done when

- The chief of staff skill says an orchestrator or executor session is started with the project repository and its private store repository both attached, and the create-session brief template names both.
- `hitld check` or the orchestrator's first step says what to do when the store repository is not attached (the add_repo call), and a test shows the message.
- `hitld work check` passes.

## Why

orch-24 started without the private store repository attached (repository-not-attached) and attached it itself with add_repo. Also seen: SendMessage to the chief of staff session was refused with HTTP 401 where the claude-code-remote send_message worked; HITLD-1295 covers the address forms.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Suggested by orch-24. Related: HITLD-1295, HITLD-1151.

Checked: searched work/items for repository-not-attached, both repositories and store repository; HITLD-1151 is about permission rules after an owner-typed attach, not about starting sessions with both attached.
