---
id: HITLD-1273
title: Review depth follows the risk of the change, and the executor runs the review checklist before it reports
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- A change that touches only docs or skill text gets a light independent pass, and a change to core, the guard or the merge path gets the full review; review depth on owner-held paths stays the owner's call, and a test or a policy entry states the classes.
- The executor runs the review's checklist (the finding classes of the last ten reviews) inside its round and the report says so.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

49% of the PRs in the report needed two or more rounds; each round costs about 11 minutes of executor work and a median 27 minutes of gap (p90 490), and one PR ran six rounds and 2.05 million tokens. It serves the owner, whose review time and tokens go into rounds a self-check would have saved.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. From the velocity report of 2026-11. Neighbours: HITLD-931 (path-based review triggers), HITLD-981 (patch chains). Next release by default (the rc.2 freeze, HITLD-874).

Checked: review depth, risk class and checklist. Found HITLD-931, HITLD-981 and HITLD-1086; none sets review depth by risk or has the executor run the review checklist before it reports. No duplicate.
