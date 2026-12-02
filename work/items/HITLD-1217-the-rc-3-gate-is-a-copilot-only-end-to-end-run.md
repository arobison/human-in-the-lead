---
id: HITLD-1217
title: The rc.3 gate is a Copilot-only end-to-end run on the local surface, with the probes and the usage and close-signal spike recorded
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "A. A Copilot-only end-to-end run on the local surface: Probes P1 to P6 and the usage and close-signal spike are recorded; fake profiles pass; one real public item is dispatched, reviewed and merged through owner mode with no Claude session in the loop (Copilot chief of staff, VS Code orchestrator, local VS Code executor); claim, ledger entry and guard canary are intact. Live evals (HITLD-33) stay later."
answered_at: 2026-12-02T04:28:39.735Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

What proves rc.3's Copilot milestone is done?

The first gate also had a cloud run; the owner cut cloud executors out of rc.3, so the cloud item drops from the gate.

Reversibility: two-way.

## Options and recommendation

- A. A Copilot-only end-to-end run on the local surface: Probes P1 to P6 and the usage and close-signal spike are recorded; fake profiles pass; one real public item is dispatched, reviewed and merged through owner mode with no Claude session in the loop (Copilot chief of staff, VS Code orchestrator, local VS Code executor); claim, ledger entry and guard canary are intact. Live evals (HITLD-33) stay later.
- B. Fake profiles only: Only the offline fake-adapter profiles pass.

Recommended: A Copilot-only end-to-end run on the local surface. A fake profile cannot show a hook that fails open or a resume with no guard.

## Answer

Recorded in the front matter once answered.
