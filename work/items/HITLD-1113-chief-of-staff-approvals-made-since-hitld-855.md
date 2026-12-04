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
