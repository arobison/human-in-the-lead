---
id: HITLD-1220
title: A hitld launcher owns the Copilot sessions over ACP; it never auto-approves a permission request, and the chief of staff and orchestrator start executors only through it
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "B. A hitld launcher owns them: A launcher owns the ACP processes; it never auto-approves a permission request; the chief of staff and orchestrator start and message executors only through it; the chief of staff does not dispatch work items, the orchestrator does."
answered_at: 2026-12-02T04:28:55.663Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

Who starts and messages Copilot executor sessions over ACP?

ACP (`copilot --acp`) lets a controller start a session, send follow-up prompts that keep context, list sessions and load a live one, with per-prompt usage. A controller that auto-approves permission requests would defeat the guard; the classifier already refused a related pattern.

Reversibility: two-way.

## Options and recommendation

- A. The chief of staff holds the ACP processes: Sessions are started and messaged from the chief of staff's own session.
- B. A hitld launcher owns them: A launcher owns the ACP processes; it never auto-approves a permission request; the chief of staff and orchestrator start and message executors only through it; the chief of staff does not dispatch work items, the orchestrator does.

Recommended: A hitld launcher owns them. A permission loop inside a model session is the wrong place for it.

## Answer

Recorded in the front matter once answered.
