---
id: HITLD-1084
title: A pull request is routed to the owner by what the change does, not only by which paths it touches
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
---

## Done when
- A design note says which kinds of change need the owner's own yes (behavior of a guard, rights, store or merge path; a skill's rules) and which a delegated approval can cover (wording and comment-only edits to the same files), and how a tool tells them apart without trusting the author.
- The owner approves the design in a question box before any code; then a work item builds it.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Today the route rule sends every pull request touching a skill or merge-path file to the owner, wording nits included; about 20 pull requests in the 2026-11 run went to the owner's own yes. [Guessing: whether a change's kind can be decided safely by a tool.]

## Notes

A design item; the question to the owner comes before any code. Related: HITLD-855, 865 (delegation by hand), HITLD-872, HITLD-1074. Owner-held: policy and route rule.
