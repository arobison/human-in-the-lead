---
id: HITLD-1194
title: The design revision for product builders, cells and a leadership hub is walked through and written, with the conflicts with parts 13 and 19.3 settled
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
constraint_of: [HITLD-402 c?]
---

## Done when

- The owner has walked through the design changes one question at a time, and each answer is recorded as a decision (HITLD-1085: search the tracker first).
- The design says what the vision is, what is built and what is not: parts 1.1 and 1.2, Goals and Non-goals (the project-management non-goal reworded), the Glossary (product builder, cell, hub), 4.5 and HITLD-44 (how a cell's people share the loops), 13 (a narrow, labeled channel between cells, not a reversal of HITLD-549), 19.3 and the System 3 row (cross-cell requests are sideways; the hub's portfolio weights), 21 (later milestones marked not designed), 23 (the hub never ranks people), 16 (only if the manifest text changes).
- HITLD-508's meta-harness study stays proposed, and no public text calls the system a meta-harness until it is decided.
- The three several-humans rules on HITLD-53 (a share list per work item; agent output private to its requester until shared; no delegation by area of the right to edit gates and thresholds) are in the design.
- `npm run check` and `hitld work check` pass.

## Why

The README now says where the project is going (HITLD-1191, HITLD-1193) while the design still describes one owner as the design point and lists "a general project-management product for large teams" as a non-goal. Public text that outruns the design is a defect the README already had once. The cross-cell mechanism contradicts a decided rule (part 13).

## Notes

Proposed: design-heavy, walked through with the owner before any text changes; a curator executor on Opus does the drafting and the thinking is done by Opus (the owner's instruction of 2026-11-30). Owner-held: design-rule text. Not an rc.2 item.

Checked: searched work/items for cells, hub, product builder, 1.1 and non-goals; HITLD-44 and 508 are the nearest and are named above; no item revises the design for the vision.

## The design places the public-docs plan lists



To file as items; none drafted here.

- **0001 part 1.1** (lines 47 to 67): "The people in the lead" and "the owner" are defined for one project. Add the cell and the leadership team as future holders of the same role, or say they are out of this design's scope.
- **0001 part 1.2** (line 71): "The design point is one owner directing many agents in parallel on a large codebase." Say this is the first design point, and name the next.
- **0001 Goals** (line 148): "One owner can direct many parallel agents on a large codebase..." Same as above.
- **0001 Non-goals** (line 161): "A general project-management product for large teams. Multi-owner use is supported through area owners, but the design point is one owner and many agents." The vision is not a general project-management product, but readers will see a conflict. Reword to say what stays out (a hosted tracker for large teams, people-management features) and what is now in direction (cells, a portfolio hub).
- **0001 Glossary**: add product builder, cell, hub (leadership team), and meta-harness if it stays in use.
- **Part 4.5** (Several humans in the lead) and **HITLD-44** (how a team of humans in the lead shares the loops): these are the cell's design. HITLD-44's options (route by loop and area, by basis, or by the lead's triage) decide how a cell's people split calls.
- **Part 13, "Across projects"** (line 320, HITLD-549): "Projects are blind to each other... because projects that know about each other can leak confidential information." Agents of different cells raising dependencies and requests contradicts this directly. Needs a design for a narrow, labeled channel between cells, not a reversal of HITLD-549.
- **Part 19.3** (Recursion): "Questions that are the owner's go up, not sideways." Cross-cell requests are sideways by definition; say how they fit.
- **Part 19, System 3 row** (line 35): "No shares between projects". The leadership hub's portfolio management implies some shares or weights across cells.
- **Part 21** (scope): add later milestones for cells across an organization, cross-cell requests and the leadership hub, each "not designed".
- **Part 16** (line 430): the manifest description quoted in the design; change only if item 10 above changes.
- **Part 23** (People in the lead): calibration reviews are private to each person and never a ranking. Keep that explicit when a leadership team has its own agents, since a hub that can see every cell's records is the obvious place for ranking to creep in.
- **HITLD-508** (HITLd as a control plane above harnesses, "meta-harness"): still a proposed study. Public text should not call HITLd a meta-harness until that study is decided.
