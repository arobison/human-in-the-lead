---
id: HITLD-1235
title: "The Copilot-only end-to-end run: one real public item is dispatched, reviewed and merged through owner mode with no Claude session in the loop"
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c4]
---

## Done when

- Probes P1 to P6 and the usage and close-signal spike (HITLD-1213) are recorded in the item's report.
- The fake profiles for the Copilot executor pass, and one real public item is dispatched by a Copilot chief of staff and VS Code orchestrator to a local VS Code executor, reviewed, and merged through owner mode, with no Claude session in the loop.
- The claim, the ledger entry and the guard canary are intact for the run, and the report lists each.
- Live evals (HITLD-33) are not part of this gate.

## Why

The milestone is done only when the whole path runs on Copilot alone, not when each part passes by itself. The probes showed the places where a part alone looks fine and the run is not (a resumed session with no hook, a hook that times out). It serves the owner, who decides when rc.3 is ready.

## Notes

The decision HITLD-1217 (2026-12-02). The cloud item of the first gate was dropped when cloud executors left rc.3. The owner's run, on the owner's machine.

Checked: searched work/items for end-to-end, gate and Copilot. Found HITLD-1217 (the decision), HITLD-33 (live evals, later), HITLD-776 (a second adapter proves the runtime interface); none is the Copilot-only run. No duplicate.
