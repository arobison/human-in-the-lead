---
id: HITLD-1113
title: Chief-of-staff approvals made since HITLD-855 are reclassified as delegated by appended correction events, and the digest shows owner and delegated counts apart
kind: work
state: done
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1112]
constraint_of: [HITLD-67 c1]
release_note: "Merge approvals are counted apart: the run's status gives merge_approvals (owner, delegated, reclassified) and the digest has a line for them. An approval recorded as the owner's that was given under the owner's delegation is reclassified by an appended merge-approval trust event for the same area, item and commit naming the acting role as decider and the delegating decision as basis; the original line stays, and it no longer counts in the clean run or the latency."
claimed_by: D-01M91MEWRVR4MYZE
---

## Done when

- The library reads a merge approval recorded as the owner's as delegated once an appended correction event (the trust log is append-only) names the acting role for the same area, item and commit, so it no longer counts in `clean_run` or the latency figure; `reclassifyPlan` and `describeCorrections` in `core/lib/merge/owner.mjs` print, without appending, the corrections a list of items would get, by delegation window, and the items not found.
- The digest and the merge status show owner approvals and delegated approvals as separate counts.
- A test shows a corrected approval no longer counts and the original line is unchanged.
- `npm run check` and `hitld work check` pass.

## Why

Owner decision HITLD-1096 (2026-11-29): delegated approvals stop counting toward autonomy and the past ones are reclassified. The record cannot be rewritten, so the correction is appended.

## Notes

Owner-held: trust record. Needs the ledger and trust-event item above for the acting-role field. The list of PRs approved by delegation is in the chief-of-staff digests.

Checked: searched work/items for reclassify, correction event and clean_run; none exists.

The append itself is not part of this change (decision HITLD-1298): after the merge, the chief of staff appends the corrections once through the library, with no new command. First the dry run: `reclassifyPlan(readTrustEvents(store), { items, windows })` with the windows `{ basis: 'HITLD-855', since: '2026-11-22T00:00:00Z', until: '2026-11-22T18:41:43.510Z' }` and `{ basis: 'HITLD-865', since: '2026-11-22T18:41:43.510Z' }` (when HITLD-865 was answered), printed with `describeCorrections`; then each planned event recorded with `recordTrustEvent` from the chief of staff's session. The append is recorded under a Result section of this item, by items and basis. A wrong entry needs a further correction: the log is append-only.

Checked: read decision HITLD-1298 (one-off append through the library) and HITLD-865's answered_at for the window boundary.

## Result

The one-off append ran once through the library, from the chief of staff's session, after a dry run the owner saw and the owner's own yes (decision HITLD-1298 for the method; the owner chose to reclassify all candidates when asked how). 73 items, 231 correction events (one per item, area and commit): 35 under HITLD-855 (from its answer time to the HITLD-865 answer time) and 196 under HITLD-865 (to the first trust line that carries requested_by, the first line the ledger v4 writer stamped). The candidates were every merge approval recorded as the owner's with no requested_by in that span. A second dry run found nothing left, and run status then read owner 45, delegated 73, reclassified 73.

Provenance was unrecorded: the ledger notes on those approvals all read "from the owner's own message", including those given under delegation, and the never-delegated file list does not match what was delegated then, so the label means "not verified as the owner's own". It can only lower the owner's counts and autonomy evidence. A wrong entry needs a further correction: the log is append-only.

The items (73): HITLD-758, HITLD-759, HITLD-789, HITLD-798, HITLD-799, HITLD-796, HITLD-255, HITLD-256, HITLD-258, HITLD-261, HITLD-795, HITLD-793, HITLD-792, HITLD-806, HITLD-292, HITLD-286, HITLD-898, HITLD-899, HITLD-933, HITLD-934, HITLD-807, HITLD-978, HITLD-1002, HITLD-935, HITLD-976, HITLD-920, HITLD-936, HITLD-1010, HITLD-1019, HITLD-839, HITLD-853, HITLD-821, HITLD-838, HITLD-880, HITLD-269, HITLD-285, HITLD-284, HITLD-937, HITLD-921, HITLD-272, HITLD-953, HITLD-820, HITLD-824, HITLD-841, HITLD-823, HITLD-995, HITLD-274, HITLD-1037, HITLD-387, HITLD-1050, HITLD-877, HITLD-1051, HITLD-1052, HITLD-1013, HITLD-1015, HITLD-1020, HITLD-1054, HITLD-1046, HITLD-1029, HITLD-1047, HITLD-871, HITLD-1053, HITLD-1086, HITLD-1077, HITLD-872, HITLD-1001, HITLD-1111, HITLD-1115, HITLD-1041, HITLD-1125, HITLD-1193, HITLD-1112, HITLD-938.
