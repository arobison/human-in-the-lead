---
id: HITLD-1078
title: "A follow-up executor session on an existing claim branch can push that branch, and a guard refusal names its cause"
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
---

## Done when
- A test starts a follow-up session on a branch whose claim was made by an earlier session, and its push of that branch is allowed by the guard (HITLD-793 still denies every other push).
- A refused push or git command says which rule refused it (budget stop, no claim commit on the branch, another ref), so the orchestrator does not guess.
- A test shows a push that saves finished work is never blocked only because the session has reached its token budget, or the item records why that is unsafe (decided with HITLD-1076).

## Why

On 2026-11-29 the HITLD-871 round-3 executor committed its work locally (8cd5b06) and could not push it in four forms, then lost the ability to run any git command. The commit exists only in that container. [Likely: the cause is the budget stop or the missing claim commit on a follow-up session; not confirmed.]

## Notes

Related: HITLD-793 (done, the claim-branch push), HITLD-856 (guard reads command text), HITLD-1076 (budget stop). Owner-held: guard change. Find the cause first, then decide the fix; a one-line contract rule that executors push after each logical commit may be enough.

## Amended 2026-11-29 (HITLD-1076 design)

The wrap hook's own-branch push meets the same refused-push cause, so this item's fix and its refusal text are a dependency of the hook push working in a follow-up session.

Checked: searched work/items for the same change before amending; no duplicate.
