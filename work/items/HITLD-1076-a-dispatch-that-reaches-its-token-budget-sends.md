---
id: HITLD-1076
title: A dispatch that reaches its token budget sends its report and frees its slot, and the dispatch budget grows when a review sends the branch back
kind: work
state: planned
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c?]
---

## Done when




- When an executor reaches its dispatch's token budget, the guard leaves it enough room to send its final report to the orchestrator, and the dispatch is then completed as partial and its slot freed; a test runs a dispatch past its budget and shows the report is sent, the dispatch is not left running, and the slot is free.
- `dispatch reconcile` detects a dispatch whose executor stopped at its budget (quiet, no closing commit, guard-stopped) and reports it as stalled instead of leaving it running; a test covers it.
- When an owner's or an independent reviewer's send-back reaches an executor for a branch that has a dispatch, the budget for the next round is set from the findings and not left at the original estimate; a test covers it.
- A decision, with the owner: whether the token unit counts cache creation, which grows with a long executor's context and not with the work, or counts input and output only or another measure. The result is written down with the figures from the HITLD-871 dispatch (757,838 on the executor's own count; 1,048,073 for its whole session) and from at least two other finished dispatches.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The HITLD-871 executor reached its dispatch budget (757,838 of 600,000) and its guard then allowed only closing steps and refused even reading messages. It stopped and asked whether to send its report. Nobody answered. The dispatch stayed `running` for about 85 hours with nothing to show it was stopped, its slot stayed held, and `dispatch reconcile` could not act because the last commit was not a closing commit. The round-3 findings for the pull request were left without a dispatch. The same budget cap stopped the HITLD-1052 executor earlier, and token figures for HITLD-1050 and HITLD-877 were recorded wrongly before they were corrected.

## Notes

rc.2. Changes the executor guard and the dispatch lifecycle, so it is owner-held (the owner's own yes at merge). The unit question needs the owner's choice; the first three lines do not depend on it. Filed after the HITLD-871 stall.

The owner asked that Opus does the design work on the budget unit and the guard change when this item is started.

Found in HITLD-871 round 3: a follow-up dispatch in the same session does not inherit a new budget (the guard reads the session's start state), and `dispatch follow-up` prints no budget.
