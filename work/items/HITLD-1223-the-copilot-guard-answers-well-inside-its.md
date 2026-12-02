---
id: HITLD-1223
title: The Copilot guard answers well inside its timeout, and a hook that times out cannot let a denied call through unnoticed
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- The guard's check on a Copilot call finishes in a measured time well under the hook's `timeoutSec` (the budget and the measured figure are in the item's report), and a test fails when a check grows past the budget.
- The guard sets its own shorter time limit and denies when it hits it, so the CLI's timeout is never the one that fires.
- A test with a hook that sleeps past `timeoutSec` shows the call runs (the CLI fails open), and the canary of the dispatch canary item treats that case as a failed guard and refuses dispatch.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

On Copilot a hook that times out lets the tool call run, and the CLI still waits for the hook process, so a slow guard is both slow and ineffective. The guard is the executor's main enforcement, so it has to be fast and has to fail closed on its own clock. It serves the owner, who relies on the guard for every executor.

## Notes

Probe v3 on the owner's laptop: a hook that slept 8 s with `timeoutSec` 3 and then denied did not stop the call, which ran, and the run took 8 to 9 s. The decision HITLD-1212 puts a dispatch canary in front of every round. Related: HITLD-643 (the earlier search noted the fail-open timeout), HITLD-654, HITLD-656.

Checked: searched work/items for timeout, fails open and fail open. Found HITLD-643 (names the fail-open behaviour in its Why), HITLD-654 and HITLD-656 (unrelated path fixes); none sets a guard time budget. No duplicate.
