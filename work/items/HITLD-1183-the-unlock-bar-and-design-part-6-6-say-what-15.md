---
id: HITLD-1183
title: The unlock bar and design part 6.6 say what 15 merges aged 7 days can and cannot show, and 6.6 no longer lists a random audit sample
kind: work
state: planned
created: 2026-11-30
project: HITLD-15
constraint_of: [HITLD-566 c2]
---

## Done when

- Design part 6.6 matches the decision: no random audit sample (HITLD-477), reasons recorded and canaries run (HITLD-1166).
- HITLD-478's bar is restated in the design with what it can show: 15 merges bound the failure rate only below about 18 percent at 95 percent confidence, and clean means no one noticed in 7 days.
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

The design still lists a random audit sample that decision HITLD-477 removed, and the bar is stated as if it proved reliability. Decision HITLD-1166, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

Owner-held: design-rule text, by a curator executor and the owner's own yes.

Checked: searched work/items for 6.6, unlock bar and audit sample; HITLD-1074 names it, no item edits the text.
