---
id: HITLD-1209
title: The Copilot chief of staff is a VS Code session that parents the orchestrator, and executors are VS Code worktree sessions with headless `copilot -p` as the fallback
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "A. VS Code sessions, with `copilot -p` as the fallback: The chief of staff is a VS Code session that parents the orchestrator; executors are VS Code worktree sessions; `copilot -p` is the headless fallback."
answered_at: 2026-12-02T04:27:56.695Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

Where do the chief of staff and the executors run on Copilot?

The chief of staff talks to the owner and so needs an interactive surface; executors need an isolated checkout. The CLI's `-p` mode resumes only in a trusted folder and cannot take a second resume of a live session.

Reversibility: two-way.

## Options and recommendation

- A. VS Code sessions, with `copilot -p` as the fallback: The chief of staff is a VS Code session that parents the orchestrator; executors are VS Code worktree sessions; `copilot -p` is the headless fallback.
- B. Everything headless: All roles run as `copilot -p` processes started by a script.

Recommended: VS Code sessions, with `copilot -p` as the fallback. Matches how the owner works and keeps the owner able to watch a session.

## Answer

Recorded in the front matter once answered.
