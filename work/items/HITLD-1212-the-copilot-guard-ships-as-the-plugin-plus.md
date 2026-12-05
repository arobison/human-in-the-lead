---
id: HITLD-1212
title: The Copilot guard ships as the plugin plus repository hooks, with a dispatch-time canary that refuses dispatch when the guard does not deny; a managed plugin is the enterprise path
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "A. Plugin and repository hooks, plus a dispatch-time canary: Dispatch refuses when a canary call is not denied in the executor's folder, on every round including resumes; a managed plugin is the enterprise path."
answered_at: 2026-12-02T04:28:13.147Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

How does the executor guard reach a Copilot session, and how do we know it is running?

Probes showed hooks deny correctly, a hook timeout fails open, and a resumed run in an untrusted folder loads no repository hooks, so the guard can be absent without any error.

Reversibility: two-way.

## Options and recommendation

- A. Plugin and repository hooks, plus a dispatch-time canary: Dispatch refuses when a canary call is not denied in the executor's folder, on every round including resumes; a managed plugin is the enterprise path.
- B. Plugin and repository hooks only: No canary; trust the install.

Recommended: Plugin and repository hooks, plus a dispatch-time canary. A silent missing guard is the worst failure, and the probes showed it can happen.

## Answer

Recorded in the front matter once answered.
