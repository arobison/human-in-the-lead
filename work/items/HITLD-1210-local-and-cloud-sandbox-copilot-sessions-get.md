---
id: HITLD-1210
title: Local and cloud-sandbox Copilot sessions get internal clearance; Actions and Automations sessions get public; confidential only by explicit grant, set in the owner-signed policy
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "A. Internal for local and cloud-sandbox sessions, public for Actions and Automations, confidential by explicit grant: Set in the owner-signed policy (HITLD-637); the guard and dispatch refuse items above a session's clearance."
answered_at: 2026-12-02T04:28:02.172Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

What data clearance does each Copilot surface get?

A session's clearance bounds which items it may read or work on. HITLD-637 holds the person-level channel clearances.

Reversibility: two-way.

## Options and recommendation

- A. Internal for local and cloud-sandbox sessions, public for Actions and Automations, confidential by explicit grant: Set in the owner-signed policy (HITLD-637); the guard and dispatch refuse items above a session's clearance.
- B. Public for every Copilot surface: Nothing above public goes to Copilot until the sandbox lands and is proven.

Recommended: Internal for local and cloud-sandbox sessions, public for Actions and Automations, confidential by explicit grant. Matches the surfaces' real exposure, and the owner's policy file is the single place.

## Answer

Recorded in the front matter once answered.
