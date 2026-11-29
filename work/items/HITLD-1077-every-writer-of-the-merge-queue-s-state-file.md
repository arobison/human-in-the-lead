---
id: HITLD-1077
title: Every writer of the merge queue's state file takes a short lock, re-reads, and applies only its own change
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c?]
claimed_by: D-01M8JW71G3J9X6YE
release_note: "With `merge.via` pull-request, an approval recorded while a queue pass runs (`hitld merge approve`, or one ahead with `--only --head`) is no longer lost when the pass finishes: every write of the queue's state takes a short lock, reads the state again and applies only its own change, and that lock is never the long-held `merge-queue` one."
---

## Done when


- The queue's state file (`merge/pull-requests.json`) is written only through one helper that takes a short file lock, re-reads the file, applies one change and writes it back; the queue pass, `approvePullRequests`, `approveHead` and the delegated tracker-only merge all use it (a test per writer).
- A queue pass applies its result as a per-branch change at write time instead of overwriting the whole state, so an approval recorded while the pass runs is kept unless the pass used or expired it (test: approval recorded during a pass survives it).
- The lock is short, not the long-held `merge-queue` lock, so an approval never waits for a whole pass (test).
- A queue pass does not expire an approval or `approved_ahead` entry for a branch it does not own, such as a `work publish` branch (test).
- A merge-path change reaches main only with the owner's own yes. `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

An independent architecture review of HITLD-871 found four unlocked writers of the queue's state file. The queue pass reads the state, runs for minutes while it waits for checks, then writes the whole stale copy, so an approval recorded in between is lost. The race exists on main today, and a delegated tracker-only merge would add a fourth writer with a gap across a network merge. The store writes atomically but has no compare-and-swap.

## Notes

Owner-held (merge path). Lands before HITLD-871. The lock helper can build on `core/lib/env/locks.mjs`. Estimate from the review: 80 to 120 lines plus tests [Guessing].
