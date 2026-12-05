---
id: HITLD-1151
title: The first orchestrator session after HITLD-1115 lands records whether the committed permission rules still apply after the owner-typed store attach
kind: work
state: done
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1115]
constraint_of: [HITLD-67 c1]
---

## Done when

- The first orchestrator session that runs after HITLD-1115 lands records, in its report or in a note on HITLD-804, tagged observed, whether the `Bash(hitld merge)` and `Bash(hitld store pull|push|status)` allow rules skipped the permission prompt after the store repository was attached mid-session by the owner.
- If they did not skip it, the result is filed as a finding (a work item) before any design text claims otherwise.
- `hitld work check` passes.

## Why

HITLD-1114 could not observe the second-repository case, and the cloud documentation says only a one-repository session reads the committed settings file. HITLD-1115's own fourth Done-when line cannot be observed before it lands, so it moved here and 1115 can close done.

## Notes

Observation only; no code. Owner-held changes follow only if the rules did not hold.

Checked: searched work/items for known-safe, second-repository, store attach and the settings file; only HITLD-1114, 1115, 804 and 805 mention the case, and none is an item for the observation.

Result (2026-11-30): observed in orch-22 that the allow rules did not stop the permission denial (note on HITLD-804). Filed as HITLD-1203, which also holds the question of whether a peer-sent go is the cause.

