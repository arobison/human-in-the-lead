---
id: HITLD-1141
title: The project policy gets a delegated_approvals entry for core, evals and tracker areas until 2026-12-13
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
needs: [HITLD-872]
constraint_of: [HITLD-67 c1]
claimed_by: D-01M91NN438KE0QR5
---

## Done when

- `.hitld/policy.json` (the project's `merge.pull_request.delegated_approvals`) gets one entry that names the chief of staff, the delegable `subareas` (HITLD-1143: folders or globs under `core`, `evals` and the tracker files under `work/`, listed for the owner's yes in the pull request, since a path under none of them is refused), and `until` 2026-12-13 (extended from 2026-12-06 by the owner, decision HITLD-1293), recorded with its basis (decisions HITLD-1140 and HITLD-1293).
- The never-delegated list from HITLD-872 still refuses guard, hooks, policy, rights, skills, agents, contracts, design rules, the merge path, schemas, store, dco, release and credential paths even where the areas cover them. A test or a dry-run of `merge approve --delegated-by` on a sample PR shows both: an ordinary core change is accepted and a merge-path change is refused.
- The entry's last day shows in the owner's digest the week before it lapses, so the owner can renew or let it end.
- `npm run check` and `hitld work check` pass.

## Why

The owner chose the scope on 2026-11-29 (decision HITLD-1140): core, evals and tracker until 2026-12-06; on 2026-12-04 the owner extended the end to 2026-12-13 (HITLD-1293). PR 719 (HITLD-872) builds the mechanism but ships no entry, so no delegation applies until the policy carries one.

## Notes

The date is a stopgap: the schema holds only a last day. The owner said on 2026-12-04 that dates do not fit this way of working and the token budget is the limit; HITLD-1294 makes an entry end by a release or a count instead.


Owner-held: policy change. Lands after HITLD-872 merges. Delegated approvals are listed in the owner's digest and counted apart from the owner's own (HITLD-1096, HITLD-1097).

Checked: searched work/items for delegated_approvals, delegated approval and until; only the new decision HITLD-1140 names the entry. HITLD-855 and HITLD-865 set the rule, HITLD-872 builds the mechanism, none files the entry.
