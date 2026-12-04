---
id: HITLD-1226
title: "The ledger records a Copilot session's usage: credits, premium requests, models and tokens per round, from the CLI usage file and ACP results"
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- One function turns Copilot usage into the ledger's figures for a round: fresh input (ACP's `inputTokens` minus cache read minus cache write, or the usage file's `tokenDetails.input`), output, and cache write count; cache read does not. A test with the recorded files from the probes gives the figures noted in the item's Notes.
- The ledger event also records AI credits (`totalNanoAiu`), premium requests, the models used (dot-form ids such as `claude-sonnet-5.5` normalised to the ledger's form), and the mode name when a model mode such as Fusion is used.
- A `copilot -p` run's figure comes from `--usage-output-file`, which counts the main agent and each subagent; a resumed session's premium request count is cumulative, so the round's figure is the difference from the last recorded value, and a test shows it.
- A figure the harness did not report is recorded as unknown, never as zero.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The owner expects a usage figure for every session, and the quota gate, the pace controller and executor budgets all depend on one. Copilot reports usage in a different shape and unit (credits and premium requests, with cache counted inside the input figure). It serves the owner, who pays by it.

## Notes

From the probes of 2026-12-01 and 02: the usage file holds `totalNanoAiu`, `totalPremiumRequestCost`, `tokenDetails` (input, cache_read, cache_write, output), per-model and per-agent metrics; one messaging run came to 20 input, 1,178 output and 33,173 cache write, 34,371 for the ledger, with 153,690 cache read left out. ACP returns usage per prompt (inputTokens 53,040 was 8 fresh, 26,489 cache read, 26,543 cache write). The decision HITLD-1213 says usage is a spike and unknown is the fallback. Related: HITLD-611 (what usage a session reports), HITLD-1206 (the launcher writes the event), HITLD-1045.

Checked: searched work/items for usage, token usage and premium request. Found HITLD-611 (a study of what usage Claude sessions report), HITLD-1045 (dispatch durations), HITLD-561 (execution profile from history), HITLD-139 and HITLD-585 (token accounting and spend by role), HITLD-219 and HITLD-351 (quota figures); none records Copilot's usage shape. No duplicate.

Added on 2026-12-04 from the spike HITLD-1227: three sources carry the same usage, all with the same token-type split. `--usage-output-file` for `copilot -p`; per-prompt results over ACP; and for VS Code sessions (local and worktree) the session file `~/.copilot/session-state/<id>/events.jsonl`, where `session.usage_record` is per call and `session.shutdown` (`accountingSnapshot`) is the final total. In `tokenDetails` the `input` count is already fresh input, with cache read apart; premium requests count per user request. Worked figures are in the Result of HITLD-1227. HITLD-1239 reads the end record.
