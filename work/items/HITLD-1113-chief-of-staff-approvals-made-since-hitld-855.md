---
id: HITLD-1113
title: Chief-of-staff approvals made since HITLD-855 are reclassified as delegated by appended correction events, and the digest shows owner and delegated counts apart
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1112]
constraint_of: [HITLD-67 c1]
release_note: "Merge approvals are counted apart: the run's status gives merge_approvals (owner, delegated, reclassified) and the digest has a line for them. An approval recorded as the owner's that was given under the owner's delegation is reclassified by an appended merge-approval trust event for the same area, item and commit naming the acting role as decider and the delegating decision as basis; the original line stays, and it no longer counts in the clean run or the latency."
claimed_by: D-01M91MEWRVR4MYZE
---

## Done when

- Appended correction events (the trust log is append-only) name each merge approval made by the chief of staff since 2026-11-22 under HITLD-855 and HITLD-865, so they no longer count in `clean_run` or the latency figure.
- The digest and the merge status show owner approvals and delegated approvals as separate counts.
- A test shows a corrected approval no longer counts and the original line is unchanged.
- `npm run check` and `hitld work check` pass.

## Why

Owner decision HITLD-1096 (2026-11-29): delegated approvals stop counting toward autonomy and the past ones are reclassified. The record cannot be rewritten, so the correction is appended.

## Notes

Owner-held: trust record. Needs the ledger and trust-event item above for the acting-role field. The list of PRs approved by delegation is in the chief-of-staff digests.

Checked: searched work/items for reclassify, correction event and clean_run; none exists.
