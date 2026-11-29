---
id: HITLD-1154
title: Merges in core stay owner-approved; the queue's proposal to waive the owner's yes for core is declined
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Decline: policy.json is unchanged. Merges in core keep the owner's own yes; the chief of staff's delegated approval stays limited to ordinary code PRs outside the owner-held areas."
answered_at: 2026-11-29T20:41:30.711Z
answered_via: question-tool
answered_by: owner
---

## Question

The merge queue proposed setting merge.owner_areas to [] and excluding core/**, plugins/human-in-the-lead/core/** and plugins/human-in-the-lead/hooks/** from merge.owner_paths in policy.json, because the last 20 merges in core were approved as presented and none was reverted. Does the owner accept, so that merges in core no longer need the owner's yes?

2026-11-29, offered by the queue after PR 731 (HITLD-1115) merged. The 20 clean runs are merges the owner approved after review, so they show the review works, not that unreviewed merges would be safe. core/ holds the guard, rights, policy and merge-path code that the owner's standing holds cover (decisions HITLD-855 and HITLD-865, delegation scoped by HITLD-872).

Reversibility: two-way.

## Options and recommendation

- A. Decline: policy.json is unchanged. Merges in core keep the owner's own yes; the chief of staff's delegated approval stays limited to ordinary code PRs outside the owner-held areas.
- B. Defer: No change and nothing recorded; the queue may propose it again.
- C. Accept: policy.json sets merge.owner_areas to [] and merge.owner_paths to exclude core/**, so core merges, including guard, rights, policy and merge-path code, go through the queue without the owner's yes, unless an item first splits those areas out to stay held.

Recommended: Decline. The clean runs measure the owner's review, not unreviewed safety, and core holds the areas the owner has said stay owner-held.

## Answer

Recorded in the front matter once answered.
