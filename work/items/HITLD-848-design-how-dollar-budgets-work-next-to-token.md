---
id: HITLD-848
title: Design how dollar budgets work next to token budgets and the plan-percent gate
kind: work
state: planned
created: 2026-11-22
project: HITLD-15
constraint_of: [HITLD-192 c3]
---


## Why

Budgets today are tokens (the run scope's `budget_tokens`, the per-dispatch cap the HITLD-782 hook counts) and plan-percent (the weekly Claude limit and its reserve); quota limits can name a `usd` unit but nothing budgets dollars per run, item or project. On a subscription the harness's dollar figure is an API-equivalent estimate, so dollars are an efficiency and comparison measure unless the owner pays by the token.

## Done when

- The owner decides, in a design walk-through one question at a time: whether dollars are a budget or only a report; the scopes (run, item, project, week); hard or soft; how dollars relate to the plan-percent gate and the reserve; and what happens at a limit.
- The answers are recorded as decisions, and design part 12 and the policy schema say them through the curator job; build items follow, each under a milestone.
- `hitld work check` passes.

## Moved out of rc.2 on 2026-11-22

Moved from Consumer live (HITLD-67) on the owner's decision HITLD-874, after the plan review found rc.2 could not converge. It keeps its other milestone links.

## Amended 2026-11-29 (HITLD-1076 design)

Later, needs the cloud probe (HITLD-165): a learned `k` (plan percent per cost unit) from usage readings against the ledger's cost; the gate refuses a start whose cap times `k` is above `dispatch.max_headroom_share` (0.25) of the headroom above the reserve; at quota STOP in-flight executors wrap. Aside: design 12.5 says the reserve is 25% and the schema says 0.1; reconcile that.

Checked: searched work/items for the same change before amending; no duplicate.
