---
id: HITLD-1294
title: A delegated approval ends by a release or a number of merges, not by a calendar date
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- A `delegated_approvals` entry can end at a release (it lapses when that release item is done), after a number of merges approved under it, or at a token figure spent since it took effect, as well as at a date; the schema, the merge-approve check, the digest line that warns before it lapses, and the policy guide say which.
- The skills and the digest speak of an entry's end in those terms; a calendar date stays only as an optional outer limit.
- A test covers an entry that lapses at a release being done, one that lapses after its count, and the refusal of an approval under a lapsed entry. `npm run check` and `hitld work check` pass.

## Why

The owner said on 2026-12-04, while HITLD-1141's end date was put to them: "why are we talking about dates? dates don't really make sense in this style of working...token budget is really the limiting fuel here". Work here is paced by the token budget, not the calendar, so a delegation that stops on a date can lapse in the middle of a release or outlive the work it was meant for. Today the policy schema holds only a last day (`until`), so HITLD-1141 uses one as a stopgap (HITLD-1293, 2026-12-13).

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Related: HITLD-1141 (the entry that uses the date), HITLD-1140 (the owner's scope decision), HITLD-1242 to HITLD-1245 (wall-time and budget in the digest and the orchestrator's pacing).

Checked: delegated_approvals, until, lapse. Found HITLD-1141 (builds the entry with an `until` date), HITLD-1140 (the decision), HITLD-872 (the mechanism, dated); no item moves the end off the calendar. No duplicate.
