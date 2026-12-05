---
id: HITLD-1320
title: A pull-request pass whose state write is deferred loses the drop of a sent-back branch's approval, so the next pass can merge it on the old yes
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
needs: [HITLD-1142]
constraint_of: [HITLD-404 c2]
---

## Done when

- When the pull-request pass's state write is deferred (HITLD-1142's retry list), the pass's drop of a sent-back branch's approval is kept too: the next pass does not merge that branch on the old approval when its head is unchanged.
- A test: a branch sent back in a deferred pass, with an approval at an unchanged head, is not merged by the next pass on that approval.
- Any failure after a GitHub merge (not only the lock timeout and a lost lease) is reported as unrecorded merges the way the lease-lost path does, so the caller still records them.
- `hitld work check` and `npm run check` pass.

## Why

Found in the independent read of PR 816 (HITLD-1142). The retry list holds only merges, so a rejected branch keeps its `approval` in the state (`core/lib/merge/pull-request.mjs` reject at ~850, reuse at ~959-974, `approvalHolds` at ~675). The design says the owner answers again. The same loss existed before 1142, when a lock timeout threw; 1142 does not make it worse but its docstring ("the next pass works it out again") is not quite true. The same read found that a failed retry write loses the ledger record.

## Notes

Owner-held: merge path. Related: HITLD-1319 (lease-lost path on the same retry list).

Checked: searched work/items for approval drop, retry list and merged_unrecorded; HITLD-1142 and HITLD-1319 do not cover rejected-branch approvals.
