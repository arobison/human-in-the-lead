---
id: HITLD-1094
title: "Design a provenance scan for agent-written changes: what it checks, where it runs, and what a hit does"
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-64 c?]
---

## Done when

- A design note (a section in design part 6, with the rule text for part 9 and the Q20 text) says, for code an agent wrote, what the scan checks (verbatim matches against known sources, licence headers, new dependencies' licences), where it runs (the executor before it reports, the merge queue as a named check, or both), what a hit does (a human-read trigger in the owner's queue, never an automatic block) and what it costs per change.
- It names the tools it would rely on and what each does not cover, and says plainly that a clean scan is not proof of origin.
- It says how the scan relates to the owner's standing certification (HITLD-1075 Q1): the certification covers origin, the scan is the evidence behind it.
- It lists the build items it implies, each filed as its own item with the owner's choices recorded.
- `hitld work check` passes.

## Why

The owner is moving to a standing certification: their `Signed-off-by` on agent squashes states that output of their sessions is submitted under the project licence, not that they reviewed it (HITLD-1075, 2026-11-29). Nobody reads most of that code, so nothing today checks that an agent did not reproduce incompatibly licensed code. Design part 9 and part 6 promise a flag on "large blocks that look copied" and "an unusual license header" as a human-read trigger, and no item builds it.

## Notes

Design item; owner-held (policy text and the merge path). The owner asked for it on 2026-11-29 ("i like the idea of a provenance scan, file a design item for us to think about that"). Raised by the HITLD-1075 design read. Not a legal opinion: the legal weight of the certification is untested. Related: HITLD-950 (signed commits), HITLD-22 (confidentiality pass), HITLD-982 and HITLD-138 (release provenance, a different meaning of the word). Target: after rc.2.

Checked: searched work/items and docs/design for provenance, licence scan, copied code, SBOM and dependency licence; only the design promise in parts 06 and 09 and unrelated release-provenance items turned up. Milestone line is HITLD-64 c? because no milestone covers inbound licence checks; the curator may move it.

## Links 2026-11-29

The standing certification this scan backs up is decision HITLD-1095; the text change is HITLD-1111.
