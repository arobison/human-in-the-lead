---
id: HITLD-1270
title: Design parts 15.1, 15.3 and 15.6 and the Copilot support table state the Copilot facts of 2026-12
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
constraint_of: [HITLD-1221 c3]
---

## Done when

- Part 15.1 says the Copilot cloud agent has a `bash` tool (it does not say tools-only), 15.3 says usage is in AI credits with effort selection and that `parallel_subagents` means separate sessions, and 15.6 names the Copilot CLI as a candidate carrier for HITLD-616 and HITLD-1185 and notes that VS Code's Session Target also hosts Claude and Codex.
- The support table's sources are the current ones (VS Code docs moved from `/docs/copilot/` to `/docs/agents/`), and its 'checked' date is 2026-12-01 (it says 2026-11-14 now).
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

HITLD-643's done-when names only parts 15.5 and 15.7, and the refresh of 2026-12-01 found more corrections, so a reader of the design is told the 2026-11 picture. It serves the owner, who reads the design to know what a harness can do.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. Owner-held (design text). The evidence is the refresh note kept with the scratchpad material (HITLD-1253's follow-up item on landing kept files). Could instead widen HITLD-643's done-when.

Checked: design part 15, support table and 2026-11-14. Found HITLD-643 (names 15.5 and 15.7 only) and HITLD-1206; none corrects 15.1, 15.3 or 15.6. No duplicate.
