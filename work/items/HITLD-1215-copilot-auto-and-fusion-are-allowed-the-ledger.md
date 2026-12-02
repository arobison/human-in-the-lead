---
id: HITLD-1215
title: Copilot Auto and Fusion are allowed; the ledger records the mode name and the models used where reported, and reviewers and test writers use a different model from the code writer
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "B. Allow Fusion and record the mode: The ledger records the mode name (for example copilot-fusion-standard) and the models used where reported, not unknown; the orchestrator chooses Fusion or explicit models; a reviewer or test writer is an explicit model outside the writer's reported set, and when the writer's models are unreported, a family the orchestrator rotates."
answered_at: 2026-12-02T04:28:29.233Z
answered_via: chat
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

May the executors run Copilot Auto or Fusion, and how is the model recorded?

Fusion is generally available in VS Code, the CLI and the cloud agent, with Standard, High and Max levels and patterns Single, Cascade and Critique chosen per prompt; it is billed per model used. Whether the models used are exposed programmatically is unknown. Reviewers and test writers must differ from the code writer. The owner answered in chat, not by picking an option as first written.

Reversibility: two-way.

## Options and recommendation

- A. Disallow Fusion: Executors name an explicit model; the ledger records it.
- B. Allow Fusion and record the mode: The ledger records the mode name (for example copilot-fusion-standard) and the models used where reported, not unknown; the orchestrator chooses Fusion or explicit models; a reviewer or test writer is an explicit model outside the writer's reported set, and when the writer's models are unreported, a family the orchestrator rotates.

Recommended: Allow Fusion and record the mode. The chief of staff's recommended option differed in wording; the owner answered in their own words (in chat) and the record keeps the answer as the option it matches. Exact models may be unreported when the writer ran Fusion, so a rule is needed for a reviewer's difference (links HITLD-1168).

## Answer

Recorded in the front matter once answered.
