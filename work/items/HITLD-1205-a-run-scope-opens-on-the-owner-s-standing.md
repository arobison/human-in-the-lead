---
id: HITLD-1205
title: A run scope opens on the owner's standing answer only, so a later correction or a same-time duplicate keeps it closed
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
---

## Done when

- `core/lib/run/scope.mjs` (around line 408) opens a run scope only on the decision's standing answer: the latest answered event that is not a correction, not corrected by any later event, and not tied with another answered event at the same time. Where that is ambiguous the scope stays closed and the refusal says why.
- A test covers a corrected latest answer, a same-time duplicate and a stray `logged` correction; each keeps the scope closed. The existing tests still pass.
- The scope check uses the same lookup the merge checks use, or states why it cannot.
- `npm run check` and `hitld work check` pass.

## Why

A run scope is the owner's yes to run work unattended. Its lookup takes the latest non-correction answered event and ignores later corrections and same-time duplicates, the class of hole PR 773 closed for the merge answer checks. It is not on the merge path, but a corrected "no" should not leave a scope open. It serves the owner, who ends or corrects a scope and expects it to stay ended.

## Notes

From the independent re-review of PR 773 (HITLD-1128: The tracker-only answer check ignores answered events that a correction supersedes, and its tests cover a non-owner answerer), nit N3. [Likely] reachable only through a hand-edited ledger, since the rights flow writes one answered event per decision. Run scope is rights/guard-adjacent, so owner-held at merge. Next release by default (rc.2 is frozen, HITLD-874).

Checked: searched work/items for the run scope lookup, scope.mjs and answered-event corrections; HITLD-1065 (a run scope's refusals name their true cause) concerns refusal wording, not which answer stands. No duplicate.
