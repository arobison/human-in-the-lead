---
id: HITLD-1331
title: An executor that ended with its report is noticed even when its completion watcher lapses, because the orchestrator's turn and the watchdog run dispatch reconcile
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
source_issue: 752
---

## Done when

- The orchestrate skill runs `hitld dispatch reconcile` at the start of each orchestrator turn.
- The watchdog lists dispatches that ended or reported with no completion recorded as a finding.
- A fixture test covers a lapsed watcher.
- `npm run check` and `hitld work check` pass.

## Why

GitHub issue 752: a finished report was not seen for hours because the watcher that wakes the orchestrator had lapsed, and the chief of staff's health check missed it. On main `dispatch reconcile` (HITLD-780) records a completion from the closing commit, so the durable record exists, but nothing runs it each turn and the watchdog never calls it; the orchestrate skill names it only for a successor.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Owner-held: skill text. Related: HITLD-780.

Need:
- Asked: bug: An executor's finished report can be missed when the orchestrator's completion watcher lapses (GitHub issue 752)
- Need: A finished executor's report always reaches the orchestrator.
- Who else: one data point
- Options: run reconcile each turn and in the watchdog; do nothing and rely on one watcher; a durable completion queue
- Recommended: run reconcile each turn and in the watchdog (the literal request) because it meets the need with the least that was asked

Checked: watcher, completion notice, dispatch reconcile, unreported end, watchdog; HITLD-780 built reconcile but nothing calls it each turn.
