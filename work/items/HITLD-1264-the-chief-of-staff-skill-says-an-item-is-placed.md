---
id: HITLD-1264
title: The chief of staff skill says an item is placed in a release by the release item's `needs` or the item's `constraint_of`, never in prose, and a check finds a decision that names a release for an item the release does not need
kind: work
state: in-progress
created: 2026-12-04
project: HITLD-15
constraint_of: [HITLD-67 c?]
claimed_by: D-01M91M1Y7NJN4NAS
---

## Done when

- The chief of staff skill (and the orchestrate skill and the guide where they speak of roadmap moves) says that placing an item in a release is done by editing the release item's `needs` (for example HITLD-400 for rc.3) or the item's `constraint_of` to a milestone clause the release needs, in the same change that records the decision, and that a sentence in a note or a decision is not a placement.
- `hitld work check` (or the sweep) names a decision that says an item ships in a release, in rc or version words, when `hitld work show` shows the item reaches no release item that names that release, with a test.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

On 2026-12-04 the chief of staff recorded a decision that the signing fix ships in rc.3 and wrote it only in prose; the item still reached no release until the owner pointed at the `needs` fields. Release placement is how the queue orders work, so a prose placement is no placement. It serves the owner, who relies on the release chain to say what ships when.

## Notes

From the owner's correction of 2026-12-04. The skill text is owner-held (a skill change reaches main only with the owner's own yes). The case: decisions HITLD-1260 and HITLD-1263 said rc.3 while HITLD-400's `needs` did not name HITLD-333 or HITLD-1254; the chief of staff fixed the `needs` after the owner's correction. rc.2, by the owner's decision [HITLD-1265](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1265-the-placement-rule-skill-item-joins-rc-2.md) of 2026-12-04, out of the rc.2 freeze (HITLD-874).

Checked: searched work/items, the chief-of-staff skill and docs/guide for placement, release needs, constraint_of and roadmap move. Found HITLD-1219 and HITLD-974 (decisions that moved items between releases), HITLD-400 and HITLD-137 (release items), and the skill's line on the queue order from the release chain; none says that a placement is made by editing `needs` or `constraint_of`, or checks a decision's release words against them. No duplicate.
