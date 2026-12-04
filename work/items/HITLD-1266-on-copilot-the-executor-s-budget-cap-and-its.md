---
id: HITLD-1266
title: On Copilot the executor's budget cap and its report-shape check read Copilot's own session records, because the hooks read Claude-only transcript and last-message fields
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- The budget hook (`core/harness/claude-code/hooks/budget.mjs`) and the report-shape check (`report-check.mjs`) have a Copilot form that reads what Copilot's `agentStop` and `preToolUse` payloads carry (`transcriptPath`, which is the session's `events.jsonl` with `session.usage_record` and `session.usage_checkpoint` events) and enforces the same cap and the same report shape; a test with recorded Copilot payloads shows a session past its budget is stopped and a report in the wrong shape is refused.
- Where Copilot cannot give a figure in time, the hook says so and the guard canary (HITLD-1225) reports the cap as not enforced, not as enforced.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Both hooks read Claude Code's fields (`transcript_path` in Claude's transcript format in budget.mjs line 46, `last_assistant_message` in report-check.mjs), so on Copilot the hook-level token cap does not hold and the report is not checked at stop. The executor guard is the enforcement for every executor, so a cap that silently does nothing is a hole. It serves the owner, whose budgets must hold on any harness.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. Owner-held (guard). Related: HITLD-1213 (the usage and close spike), HITLD-1226 (the ledger records Copilot usage), HITLD-1239 (reconcile reads session.shutdown).

Checked: transcript_path, last_assistant_message and transcriptPath. Found HITLD-144 (an end-of-turn message, Claude side), HITLD-1213, HITLD-1226 and HITLD-1239; none gives the budget or report hooks a Copilot form. No duplicate.
