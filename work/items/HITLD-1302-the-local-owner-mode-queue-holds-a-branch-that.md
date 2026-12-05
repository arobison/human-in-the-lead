---
id: HITLD-1302
title: The local owner-mode queue holds a branch that changes a decision, and does not verify the answer
kind: decision
state: done
created: 2026-12-05
project: HITLD-15
decider: owner
answer: "A. Simpler rule: On the local path in owner mode, a branch that adds or changes any decision, or touches the tracker beyond its own item, always waits for the owner, judged on the rebased commit the queue will fast-forward. No answer verification on this path, so no merge-base, orphan, rename or tip-pinning code. The pull-request path and --tracker-only keep the full answer check."
answered_at: 2026-12-05T00:26:42.956Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-1127, HITLD-1301]
---

## Question

HITLD-1127 (PR 799) added a regenerated-file answer check to the local owner-mode queue and needed three review rounds: each read found a new way for a branch to skip the owner (an orphan branch, a rename, a diff over 1 MiB read as empty, a file list taken from an older tip). The causes are two computations of what a branch changes, a pre-route diff against a merge base and the rebased tip the queue merges. What should the local path do?

Asked in the chief of staff session. The owner's first answer was to retire the local owner-mode path; checking the design showed it is the default (merge.via push, and a new project starts in owner mode), so the question was put again with that fact and the owner chose the simpler rule.

Reversibility: two-way.

## Options and recommendation

- A. Simpler rule: On the local path in owner mode, a branch that adds or changes any decision, or touches the tracker beyond its own item, always waits for the owner, judged on the rebased commit the queue will fast-forward. No answer verification on this path, so no merge-base, orphan, rename or tip-pinning code. The pull-request path and --tracker-only keep the full answer check.
- B. Check what lands: Keep the full answer check on the local path but run it in the queue after the rebase, on the diff the queue already computes, and delete the pre-route diff.
- C. Retire the local path: Owner mode requires merge.via pull-request; the default for new projects changes, filed as its own decision.

Recommended: Simpler rule. It removes the source of the chain (two computations of what lands) without removing the default setup, and holds anything it cannot vouch for for the owner.

## Answer

Recorded in the front matter once answered.
