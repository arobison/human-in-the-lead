---
id: HITLD-1349
title: The report check refuses a commit line whose hash is not a commit on the branch
kind: work
state: proposed
created: 2026-12-06
project: HITLD-15
constraint_of: [HITLD-404 c1]
---

## Done when

- `hitld work close` and the report check refuse a report whose `commit:` line names a hash that is not a commit on the branch (checked with `git cat-file -e` against the branch's own history), and say so in the refusal.
- A test shows an invented full hash is refused and the branch's real tip is accepted.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The HITLD-1326 executor's first round-1 report named a full 40-character hash for its fix commit that was made up (`6178ecd6a2c1e1c4e2c1f1e3b5c0e0e0b0a0a0a0`); the real commit was `6178ecd632631e5a6e745aef812747842e87bc47`. The executor corrected it in the next report, and the orchestrator and chief of staff checked the head against the remote. A report whose commit line cannot be found would otherwise send a reviewer to a commit that does not exist.

## Notes

Checked: HITLD-1342 (reconcile), HITLD-1318 (brief text); no item checks the hash on the commit line. Touches the report check: owner-held before merge.
