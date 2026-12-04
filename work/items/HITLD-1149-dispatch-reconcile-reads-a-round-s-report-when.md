---
id: HITLD-1149
title: dispatch reconcile reads a round's report when a fix commit follows the close, and a follow-up round's commits carry its dispatch id
kind: work
state: done
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c?]
claimed_by: D-01M8NG97CFTT01GM
release_note: "`hitld dispatch reconcile` now finds an executor's closing report when a fix commit follows the close, by reading back along the branch for the newest commit that carries the dispatch's report. The orchestrator's follow-up message names the new dispatch ID as the trailer every commit of the round carries, and the round's last commit carries its report."
---

## Done when

- `hitld dispatch reconcile` finds the executor's closing report when a later round pushed a fix commit after the close commit, by reading the latest commit on the dispatch's branch that carries a report, or by taking the report the executor sends the orchestrator for that round. A test shows a branch whose head is a fix commit after the close still reconciles the round.
- A follow-up round's commits carry the follow-up dispatch id. Either the orchestrator creates the follow-up dispatch before it sends the fix message and puts the new id in that message, or the DCO check accepts the earlier id on a branch with one claim. The choice is stated and tested.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The HITLD-1001 fix round (2026-11-29) ended with head 473c2037, a fix commit after the close commit c3fa21b0, so reconcile could not read a report from the head. Its commit carries round 1's dispatch id because the executor pushed before it read the orchestrator's message with the new id. Both worked out by hand: the orchestrator recorded the report from its message and the commit passed the check.

## Notes

Owner-held: merge and dispatch path. HITLD-1078 covers a follow-up session pushing the claim branch; HITLD-746 makes the closing commit the report; neither covers a fix round after the close.

Checked: searched work/items for reconcile, closing commit, fix round and follow-up dispatch; HITLD-746, 779, 780, 1076 and 1078 touch the closing commit and follow-up sessions, none handles a fix commit after the close or the dispatch id on it.
