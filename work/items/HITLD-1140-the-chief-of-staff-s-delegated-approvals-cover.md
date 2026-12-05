---
id: HITLD-1140
title: The chief of staff's delegated approvals cover core, evals and tracker areas until 2026-12-06
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. core, evals and tracker until 2026-12-06: One policy entry: ordinary code under core and evals plus tracker files, ending 2026-12-06 so the owner reviews the arrangement after about a week; everything on the never-delegated list stays owner-only."
answered_at: 2026-11-29T06:05:23.423Z
answered_via: question-tool
answered_by: owner
---

## Question

Which areas and last day should merge.pull_request.delegated_approvals give the chief of staff (HITLD-855, HITLD-865)?

HITLD-872 (PR 719) builds delegated approvals: policy entries name areas and an `until` date, a never-delegated list always refuses guard, hooks, policy, rights, skills, agents, contracts, design rules and (after the fix round) the merge path, schemas, store, dco, release and credential paths.

Reversibility: two-way.

## Options and recommendation

- A. core, evals and tracker until 2026-12-06: One policy entry: ordinary code under core and evals plus tracker files, ending 2026-12-06 so the owner reviews the arrangement after about a week; everything on the never-delegated list stays owner-only.
- B. Tracker only: Delegate only tracker files.
- C. No delegation yet: Ship the mechanism with an empty list.

Recommended: core, evals and tracker until 2026-12-06. It matches the work the chief of staff already approves after an independent read, with a short expiry.

## Answer

Recorded in the front matter once answered.
