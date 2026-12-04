---
id: HITLD-1096
title: Delegated approvals stop counting toward earned autonomy; past ones are reclassified
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Stop and reclassify: Delegated approvals are recorded with the acting role as decider and no longer count toward clean_run; approvals since 2026-11-22 are corrected by appended events; the digest shows owner and delegated counts apart."
answered_at: 2026-11-29T05:05:25.176Z
answered_via: question-tool
answered_by: owner
---

## Question

Should chief-of-staff approvals under HITLD-855/865 stop counting as owner approvals in the trust record, with those made since 2026-11-22 reclassified?

Today a delegated approval is written as an owner merge-approval and clean_run counts it, so the system earns its own unlock from its own yeses (core/lib/merge/owner.mjs). The trust log is append-only, so reclassifying means appended correction events. HITLD-1075 design read.

Reversibility: two-way.

## Options and recommendation

- A. Stop and reclassify: Delegated approvals are recorded with the acting role as decider and no longer count toward clean_run; approvals since 2026-11-22 are corrected by appended events; the digest shows owner and delegated counts apart.
- B. Stop counting going forward only: New delegated approvals stop counting; past ones stay as written.
- C. Keep counting: Delegated approvals keep counting as owner approvals.

Recommended: Stop and reclassify. Autonomy has to be earned from the owner's own decisions, and the past record should say what it was.

## Answer

Recorded in the front matter once answered.
