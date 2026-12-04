---
id: HITLD-1277
title: The claims in the design items that cite the literature landscape report are re-checked against its second-round corrections
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- HITLD-1073, HITLD-1074, HITLD-1075 and the Fable-design items HITLD-1165 to 1189 that cite the landscape report are re-read against the seven corrections of the second round (Gloaguen et al. is an ICLR 2026 workshop poster, not the main conference; MetaGPT is a poster, not an oral; Escalation channels is a NeurIPS 2026 workshop paper; Peralta et al. found 79.1% of merges had no observable interaction; Aligning AI Teams tested Anthropic models only, and its team safety gap on the sepsis task grew with capability, about -59 points for the newest model), and each claim that no longer stands is corrected.
- The landscape report and the second-round corrections are in the repository where the items can cite them (the report 'Fable design implications.md' is cited but not in the checkout).
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Design items rest on research claims that the second pass overturned or qualified, and the report they cite is not in the repository. It serves the owner, who decides on evidence.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. The corrections are the second-round note of 2026-11-28 (kept with the scratchpad material). Unverified in that round: SWE-agent at NeurIPS 2024, AgentCoder's venue, Voria et al.'s acceptance. Next release by default (the rc.2 freeze, HITLD-874).

Checked: landscape report, workshop paper and Fable design implications. Found HITLD-1073, 1074, 1075 and 1165 to 1189 (they cite the report); none records the second-round corrections. No duplicate.
