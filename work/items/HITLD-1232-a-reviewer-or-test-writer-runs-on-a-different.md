---
id: HITLD-1232
title: A reviewer or test writer runs on a different model from the code writer, and the ledger records a Fusion mode's name and the models used where they are reported
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c2]
---

## Done when

- The ledger records the mode name (for example `copilot-fusion-standard`, `-high` or `-max`) and the models used where the harness reports them; a session whose models are unreported is recorded with the mode and no models, never as unknown.
- A rule in the dispatch says a reviewer or test writer is an explicit model outside the writer's reported set, and when the writer ran a mode that hides its models, a family the orchestrator rotates; a test shows the rule picks a different family.
- The orchestrator may choose Fusion or explicit models for an executor within the policy's allowed set, and the policy says which are allowed.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The owner wants Fusion allowed, and checking by the same model that wrote the code is the weak kind of check. Fusion can hide which models ran, so the difference has to be a rule, not a hope. It serves the owner, who relies on independent review.

## Notes

The decision HITLD-1215. Facts from GitHub's docs (2026-12-02): Fusion is generally available in VS Code, the CLI, the cloud agent and JetBrains; effort levels Standard, High and Max; patterns Single, Cascade and Critique per prompt; billed per model used; the interface shows models used on hover, and whether they are exposed programmatically is unknown. Related: HITLD-1168 (family diversity), HITLD-561, HITLD-1169, HITLD-203, HITLD-1152.

Checked: searched work/items for Fusion, model family and Agent-Model. Found HITLD-1168 (non-Claude verifier first), HITLD-1169 (an unlocked kind re-locks on a model change), HITLD-561 (profile from history), HITLD-203 and HITLD-1152 (the trailer); none handles a hidden-models mode or a rule that the reviewer's model differs. No duplicate.
