---
id: HITLD-1343
title: HITLD-165 (the quota probe) is added to rc.2 and planned, with the must-fix items before the manual steps
kind: decision
state: done
created: 2026-12-06
project: HITLD-15
decider: owner
answer: "Add HITLD-165 to rc.2 and plan it: let's get these must fixes in, and HITLD-165, too, then the manual steps and cut rc.2"
answered_at: 2026-12-06T01:41:50.048Z
answered_via: chat
answered_by: owner
opened_from: [HITLD-165, HITLD-137]
---

## Question

With 75% of the weekly usage spent and the rc.2 must-fix items still to run, does the quota probe (HITLD-165) join rc.2 and become planned now?

Asked in the chief of staff session; the owner answered in chat with their usage figure: '75%, let's get these must fixes in, and HTLD-165, too. then we'll do the manual steps and cut rc.2'. The probe retires the status-line capture and gives the quota gate a reading from a minimal print-mode call; placing it in rc.2 is the owner's call (freeze HITLD-874).

Reversibility: two-way.

## Options and recommendation

- A. Add HITLD-165 to rc.2 and plan it: HITLD-165 becomes planned with a constraint_of on HITLD-67 c1 and its needs on HITLD-149 checked; the orchestrator dispatches it after HITLD-1326 and HITLD-1327; rc.2 waits for it.
- B. Leave it for the next release: HITLD-165 stays proposed; the gate keeps using declared figures.

Recommended: Add HITLD-165 to rc.2 and plan it. The owner chose it: the quota gate needs a reading that does not depend on a status line.

## Answer

Recorded in the front matter once answered.
