---
id: HITLD-1228
title: Until the sandbox lands, a Copilot executor gets public items only, enforced by the dispatch and the guard
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c2]
---

## Done when

- Dispatch refuses to give a Copilot executor an item whose classification is above public, and a test shows the refusal and its reason.
- The guard denies a Copilot executor's read of a path the policy marks above public (the hardened hook), and a test shows a read of a confidential file is denied.
- The rule is removed by the policy only when the sandbox of HITLD-955 is in place and proven, and the item says which check shows that.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The owner decided the sandbox lands in rc.3 with an interim public-only rule until it does. Without the rule a Copilot executor, whose guard is the only boundary, could read what a sandbox would have kept out. It serves the owner, who keeps private material private.

## Notes

From the decisions HITLD-1219 (the roadmap) and HITLD-1210 (clearance by surface). Related: HITLD-955 and HITLD-959 (the sandbox and the placement design), HITLD-637 (channel clearances in the person-level settings).

Checked: searched work/items for public-only, sandbox and clearance. Found HITLD-955 and HITLD-959 (the sandbox), HITLD-637 and HITLD-620 to 638 (clearances); none states an interim public-only rule for Copilot. No duplicate.
