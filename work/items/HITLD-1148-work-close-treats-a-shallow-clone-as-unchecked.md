---
id: HITLD-1148
title: work close treats a shallow clone as unchecked wherever its walk reaches the shallow boundary, and the execute skill says to report trailers_unchecked
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c?]
claimed_by: D-01M91NQRD7YG53FG
---

## Done when

- `hitld work close` treats the trailer check as unchecked (and says so) whenever the commits it walks reach a commit named in the repository's shallow file, not only when the branch shares no commit with a main ref. A test builds a branch that merged main from several commits back, clones it with `--depth 5 --no-single-branch`, and shows the close does not refuse main's own untrailered commits.
- When the close passes with `trailers_unchecked`, the output says so in words, and the execute skill and the brief tell the executor to put that line under deviations in its report.
- The test for the exact main ref match (`origin/x/main`) fails on the earlier glob, or is dropped as redundant.
- The skill wording reaches main only with the owner's own yes. `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The independent read of PR 725 (HITLD-1001, head 473c2037) reproduced it: a long-lived fix-round branch that merged main, cloned shallow, still has a merge base with main, so the new check treats it as checked while the walk lists main's own untrailered commits and the close refuses them wrongly. The pass path only shows as a JSON key with exit 0, so an executor in the common cloud clone would not see it. Test 11 passes on the old code, so it does not pin the exact-ref change.

## Notes

Owner-held: skill text and `work close` (HITLD-1001's files). Follow-up to HITLD-1001; build after PR 725 merges.

Checked: searched work/items for shallow, trailers_unchecked and refuseUntrailered; no item names them. HITLD-1001 is the parent; HITLD-1078 covers a follow-up session pushing its branch, not this check.
