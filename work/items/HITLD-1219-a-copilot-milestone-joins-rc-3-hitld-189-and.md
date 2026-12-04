---
id: HITLD-1219
title: A Copilot milestone joins rc.3, HITLD-189 and HITLD-191 move to rc.3.1, and the sandbox lands in rc.3 with a public-only hardened hook until it does
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "A. Add the Copilot milestone to rc.3 and move HITLD-189 and 191 to rc.3.1: rc.3 waits for the Copilot milestone with 190 and 404; rc.3.1 waits for 189 and 191 as well as 192 and 405."
answered_at: 2026-12-02T04:28:50.159Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

How does the Copilot work fit the release stages?

Earlier owner answers (2026-12-01 and 02): executors run on Copilot; a Copilot milestone goes in rc.3 and HITLD-189 (fast, reliable CI and planner) and HITLD-191 (routine jobs by command) move to rc.3.1 (HITLD-593); the sandbox is in rc.3 with a public-only hardened hook in the meantime; all agents use Copilot when working with Copilot, with no Claude mixing, and it must work where only Copilot is available.

Reversibility: two-way.

## Options and recommendation

- A. Add the Copilot milestone to rc.3 and move HITLD-189 and 191 to rc.3.1: rc.3 waits for the Copilot milestone with 190 and 404; rc.3.1 waits for 189 and 191 as well as 192 and 405.
- B. Make Copilot a release of its own after rc.3: rc.3 stays as it is.

Recommended: Add the Copilot milestone to rc.3 and move HITLD-189 and 191 to rc.3.1. As the owner decided.

## Answer

Recorded in the front matter once answered.
