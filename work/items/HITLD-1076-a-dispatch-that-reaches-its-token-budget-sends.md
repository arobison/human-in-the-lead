---
id: HITLD-1076
title: A dispatch that reaches its token budget sends its report and frees its slot, and the dispatch budget grows when a review sends the branch back
kind: work
state: planned
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-404 c3]
---

## Done when




- `hitld work wrap` exists and is idempotent. At the dispatch's cap (and at a tripwire, the quota STOP or the relay share) a PostToolUse hook runs it: it commits any dirty work as `wip: <ID>`, writes a `close: <ID>` commit with `result: partial` and a hand-over packet (reason, the meter's figures, HEAD, the last test command, the files changed), runs the pinned private-term check (HITLD-873) and pushes the own branch, at no model cost. The hook also pushes the claim branch at 50% and 80% of the cap when HEAD is ahead of the remote.
- The model then gets `dispatch.closing_calls` (default 4) calls, all closing steps: the send to the brief's reporting address only, a `ToolSearch select:` naming only a message tool, read-only git status, log and diff, and one `hitld work wrap --note-file`. After the last the guard denies every tool and the hook ends the turn (`continue: false`). No single operation runs more than twice; a failed hook push adds two own-branch pushes.
- `dispatch reconcile` has three new states: `wrapped` (a wrap close is on the remote and the session is idle: complete as partial, free the slot, queue a successor), `guard-stopped` (the record shows the cap reached, no wrap, the session idle: stop it as `interrupted`, free the slot, tell the owner in the digest that the work may exist only in the container) and `quiet` (no event for `stall_after`: print the record-fetch command; time only triggers reading the record).
- A follow-up round gets its own budget: the figure given, else the 90th percentile of past follow-ups, recorded with source `follow-up` (decision HITLD-1123).
- Tests run against a bare remote with a fake transcript that crosses the cap: the commits, the push and the packet; a fifth call, a wrong recipient and a non-message select are refused; `continue: false`; an idempotent re-run; no marker leak; a failed push adds the push calls; reconcile records `wrapped` as partial and `guard-stopped`.
- `npm run check`, the offline eval gate and `hitld work check` pass. The plugin's copy of the hook and the guard stays in step.

## Why

The HITLD-871 executor reached its dispatch budget (757,838 of 600,000) and its guard then allowed only closing steps and refused even reading messages. It stopped and asked whether to send its report. Nobody answered. The dispatch stayed `running` for about 85 hours with nothing to show it was stopped, its slot stayed held, and `dispatch reconcile` could not act because the last commit was not a closing commit. The round-3 findings for the pull request were left without a dispatch. The same budget cap stopped the HITLD-1052 executor earlier, and token figures for HITLD-1050 and HITLD-877 were recorded wrongly before they were corrected.

## Notes

rc.2. Changes the executor guard and the dispatch lifecycle, so it is owner-held (the owner's own yes at merge). The unit question needs the owner's choice; the first three lines do not depend on it. Filed after the HITLD-871 stall.

The owner asked that Opus does the design work on the budget unit and the guard change when this item is started.

Found in HITLD-871 round 3: a follow-up dispatch in the same session does not inherit a new budget (the guard reads the session's start state), and `dispatch follow-up` prints no budget.

## Decided 2026-11-29 (decisions HITLD-1121 to HITLD-1124)

The owner chose, after a second Opus design pass: the unit is cost (cache reads included; HITLD-1121), closing by hook wrap plus a call count (HITLD-1122), a follow-up's budget from history (HITLD-1123), and reconcile stops a guard-stopped idle executor and says so (HITLD-1124). The unit change itself (rules for cost, the 90th-percentile cap, tripwires that only shorten, the quota link and the relay) is split into the later items below; rc.2 keeps the current unit and builds the wrap, the call limit and the reconcile states above. The first pass's open question (does the unit count cache creation) is answered by the cost unit: the 871 turn's cache reads were about 79% of its cost, output 13%.

Data fixes, not owner-held and done by the curator or chief of staff: HITLD-1054 reads 210,997 (its parts sum to that, not 330,997); HITLD-871's figures are taken from its session records; `ledger correct-tokens` refuses a total that disagrees with its parts (HITLD-1125).

Seen again in the rc.2 run: the HITLD-1127 executor's cloud hook read its cap from the Budget-Tokens trailer of its original claim and summed its whole transcript, so four follow-up rounds spent the one cap (240,016 of 234,626) and round 5 was blocked with nothing written; hitld has no command to raise a cap, and a fresh dispatch of an item awaiting merge is refused. The owner raised it once (decision HITLD-1310). The Done-when line that gives a follow-up round its own budget is the fix; this item was placed in rc.3 (HITLD-1292), and this is the instance that cost a round in rc.2.

Seen a second time with HITLD-1142, in a weaker form: the orchestrator reported its executor already over the 250,000 claim at 288,791 and the push-only round at 148k; both figures came from a wrong extraction and were corrected by the orchestrator. The true figures (fresh input, output and cache write, cache reads apart): round 1 140,301, push-only round 6,513, round 2 61,834, total 208,648, under the claim. The owner was asked for a one-off raise of 150,000 on the wrong figures (decision HITLD-1321); it was not needed, and nothing was overspent. What the instance still shows: a follow-up round shares the first claim's cap (the orchestrator had to work out the remainder by hand), and a figure that changes a decision needs a second read. The raise should be a command, not a decision text.

Checked: searched work/items for wrap, closing calls, guard-stopped and cost unit; HITLD-786 (hook plus backstop), 532 and 581 are done and kept; the amended items are HITLD-1082, 846, 560, 561, 1079, 497, 848, 558, 1078 and 873, linked below.
