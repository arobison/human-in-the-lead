---
id: HITLD-1311
title: A run resumed on a cloud VM leaves the machine setup done, so the dispatch plan offers its slots without a manual machine detect
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
---

## Done when

- After `hitld run resume` on a cloud VM, `hitld refill` and the dispatch plan do not list setup `machine` as missing, with no manual `hitld machine detect --write`, and a test shows it.
- `npm run check` and `hitld work check` pass.

## Why

orch-24 found, after completing a blocked round, that refill listed setup missing `machine` and the plan offered no slots until it ran `hitld machine detect --write` (reported as cloud-vm), after which the plan offered four. Why run resume left setup not done on a cloud VM was not found.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Suggested by orch-24. Related: HITLD-38.

Checked: searched work/items for machine detect; found HITLD-38 (the detection command), HITLD-148 and HITLD-258 (cloud session start and first-run settings); none says resume sets the machine up.
