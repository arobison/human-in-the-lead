---
id: HITLD-1207
title: "rc.3 builds the Copilot-only control plane for local use: a Copilot chief of staff in VS Code, a VS Code orchestrator, and local executors; cloud executors and the unattended reconciler come later"
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "B. The whole control plane, local only: A Copilot chief of staff and orchestrator in VS Code and local executors (VS Code worktree sessions, `copilot -p` as the fallback) in rc.3. Cloud executors and the Actions reconciler come in later milestones."
answered_at: 2026-12-02T04:27:41.434Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

What does rc.3 build of a control plane that runs on GitHub Copilot alone?

The owner asked for a run with no Claude session in the loop, which must work in an enterprise where only Copilot is available. Probes on the owner's laptop (Copilot CLI 1.0.118) showed that hooks, per-session usage, session ids, parent-to-child messaging and ACP all work locally; the cloud surface is unprobed. The first answer took the whole plane, cloud included; the owner then cut cloud executors out of rc.3 and put the Actions reconciler in the milestone after it.

Reversibility: two-way.

## Options and recommendation

- A. Executors only, local: Only the executors run on Copilot in rc.3; the chief of staff and orchestrator stay on Claude.
- B. The whole control plane, local only: A Copilot chief of staff and orchestrator in VS Code and local executors (VS Code worktree sessions, `copilot -p` as the fallback) in rc.3. Cloud executors and the Actions reconciler come in later milestones.

Recommended: Executors only, local. Smaller, and the control-plane parts rest on probes not yet run when asked.

## Answer

Recorded in the front matter once answered.
