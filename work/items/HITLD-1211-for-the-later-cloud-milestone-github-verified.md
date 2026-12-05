---
id: HITLD-1211
title: "For the later cloud milestone: GitHub-verified Copilot commits are accepted in pull-request mode, and the squash commit carries the Agent-Model trailer from the ledger"
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "A. Accept verified Copilot commits in PR mode: The DCO check accepts GitHub-verified Copilot-authored commits when the merge is by pull request; the squash commit carries the Agent-Model trailer from the ledger."
answered_at: 2026-12-02T04:28:07.539Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

How is commit provenance checked for commits the Copilot cloud agent makes?

The Copilot cloud agent commits as itself, signed by GitHub, without HITLD's trailers. The DCO check expects trailers and a sign-off. This is direction for the later cloud milestone; nothing is built in rc.3. The DCO change is owner-held.

Reversibility: two-way.

## Options and recommendation

- A. Accept verified Copilot commits in PR mode: The DCO check accepts GitHub-verified Copilot-authored commits when the merge is by pull request; the squash commit carries the Agent-Model trailer from the ledger.
- B. Require trailers from the agent: The cloud agent is told to add trailers; a commit without them fails the check.

Recommended: Accept verified Copilot commits in PR mode. The agent cannot be relied on to write trailers; the ledger is the record.

## Answer

Recorded in the front matter once answered.
