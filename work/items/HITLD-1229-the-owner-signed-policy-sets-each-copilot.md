---
id: HITLD-1229
title: "The owner-signed policy sets each Copilot surface's clearance: internal for local and cloud-sandbox sessions, public for Actions and Automations, confidential only by explicit grant"
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c2]
---

## Done when

- The policy names a clearance per session surface, with the three defaults of the decision HITLD-1210, and the dispatch reads it; a test shows an item above a surface's clearance is not dispatched to it.
- A grant of confidential to one session is explicit, owner-signed and logged, and a test shows no default or fallback grants it.
- The change that adds the clearances is made through the owner-signed policy path (HITLD-637), and the item names the policy lines the owner signs.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Which data a session may see depends on where it runs, and Copilot adds surfaces (local, cloud sandbox, Actions, Automations) that differ in exposure. The owner decided the defaults; they need one place in the policy. It serves the owner, who signs the policy.

## Notes

The decision HITLD-1210. Owner-held (policy, rights). Related: HITLD-637, HITLD-1219 (the interim public-only rule applies first).

Checked: searched work/items for clearance, channel clearance and Copilot. Found HITLD-637 and the classification items HITLD-620 to 638 (the person-level clearance check; none names Copilot surfaces), HITLD-643. No duplicate.
