---
id: HITLD-1336
title: HITLd warns when executors and merge trains compete for the same cores, and says when a higher executor cap is not raising merged work
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
source_issue: 768
---

## Done when

- The orchestrator's status and plan report merged work per executor hour and the wait from report to merge, and say when raising the cap has lowered the first or raised the second.
- A warning names the contention when failing merge trains coincide with the executor count exceeding what the machine ran tests with.
- `npm run check` and `hitld work check` pass.

## Why

GitHub issue 768: on one machine a higher executor cap raised total executor time but not merged work per day, finished branches piled up unmerged and most merge trains failed, and HITLd gave no sign the parallelism was hurting throughput. On main HITLD-1046 holds starts when the merge backlog is full, but nothing reports the effect of the cap or warns about competing for cores.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Related: HITLD-559 (executor count follows measured headroom, issues 668 and 669), HITLD-1011, HITLD-204, HITLD-1276 (velocity feedback loop).

Need:
- Asked: friction: Raising the executor cap on one machine added contention, not merged work (GitHub issue 768)
- Need: The executor count follows what the machine can merge, and the owner can see when it does not.
- Who else: issues 668 and 669 (load-aware admission)
- Options: report throughput and warn on contention; do nothing and ask afterwards; make the cap follow measured headroom (HITLD-559)
- Recommended: report throughput and warn on contention (the literal request), with the headroom cap left to HITLD-559 because it meets the need with the least that was asked

Checked: executor cap, contention, headroom, throughput, merge train; HITLD-559 sets the count from headroom but does not report or warn.
