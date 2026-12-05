---
id: HITLD-1104
title: "Pre-approved command sets: merge and store pull/push/status both go on the list"
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Yes, both sets: Both sets are rendered into the committed settings; store attach stays off the list unless the hook passes."
answered_at: 2026-11-29T05:05:55.907Z
answered_via: question-tool
answered_by: owner
---

## Question

Do both the merge command set and the store pull/push/status set go on the pre-approved list?

HITLD-805 Q3 and HITLD-804.

Reversibility: two-way.

## Options and recommendation

- A. Yes, both sets: Both sets are rendered into the committed settings; store attach stays off the list unless the hook passes.
- B. Merge only: Only merge commands.
- C. Neither: Keep asking.

Recommended: Yes, both sets. These are the commands the orchestrator runs every cycle.

## Answer

Recorded in the front matter once answered.
