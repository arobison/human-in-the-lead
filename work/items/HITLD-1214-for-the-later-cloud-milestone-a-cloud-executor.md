---
id: HITLD-1214
title: "For the later cloud milestone: a cloud executor's identity comes from a dispatch record it cannot write, the claim is a ledger entry, and the orchestrator never pushes a branch"
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "A. Dispatch record and ledger claim: Identity from the dispatch record (HITLD-868), claim in the ledger, budget cap from the record; falls back to an orchestrator-pushed claim branch if P3 shows a record the sandbox cannot write is not possible."
answered_at: 2026-12-02T04:28:23.918Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

How does a Copilot cloud executor claim an item and prove who it is?

HITLD-868 plans an identity record the executor cannot write; HITLD-791 covers a Claude cloud executor pushing its own claim branch. Whether a sandbox can be denied a write to such a record is probe P3, not run. Direction only; cloud executors are out of rc.3.

Reversibility: two-way.

## Options and recommendation

- A. Dispatch record and ledger claim: Identity from the dispatch record (HITLD-868), claim in the ledger, budget cap from the record; falls back to an orchestrator-pushed claim branch if P3 shows a record the sandbox cannot write is not possible.
- B. Orchestrator pushes a claim branch: The orchestrator pushes the claim branch for each cloud dispatch.

Recommended: Dispatch record and ledger claim. Keeps the orchestrator from pushing branches and fits HITLD-868.

## Answer

Recorded in the front matter once answered.
