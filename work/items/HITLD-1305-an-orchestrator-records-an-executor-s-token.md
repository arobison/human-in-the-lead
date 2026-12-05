---
id: HITLD-1305
title: An orchestrator records an executor's token figures from a compact per-result-event usage read, not from the raw session record
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
---

## Done when

- A hitld command or a filter on the session-event listing returns only the token usage figures of an executor session's result events (input, output, cache write, cache read), and a test shows it on a fixture.
- The orchestrate skill names it as the way to record an interactive dispatch's tokens with `hitld ledger correct-tokens`, and says how to find a dispatch's executor session from the ledger.
- `npm run check` and `hitld work check` pass.

## Why

Recording tokens for an interactive tier-3 dispatch took about 6k tokens of raw JSON per result event (denied-permission records carry whole commands), and nothing returns just the figures; finding the executor session meant grepping ledger files for its started event. Token budget is the limiting fuel, so the bookkeeping should not cost what it measures.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Suggested by orch-24. Related: HITLD-1125, HITLD-1162.

HITLD-1324 builds on this: the cross-check and the rule that a quoted figure comes from the command, after a wrong subagent reading reached the owner in the HITLD-1142 run.

Checked: searched work/items for correct-tokens, per-result-event and usage figures; found HITLD-1125 (the correction command), HITLD-1162 (its source field), HITLD-1163, none of which reads usage compactly.
