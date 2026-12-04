---
id: HITLD-1141
title: The project policy gets a delegated_approvals entry for core, evals and tracker areas until 2026-12-13
kind: work
state: done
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

Built (D-01M91NN438KE0QR5): the entry's `decision` is HITLD-1140, the Delegated-by trailer's value, and its `until` is 2026-12-13 under HITLD-1293. The entry's schema has no field for a second decision or for the grantee, so HITLD-1293 is recorded here and in the commit, and the chief of staff is the grantee because only that role may run `--delegated-by`. The owner narrowed the subareas in review (D-01M91QEH3JNFQQRK) to `core/lib/cadence`, `core/lib/friction`, `core/lib/sighting`, their exact plugin-copy folders, `evals/README.md` and `work/items`, as exact paths, since a `**/` prefix also matches a nested path. digest, kb and `core/test/*.test.mjs` wait for the owner: the test glob covers the guard, delegation, dco, security and release tests, kb is the merge queue's check, and the digest is how the owner sees delegated approvals. core/test/merge-delegation.test.mjs checks the entry against this policy file. The digest's new delegations part lists an entry in its last seven days.

Checked: searched work/items for delegated_approvals, delegations ending and digest; HITLD-1294 changes how an entry ends, HITLD-1096 and HITLD-1097 count delegated approvals apart; none shows an entry's last day in the digest.
