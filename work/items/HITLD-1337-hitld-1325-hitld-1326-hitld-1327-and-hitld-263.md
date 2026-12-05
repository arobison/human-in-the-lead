---
id: HITLD-1337
title: HITLD-1325, HITLD-1326, HITLD-1327 and HITLD-263 are added to rc.2 and planned, from the issue triage
kind: decision
state: done
created: 2026-12-05
project: HITLD-15
decider: owner
answer: "Add the four to rc.2: add those four to rc.2"
answered_at: 2026-12-05T16:53:29.934Z
answered_via: chat
answered_by: owner
opened_from: [HITLD-137, HITLD-263]
---

## Question

Four GitHub issues read in triage look relevant to rc.2: 827 (save step committed a mass deletion), 826 (worktree removal deleted cited evidence), 828 (a squash-replay merge is not recognized as merged) and 787 (install rewrote the pinned marketplace source). Does rc.2 take them?

Asked in the chief of staff session; the owner answered in chat: 'add those four to rc.2'. The rc.2 freeze (HITLD-874) makes the next release the default, so placing them in rc.2 is the owner's call.

Reversibility: two-way.

## Options and recommendation

- A. Add the four to rc.2: HITLD-1325, 1326 and 1327 (new) and HITLD-263 (existing, reopened) become planned with a constraint_of on HITLD-67 c1 or c2; rc.2 waits for them.
- B. Leave them for the next release: They stay proposed and ship after rc.2.

Recommended: Add the four to rc.2. Worktree removal and the install pin are on the self-hosted run's path (HITLD-67 c1 and c2), and 827 is a destructive commit.

## Answer

Recorded in the front matter once answered.
