---
id: HITLD-1314
title: The local owner-mode queue judges what lands in a process the branch's code cannot reach, and a branch cannot write the repo's refs
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
constraint_of: [HITLD-404 c2]
---

## Done when

- In local owner mode the queue runs the owner check (what the branch changes, judged on the exact commit main would move to) in a separate process that no code from the branch runs inside, and that decides before the fast-forward.
- The queue worktree where a branch's setup, generators, fast checks and tests run cannot write the repo's refs: a fast check that runs `git update-ref refs/heads/main` fails and main does not move (a test proves it).
- A branch that changes `.human-in-the-lead/tracker.json` or `.human-in-the-lead/policy.json` waits for the owner on this path (a test proves it), and the generated-file skip covers only files the queue itself regenerated, not files the branch committed.
- PR 799 (HITLD-1127) is reworked onto this or replaced by it, and HITLD-1127's Done-when lines hold.
- `hitld work check` and `npm run check` pass.

## Why

Decision HITLD-1313. The independent read of PR 799 at head 39c5a65a sent it back on a different mechanism from the five earlier rounds. A branch could re-point the tracker folder through `.human-in-the-lead/tracker.json`, files it committed under a generated glob were skipped, and code the branch controls (a fast check, setup or build) runs in the queue worktree, shares refs with the repo and can move main itself; the queue reported `main_moved` afterwards but did not prevent it. No check inside the same process or worktree can stop that, so the check moves out of reach instead of gaining a sixth patch.

## Notes

Owner-held: merge path. Related: HITLD-1187 (the queue and adversary pass run branch tests without the owner's credentials, rc.4, needs HITLD-955); this item may reuse its mechanism or land first with a narrower one (a read-only refs view for the worktree). HITLD-1302 stays the rule for what waits. HITLD-1127 stays planned until this lands; whether rc.2 waits for it or the item moves to rc.3 is the owner's call, put separately.

Checked: searched work/items for queue worktree, sandbox and refs; HITLD-1187 covers credentials and network for branch tests but not the owner check or refs, and HITLD-1171 is its decision.
