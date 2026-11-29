---
id: HITLD-1137
title: Executor commits can carry the Agent-Model trailer without breaking the session rule that forbids model identifiers in commit messages
kind: work
state: dropped
reason: "Dropped by the owner on 2026-11-29 (decision HITLD-1152): HITLD-203 stands, so the Agent-Model trailer keeps carrying the model ID and the brief tells executors to add it; a missing trailer is a compliance problem the chief of staff watches."
created: 2026-11-29
project: HITLD-15
---

## Done when

- The design says one way to record the model on an executor commit that does not conflict with a harness rule against model identifiers in commit messages (for example the dispatch ledger as the source, with the trailer optional), and decision HITLD-203's wording is brought in line.
- The contract, brief template and check no longer require a trailer an executor session may not write. `hitld work check` passes.

## Why

The HITLD-1114 executor left `Agent-Model` out of its commits because its session rules forbid model identifiers in commit messages, which contradicts HITLD-203 (trailer carries the model ID).

## Notes

Owner-held: contract text. Pre-existing conflict, seen again 2026-11-29.

Checked: searched work/items for Agent-Model and Agent-Effort; HITLD-203, 228 and 14 set the trailer, none handles the conflicting session rule.
