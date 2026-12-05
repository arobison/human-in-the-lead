# Other public places to change with the README

Line numbers are as of commit e367a32. "Keep" means the current wording is still true and fits; it is listed so nobody changes it by accident.

## README.md, outside the replaced top section

1. **README.md line 247** (Status and roadmap). Current: "It is under design review and not released yet; the rest of "One signal end to end" follows it." This contradicts the status paragraph (v0.1.0-rc.1 is out). Proposed: "Its first release candidate, v0.1.0-rc.1, is a pre-release for trying and feedback; the rest of "One signal end to end" follows it."
2. **README.md after line 280** (end of the milestone list). Add one bullet: "- **Beyond these, not designed yet:** cells of product builders across an organization, requests and dependencies between cells' agents, and a leadership team with its own agents ([where this is going](#where-this-is-going))."
3. **README.md line 92** (Roles and decision rights). Current: "Several humans can be in the lead: co-maintainers hold decision rights delegated by area, with explicit rules for when they disagree." Reads as built. Proposed: "Several humans can be in the lead, as designed for the milestone of that name: co-maintainers hold decision rights delegated by area, with explicit rules for when they disagree. This is the first step from one owner toward a cell."
4. **README.md line 88**. Current: "**The owner** sets direction, decision rights, budgets and the weights between kinds of work, and decides what is theirs." Keep.

## docs/systems-thinking.md

5. **Line 3.** Current: "HITLd (human in the lead) is a way to build software in which agents do the work, and people set the direction and make the calls that need judgment. This page explains the ideas it is built on. It is for engineers and engineering leads who know agile, Scrum, Kanban or DevOps, and have not read systems theory." Proposed: "HITLd (human in the lead) is a way to build software in which agents do the work, and people set the direction and make the calls that need judgment. This page explains the ideas it is built on. It is for engineers, product managers, designers and their leads who know agile, Scrum, Kanban or DevOps, and have not read systems theory."
6. **Line 58** (Near-decomposability, "In today's practice"). Current: "But decomposition followed team lines, because the team was the unit of labor. Here the unit is the item, and decomposition follows the code: the files an item touches and the serial resources it needs." Add after it: "For the people, the direction is the same idea: small cells of product builders, each owning a product, with strong ties inside the cell and weaker ones between cells ([where this is going](../README.md#where-this-is-going))."
7. **Line 66** (Viable system model, "In today's practice"). Current: "With people, each function needed a person. Here most are agents and scripts, and the owner holds policy." Add: "Beer's model is recursive, which is why the direction scales: a cell is a viable system with its own people at System 5, and an organization of cells is one level up, with a leadership team as its policy and coordination hub. Today only the single-owner level is built."
8. **Line 170** (table row "Product owner"). Current: "Decides by being present in meetings | Decision rights written as data. Questions are routed by rule, and each answer can become precedent". Keep the row. Optionally add a row: "| **Separate product, design and engineering roles** | Each discipline's judgment gets a voice | Each role's labor took a person's full time, so work passed between roles in handoffs | The direction: one product-builder role, in which each person contributes judgment from their discipline and agents do the labor. Not built |"
9. **Lines 172 to 184** (The shared pattern). Keep. Optionally add after line 182: "The same pattern is meant to hold at the scale of an organization: cells of people in the lead of shared agents, with a leadership team as their hub. That is the project's direction, not yet its design."

## Manifests and help text (shown in Claude Code's plugin list, npm and the terminal)

10. **package.json line 4**, **.claude-plugin/marketplace.json line 11**, **plugins/human-in-the-lead/.claude-plugin/plugin.json line 4**: "Agents do the work; people set the direction and make the calls." Keep. These describe what the installed plugin does, and a plugin list is the wrong place for a thesis about organizations. Changing them also changes the built plugin bundle, so it would be its own item.
11. **.claude-plugin/marketplace.json line 6**: "The human-in-the-lead plugin, served from this repository." Keep.
12. **core/lib/cli/main.mjs line 44** (hitld help): "Agents do the work; people set the direction and make the calls." Keep, for the same reason as 10. (plugins/human-in-the-lead/core/lib/cli/main.mjs is a built copy; never edit it by hand.)
13. **packaging/copilot/README.md, packaging/npm/README.md**: no product description beyond packaging. Keep.

## Guides, contributing, intake

14. **docs/guide/README.md and docs/guide/*.md**: setup pages for the built system, with no vision text. No change. Optionally, after line 3 of docs/guide/README.md: "These pages set up the system as built: one owner directing many agents in one project."
15. **CONTRIBUTING.md line 3**: "The project is not ready for outside code contributions until the milestone "One signal end to end" is done (see the [README](README.md#contributing)). This file is for the sessions and people building it." Keep.
16. **README.md line 293** (Contributing): "Comments on the design are welcome as GitHub issues, with the idea or design comment form." Keep; it is the right channel for responses to the new vision.
17. **.github/ISSUE_TEMPLATE/3-idea.yml**: no change needed. Consider whether the idea form should name "the direction (cells, organizations)" as a loop or area choice, so feedback on the vision is sorted; check the form's area list first.
18. **signals/**: file the owner's statement of the vision as a new signal (the next SIG number), with the owner's own words and the judgment "fits the strategy and is plausibly valuable". The README says ideas are signals; the vision is the largest one so far, and filing it lets triage and shaping treat it like any other.

## Design doc follow-up (not for this PR)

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
