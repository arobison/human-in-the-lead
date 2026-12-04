---
id: HITLD-1254
title: "`hitld rights digest` also lists each owner yes, each delegated approval, each tracker-only merge and each sighting since the last digest, and a check finds any approval or merge with no ledger record"
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- `hitld rights digest --full` (and the digest `hitld dashboard` writes) lists, besides the questions, calls made and merges it already shows, since the last digest marked: each merge approval with who requested it, who is accountable and who acted (owner's own yes and delegated apart), each tracker-only merge by a chief of staff (from the merge's trailers in git), each call logged without asking (`rights log`), each answered decision, each sighting and friction event, and each item the chief of staff filed, and the short lists are not cut to a count (today the one-screen digest omits 124 merged items and 16 calls); every line links its item, branch or pull request. It reads records only, and a test with a fixture ledger and a fixture git history shows each kind.
- A check (`hitld work sweep` or the run report) names any merged pull request with no `merged` or `merge-approved` ledger event, and any chief-of-staff merge commit with no approval event, so the digest cannot depend on what the chief of staff remembers.
- The chief of staff skill says the digest is generated, never written from memory, and that a mistake or correction is recorded as a sighting at the moment it is seen (HITLD-1252).
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The owner asked on 2026-12-04 where the chief of staff's digest notes should live so a compaction cannot lose them, and asked for a systems answer. The ledger already holds the facts (123 merge-approved events with requested_by, accountable and acted_by; asked, answered, logged and merged events), and the design describes the digest as a view over records (design 2.x, attention budget), and `hitld rights digest` (HITLD-35) prints a one-screen version, but it shows merged items and calls only as counts and omits who approved, tracker-only merges and sightings, and no digest has ever been marked sent (`no earlier digest`), so the chief of staff kept a hand list that duplicates the records and lives only in a session. It serves the owner, who reads one digest and must be able to trust it.

## Notes

Owner's answer of 2026-12-04, taken from the question tool: generated digest, mistakes recorded as sightings. Builds on HITLD-1113 (approvals reclassified as delegated; the digest shows owner and delegated counts apart) and HITLD-35 (notification digests, done); the rule that nothing is kept in a scratchpad is HITLD-1252. A first-sighting security finding stays out of the digest as `work sighting --security` already does. rc.3, by the owner's decision [HITLD-1263](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1263-the-generated-digest-ships-in-rc-3.md) (the rc.2 freeze, HITLD-874).

Checked: searched work/items for digest, ledger summary, delegated, sighting. Found HITLD-35 (`rights digest`, done: questions, calls and merges, one screen), HITLD-1113 (reclassify past approvals; the digest shows owner and delegated counts), HITLD-84 (attention budget, done), HITLD-993 and HITLD-1087 (the digest shows context size and test wall clock); none lists approvals by who acted, tracker-only merges and sightings, or checks that each has a record. No duplicate.
