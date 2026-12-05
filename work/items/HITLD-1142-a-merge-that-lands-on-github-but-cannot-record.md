---
id: HITLD-1142
title: A merge that lands on GitHub but cannot record its state file leaves the pull request marked unmerged until the next pass
kind: work
state: done
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c?]
claimed_by: D-01M922ZBWBW8GG37
release_note: A merge GitHub made whose queue state could not be written for a lock timeout is kept in a retry list and written by the next pass; hitld merge says so in state_deferred.
---

## Done when

- If `updatePullState` (core/lib/merge/pull-request.mjs) cannot take `env/pull-requests.lock` after GitHub has merged a pull request, the queue records the merge in a retry list and the next pass writes it, rather than leaving the entry as an open pull request after GitHub has already merged it.
- A test shows a lock timeout after a successful merge does not lose the merge: the next pass reads it as merged and clears the entry.
- Low: `same()` in the same file compares by `JSON.stringify`, so key order can make two equal entries look different; and a top-level pass field can be dropped on write. The item says whether either needs a fix and fixes it if so.
- `npm run check` and `hitld work check` pass.

## Why

HITLD-1077 (PR 718) put every writer of the queue's state file behind one lock. The independent read found one gap: the lock can time out after the GitHub merge succeeds (orchestrator.mjs near l.1339 and l.1778; pull-request.mjs near l.274), so the repository and the state file disagree until a later pass repairs it.

## Notes

Not blocking PR 718. Owner-held when it touches the merge path. Reported by the independent reviewer of PR 718 on 2026-11-29.

Promoted to planned on the owner's own answer in the chief of staff session (decision HITLD-1312); placement stays rc.2 (HITLD-1292).

Checked: searched work/items for updatePullState, merged but not recorded and pull-requests.json; only HITLD-1077 touches the state file's writers and says nothing about this case.

The low findings (D-01M922ZBWBW8GG37): `same()` needed a fix. Two equal approvals in another key order read as an approval recorded while the pass ran, so the pass's drop of it was undone; it now compares whatever the key order. The dropped top-level field did not need a fix today: every field the state has is merged by name, and readPullState keeps unknown ones. A field added later would have been dropped, so applyPassResult now writes any other top-level field the pass changed. core/test/merge-state-retry.test.mjs covers both.
