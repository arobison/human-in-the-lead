---
id: HITLD-1313
title: The owner check on the local merge queue moves out of the queue worktree, so branch code cannot reach it (the HITLD-1127 path after round 5)
kind: decision
state: done
created: 2026-12-05
project: HITLD-15
decider: owner
answer: "C. Take the owner check out of the queue worktree: The owner check runs in a separate process the branch code cannot reach, with the queue worktree unable to write the repo's refs; a design item, 799 stays unmerged until it lands."
answered_at: 2026-12-05T03:26:47.364Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-1127, HITLD-1302]
---

## Question

The independent read of PR 799 (HITLD-1127, head 39c5a65a) sent it back on a different mechanism from the earlier rounds: a branch can change the tracker folder through .human-in-the-lead/tracker.json, can have generated-glob files it committed itself skipped, and code the branch controls (a fast check, setup or build) runs in the queue worktree, shares refs with the repo and can move main itself. What do we do?

Asked in the chief of staff session after round 5. All 13 CI checks pass at 39c5a65a. The final check on base..final holds against an honest branch; no in-process check can stop branch code that runs in the same worktree. Merge path is owner-held.

Reversibility: two-way.

## Options and recommendation

- A. Ship round 5 now, state the threat model: 799 merges at 39c5a65a; the local owner path guards against honest executor mistakes, not hostile code; the findings are filed as proposed items for the next release.
- B. One more narrow round for A2, A6 and wording: A sixth round with a fresh budget and a fresh independent read; closes the cheap holes; A3 stays open.
- C. Take the owner check out of the queue worktree: The owner check runs in a separate process the branch code cannot reach, with the queue worktree unable to write the repo's refs; a design item, 799 stays unmerged until it lands.
- D. Retire the local owner-mode path: Owner-held work goes only through pull requests; removes the class but local owner mode is the default for new projects.

Recommended: Ship round 5 now, state the threat model. No in-process check can stop hostile branch code, so further rounds do not end; the owner chose the structural fix instead.

## Answer

Recorded in the front matter once answered.
