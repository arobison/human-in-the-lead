---
id: HITLD-1322
title: The deferred-state pass has a test with a second waiting branch, ignores half-written retry files, and reports unreadable retry keys under tracker-only too
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
needs: [HITLD-1142]
constraint_of: [HITLD-404 c2]
---

## Done when

- `core/test/merge-state-lock.test.mjs` has a test with two presented branches, one approved, a live process holding the lock: the pass merges the approved one, shows no question, and approving the other is refused `not-presented`; the next pass presents it again and clears the retry key. Reverting the `waiting` suppression in `core/lib/cli/commands/orchestrator.mjs` fails it.
- The retry folder's reader ignores half-written `*.tmp` files (an aborted atomic write), so they are not reported as `state_retry_unreadable` forever.
- `hitld merge --tracker-only` reports an unreadable retry key the way the queue pass does.
- When both the lock and the retry write fail, the pass records that the older presentation is stale (or the output says plainly that an approval of the earlier question must not be given), so it cannot be approved.
- `hitld work check` and `npm run check` pass.

## Why

Minor findings from the independent read of PR 816 round 2 (HITLD-1142): the suppression of the question is only tested with the merged branch as the one waiting; a failed temp write can leave a file the reader reports every pass; tracker-only is silent on unreadable keys; and a failed retry write leaves the older presentation approvable (limited by the head check, and the next pass judges that branch again). The reviewer wrote the first test as a throwaway and it passed with the fix and failed without it.

## Notes

Owner-held: merge path. Related: HITLD-1320 (the approval drop on a deferred write), HITLD-1319.

Checked: searched work/items for retry list, state_deferred and presented_stale; HITLD-1142 and HITLD-1320 do not cover these.
