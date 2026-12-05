---
id: HITLD-1330
title: A decision the owner deferred until an open item finishes is still listed and offered as waiting on the owner
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
source_issue: 763
---

## Done when

- Deferring is recorded: the decision `needs` the item, and a ledger event says why.
- The digest and `rights pending` list such a decision as waiting on that item and offer it again only once the item closes.
- A test covers both.
- `npm run check` and `hitld work check` pass.

## Why

GitHub issue 763: the owner answered a decision by choosing to run an investigation first, and the digest kept listing it for days and the rights check kept offering it, so the owner answered twice. On main `pendingDecisions` (core/lib/rights/pending.mjs) takes every open decision and never reads its `needs`. Asking the owner a settled question is an anti-goal.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Related: HITLD-543 (a re-ask on resume, a different cause). Owner-held: decision rights.

Need:
- Asked: bug: Digest re-asks a decision the owner already deferred until a dependent item finishes (GitHub issue 763)
- Need: A question the owner has settled is not put to them again.
- Who else: one data point
- Options: record the deferral and list the decision as waiting on the item; do nothing and the owner re-answers; a general `waiting on` state for any decision
- Recommended: record the deferral and list it as waiting on the item (the literal request) because it meets the need with the least that was asked

Checked: defer until, waiting on item, decision depends on, re-ask, pending decisions, digest; HITLD-543 is a re-ask on resume.
