---
id: HITLD-1221
title: The run goes through GitHub Copilot alone, locally
kind: milestone
state: proposed
created: 2026-12-02
project: HITLD-15
outcome: "A project runs end to end on GitHub Copilot with no Claude session in the loop, locally: a Copilot chief of staff and orchestrator in VS Code and local executors, under the same guard, ledger and merge rules."
done_when:
  - "c1: The guard and the ledger understand Copilot: the executor guard reads Copilot's hook calls and denies in time, a canary proves it before every round, and the ledger records each session's usage."
  - "c2: A local executor runs under the policy's clearance with the interim public-only rule, the launcher's identity and permission rules, and an audit log of its tool calls, with the model and Fusion mode recorded."
  - "c3: A Copilot chief of staff and a VS Code orchestrator run the loop through the launcher, and the adapter design says what is built."
  - "c4: One real public item runs end to end on Copilot alone on the local surface, with the claim, the ledger entry and the guard canary intact."
check: "demo one real public item dispatched, reviewed and merged through owner mode with no Claude session in the loop (Copilot chief of staff, VS Code orchestrator, local VS Code executor), run by the owner"
---

## Notes

Made on 2026-12-02 from the owner's Copilot design walk-through, recorded as the decisions HITLD-1207 to 1220: the Copilot-only control plane is built locally in rc.3 (scope HITLD-1207, orchestrator first HITLD-1208, placement HITLD-1209, gate HITLD-1217, roadmap HITLD-1219). Cloud executors and the Actions reconciler are in later milestones; their decisions (HITLD-1211, 1214, 1216) are direction only. It joins release v0.1.0-rc.3 (HITLD-400) on the owner's decision HITLD-1219, and HITLD-189 and HITLD-191 move to v0.1.0-rc.3.1 (HITLD-593). The placement is the owner's.
