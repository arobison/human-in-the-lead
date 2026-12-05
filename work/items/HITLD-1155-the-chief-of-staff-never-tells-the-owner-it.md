---
id: HITLD-1155
title: The chief of staff never tells the owner it waits on them without saying what for, and does an action the owner already approved on the owner's turn without asking again
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-405 c2]
source_issue: 386
---

## Done when

- The chief-of-staff skill says: never report a wait on the owner without the item, the exact action and why it needs the owner (a decision, an approval, or only the harness's turn rule).
- The skill says: on every owner turn, do the pending actions the owner already approved first (a start the orchestrator set up for an approved run, a relay), and do not ask again.
- The skill says: when the harness blocks an approved action on an automated turn, offer it as one action with one line saying what it does and why the harness needs the owner's turn.
- A test (the skill text test) pins the three sentences. `npm run check` and `hitld work check` pass.

## Why

Issue #386: on a desktop-app harness a session start in another folder needs the owner's own turn, so the chief of staff told the owner it was "waiting on you" with nothing to decide. The owner read that as a vague block. It happened several times in one run.

## Notes

Owner-held: skill text. The issue also proposes that the orchestrator's `start_session` line say whether the start is already approved; that is a second step in the orchestrate skill's report shape and should be its own item if the owner wants it. HITLD-598 (the chief of staff does not message the owner about events that need nothing) and HITLD-154 (a wait that eats the owner's attention) are near neighbors and neither says this.

Checked: searched work/items for waiting, wait on the owner, harness turn and start_session; HITLD-598, 154, 1046 and 1014 touch the owner's waits and none requires naming what a wait is for.

Moved on 2026-11-30 from HITLD-67 to HITLD-405 c2 by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
