---
id: HITLD-1276
title: "Design a velocity feedback loop inside hitld: ledger signals, derived measures, the knobs hitld may turn by itself and the ones it proposes to the owner"
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
source_issue: 771
---

## Done when

- A design (a part of the design set, or a design item with a walk-through) states the signals (phase spans, system state, test cost, owner availability), the derived measures (`hitld ledger velocity`: lead and active lead time, share per phase, send-back rate, owner latency in and out of quiet hours, slot use, CI runs per PR, throughput), and which knobs hitld may change inside owner-set bounds (executor count between a floor and the cap, test cadence, merge-pass batching, hand-over timing, reminders and queue order, each a reversible ledger event) and which it must propose as a decision (the cap, review depth by risk class, merge delegation scope, skipping re-checks on main moves, standing batches, guard and CI changes).
- It states how it avoids tuning on noise: a minimum sample of 15 merged PRs in a class over at least two days, medians and p90s not means, a change threshold, one knob per window with a hold-out, bounded steps with an automatic roll-back, and every adjustment shown in the digest.
- The owner has answered the design's questions one at a time.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The velocity report found the biggest delay is the system standing still, and no part of hitld measures or adjusts itself against that. The signals and the safe knobs are known; the design is not written. It serves the owner, who wants hitld to improve its own flow within the rules.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. The design sketch is section 7 of the velocity report of 2026-11 (kept with the scratchpad material). Owner-held (design). Related: HITLD-595 and HITLD-596 (friction signals and the controller), HITLD-559 and HITLD-509 (executor count from measured use), HITLD-337 (dashboard flow view). Next release by default (the rc.2 freeze, HITLD-874).

Checked: velocity, feedback loop, self-tuning and knobs. Found HITLD-596 (a friction controller), HITLD-559 and HITLD-509, HITLD-1087 and HITLD-1088; none designs the velocity loop. No duplicate.

## Triage note, GitHub issue 771

GitHub issue 771 adds: per-branch gates should type-check per package and incrementally, not across the whole repository; a capacity budget could cap tooling, test and process work to a small share of executor slots (one in four) unless it unblocks feature work; the orchestrator could report the share of work that goes to features. The budget itself is a design choice for the owner.

Checked: searched work/items for the issue's terms (chief-of-staff triage, 2026-12-05); this item is the closest and does not yet cover it.
