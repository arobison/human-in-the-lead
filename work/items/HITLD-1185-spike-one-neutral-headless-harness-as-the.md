---
id: HITLD-1185
title: Spike one neutral headless harness as the carrier for a non-Claude verifier, and report the places the core assumes Claude Code
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
needs: [HITLD-616]
constraint_of: [HITLD-567 c3]
---

## Done when

- One neutral headless harness runs the fixture end-to-end scenario with a non-Claude model in the adversary, reviewer or acceptance-author role.
- The report lists each place the core assumed Claude Code, and seeded-bug detection per model.
- Its headless behavior and usage reporting, unread in the source report, are recorded.
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

Same-family checking shares blind spots, and every built enforcement is Claude Code's. HITLD-616 designs executors first; the owner chose verifier-first (HITLD-1168). Decision HITLD-1168, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

Proposed: follows the HITLD-616 walk-through. Public items only until enforcement is proven (design 15.3). A non-Claude verifier is not a condition of the first unlock (HITLD-1176).

Checked: searched work/items for verifier, headless and neutral harness; HITLD-616, 640 and 643 design executors and the Copilot adapter; none spikes a carrier.
