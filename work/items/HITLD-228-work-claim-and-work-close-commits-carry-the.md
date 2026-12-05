---
id: HITLD-228
title: work claim and work close commits carry the Agent-Role, Agent-Model and Agent-Effort trailers
kind: work
state: planned
created: 2026-11-16
project: HITLD-15
needs: [HITLD-203]
constraint_of: [HITLD-191 c2]
source_issue: 748
---

## Why

`hitld work claim` and `hitld work close` write commits with only the `Work-Item` and `Dispatch` trailers (`core/lib/tracker/files/claims.mjs` line 208). The executor contract and the brief ask for `Agent-Role`, `Agent-Model` and `Agent-Effort` on every commit, so an executor following the brief has to amend its own claim and close commits. D-15 did, on unpushed commits. Reproduce: run `work claim` as an executor, then `git log -1 --format=%B`.

## Done when

- The claim and close commits carry `Agent-Role`, `Agent-Model` and `Agent-Effort` whenever the executor's environment names them (`HITLD_ROLE`, and the model and effort the session reports), and say so in their output when they cannot.
- A test runs `work claim` and `work close` as an executor and checks all five trailers.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Notes

Found by the executor of HITLD-140 (dispatch D-15) and relayed by orch-1; filed under HITLD-181. Related to HITLD-203 (the model ID in the trailer), which settles what the model value holds.

## Triage note, GitHub issue 748

GitHub issue 748 adds: on main `Agent-Role: executor` is now written by claim and close (HITLD-1037), but Agent-Model and Agent-Effort are not, while skills/execute/SKILL.md still says to commit with all five trailers; the skill and the code disagree.

Checked: searched work/items for the issue's terms (chief-of-staff triage, 2026-12-05); this item is the closest and does not yet cover it.
