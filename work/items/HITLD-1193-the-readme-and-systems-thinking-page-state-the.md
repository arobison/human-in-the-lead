---
id: HITLD-1193
title: The README and systems-thinking page state the vision of product builders, cells and a leadership hub, with the built part kept honest
kind: work
state: done
created: 2026-11-30
project: HITLD-15
constraint_of: [HITLD-67 c?]
claimed_by: D-01M8NBCTHPEMFMFE
---

## Done when

- README.md's top section (lines 1 to 15) is replaced with the owner-approved text under "Approved text" below, exactly as written, with the one-line lead-in before "## Design principles". The HTML comment in that text is applied, then deleted.
- README.md line 247 no longer says "not released yet" and says what the status paragraph says; line 92 reads as designed, not built; the roadmap list gets the bullet for what is not designed; all three as in items 1 to 3 of "Public places" below.
- docs/systems-thinking.md lines 3, 58 and 66 change as in items 5 to 7 below. Nothing else in the plan changes: the optional extras, manifests, hitld help, guides and the design documents are out of scope.
- The owner's statement of the vision is filed as `signals/SIG-19-product-builders-cells-and-a-leadership-hub.md`, with the text under "Signal to file" below.
- Every link in the changed text resolves, and the public-text checks and `npm run check` pass.

## Why

The owner asked on 2026-11-30 for the GitHub description and README to reflect the broader vision: product builders, cells, and a leadership hub (decision HITLD-1191). The README says today that line 5's release is out and line 247's is not, and it claims area owners already take part. The wording was settled with the owner one paragraph at a time (decision HITLD-1191); the public-docs scope is decision HITLD-1192.

## Notes

On the owner's decision HITLD-1195 (2026-11-30) this item joins the rc.2 milestone (HITLD-67), clause to be assigned; it was under HITLD-402.

Owner-held: public text. The owner's own yes is needed at the merge. The executor is an Opus agent (the owner's instruction of 2026-11-30). The GitHub repository description and topics are not part of this item; the chief of staff sets them once the README merges (the owner approved the description: "Agents do the work; people set the direction and make the calls. Built today: a pre-release Claude Code plugin for one owner directing many agents. Where it is going: small cells of product builders with a shared agent team, linked across an organization by a leadership hub that helps them work together."). The signal is filed in the same pull request.

Open conflicts the text states and does not resolve: part 13 (projects are blind to each other), part 19.3 (questions go up, not sideways), design non-goals. The design revision is HITLD-1194.

Checked: searched work/items for README, vision, product builder, cell and hub; HITLD-742 and HITLD-906 touch README claims about built things, none carries the vision or the line 247 contradiction.

## Approved text (replaces README.md lines 1 to 15)

~~~markdown
<!--
HOW TO APPLY (for the executor; delete this comment when applying)

This file replaces README.md lines 1 to 15: the title (line 1), the tagline (line 3),
the status paragraph (line 5), the systems-thinking link (line 7), "## What it is"
(lines 9 to 13) and the packaging and design-point paragraph (line 15).
Line 16 (blank) and line 17 ("## Design principles") onward stay as they are,
except for the one-line lead-in below, which goes between line 15 and line 17.

Part by part:
- "# Human in the lead"                  replaces line 1 (unchanged).
- Tagline paragraph                       replaces line 3.
- Status paragraph                        replaces line 5. Keeps its links; changes
                                          the last sentence to point at "What is built today".
- "Why it works" paragraph                replaces line 7 (unchanged).
- "## What it is"                          replaces lines 9 to 13. The loop-versus-lead
                                          text (lines 11 and 13) is kept nearly word for word.
- "## Where this is going"                new; no existing line.
- "## What is built today"                 replaces line 15 and expands it.
- "## From here to there"                  new; no existing line.
- Lead-in sentence before "## Design principles"   new; inserted before line 17.

Also needed in the same change (see public-docs-plan.md): README line 247 says the
milestone is "not released yet", which contradicts the status paragraph.
-->

# Human in the lead

A product development system where agents do the work, and people set the direction and make the calls. Today it serves one owner directing many agents. It is being built toward small teams of people who lead a shared team of agents, working together across an organization.

**Status: v0.1.0-rc.1 is the first release candidate of the milestone "Usable in a consuming project". It is a pre-release for trying and feedback; v0.1.0 follows once it has been tried.** The design is in [docs/design/0001-human-in-the-lead.md](docs/design/0001-human-in-the-lead.md); that milestone and the full slice, "One signal end to end", are defined in [its scope](docs/design/0001-human-in-the-lead/21-scope.md). This README describes the system as designed, then where it is going. [What is built today](#what-is-built-today) says which part exists.

**Why it works: [the systems thinking behind HITLd](docs/systems-thinking.md).** The first principles the design is built on, and how today's agile practices apply the same principles with trade-offs made for human labor.

## What it is

"Human in the loop" puts a person inside an automated process, as a gate it stops at. Two things go wrong: the person becomes the bottleneck, because every gate waits on them, and then a rubber stamp, because there are more approvals than attention to judge them.

**Human in the lead** puts the person in front of the process instead. They set the strategy, the principles and the decision rights, and they make the calls that need judgment. Agents do the labor: taking in bug reports and ideas, triaging them, shaping and prioritizing work, implementing it in parallel, verifying it, shipping it, and measuring how all of that went. A question reaches the person only when it is theirs to answer, and each answer becomes a rule that settles the next similar question. In short, **HITLd** means human in the lead, as distinct from HITL, human in the loop.

That change starts with one person and their agents. We think it does not stop there.

## Where this is going

This section is the direction the project is built toward. It is a thesis, not a description of what the software does today.

**Product builders.** Software is built today by separate roles: a product manager decides what to build, a designer shapes how it works for people, engineers build it, and each hands work to the next. Those handoffs exist in part because each role's labor took a person's full time. When agents do most of the labor, the handoffs lose their reason. We expect the roles to become one: the **product builder**, a person who brings their own experience, judgment and creativity to a product, whether that came from product management, engineering, UX research and design, or somewhere else. Specialties do not disappear. What a specialist contributes becomes their judgment, not their hours.

**Cells, not lines.** Manufacturing offers a model. An assembly line splits the work into narrow stations, so it needs a hierarchy to plan, coordinate and inspect across them. Cell manufacturing gives a small team a whole product, or a whole part of one, with the tools to make it. We expect software teams to move the same way: from a line of handoffs between roles to small **cells** of product builders. The people in a cell bring their own judgment to the same product, and they share one team of agents that does the labor for all of them.

**Many cells, working together.** An organization has several cells. Their people work with each other, as people in different teams do now. Their agents work with each other too: when one cell's work depends on another's, or one cell needs something from another, the agents raise the dependency or the request over a channel the people have opened, track it, and bring to the people only the part that needs their judgment.

**Leadership as a hub.** In a hierarchy, much of leadership's time goes to collecting information on the way up and managing complexity on the way down. Agents can do much of that work. Leadership becomes a small team of its own, with its own agents, that manages the product portfolio. It is the hub and the cells are the spokes: it sets the portfolio's direction and helps the cells work together, rather than relaying status between them. The hub does not rank people; what it sees of a cell is what the cell shares.

**People doing what people do well.** What is left for people is what they are good at: relationships, creativity, collaboration, judgment, and coming up with what nobody has asked for yet. That is what "in the lead" means for an organization, and not only for one person.

This is a large change in how software teams work together, and it rests on the same pattern the design uses at the scale of one owner: someone accountable sets intent and limits, others act with local autonomy, every result is traceable to its evidence and to the people's calls behind it, and autonomy grows only as trust is earned from the record ([the shared pattern](docs/systems-thinking.md#the-shared-pattern)). A cell is that pattern with a few people in the lead instead of one. An organization of cells is the same pattern one level up.

## What is built today

The first step, and only the first step:

- **One owner directs many agents** on one codebase. The owner sets direction, decision rights and budgets, and answers the calls that are theirs; answered calls can become precedent. Agents implement items in parallel, each in its own git worktree, and a merge queue checks their work before the owner approves it. The [status and roadmap](#status-and-roadmap) lists what the built milestone holds. This is the design point of [the current design](docs/design/0001-human-in-the-lead.md#12-what-is-scarce).
- **Other people take part as area owners and contributors, by design.** Area owners with delegated rights are designed ([part 4.5](docs/design/0001-human-in-the-lead/04-decision-rights.md#45-several-humans-in-the-lead)); in v0.1.0-rc.1, decisions are answered only by the owner.
- **Projects are kept apart.** One project's agents do not read another project's data, so that confidential information cannot leak between them. Agents working across cells is not built, and will need a design that keeps this protection.
- **A plugin for Claude Code**, with GitHub Copilot next.
- **A pre-release:** v0.1.0-rc.1, for trying and feedback.

## From here to there

The [roadmap](#status-and-roadmap) already holds the next steps from one owner toward a cell: **Several humans in the lead** (delegation by area, a decision budget for each person, how a team of people shares the loops) and **People in the lead** (each person's calls matched to outcomes, so judgment improves with feedback). Cells across an organization, requests and dependencies between cells' agents, and a leadership team with its own agents are not designed yet. Each will come as its own design document in [`docs/design/`](docs/design/), and each must keep the principles below: calls that need judgment go to the person whose call it is, every result is traceable, people's attention is budgeted, and confidential information stays where it belongs.

<!-- Insert before line 17 ("## Design principles"): -->
The principles below are written for the design point today, one owner. Each is meant to hold unchanged when the people in the lead are a cell or a leadership team.

~~~

## Public places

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

## Signal to file

~~~markdown
---
schema_version: 1
id: SIG-19
kind: idea
state: new
source: note (owner conversation, 2026-11-30)
author: owner
received_at: 2026-11-30
summary: "Software teams become small cells of product builders working with a shared agent team, linked across an organization by a leadership hub; human in the lead as a new organizational structure for software product development."
route: null
classification: public
judgments:
  - what: fits the strategy and is plausibly valuable
    basis: gut-check
    by: owner
provenance:
  - recorded from the owner's conversation with the chief of staff, 2026-11-30, in the owner's words
design_refs:
  - { related: "04-decision-rights.md#45-several-humans-in-the-lead" }
---

The owner's words, 2026-11-30: HITLd is not only a meta-harness. It is a new organizational structure and operating system for software product development, with implications beyond how teams of people build products. Product managers, software engineers, UX designers and others all become "product builders", and small teams of them bring their varied experience, judgment and creativity to a project. They collaborate with each other and with a shared agentic team. Several of these teams may exist in an organization, with the humans collaborating with each other and the agentic systems collaborating with each other, for example to resolve dependencies or make requests of each other. The traditional hierarchical structure of software teams collapses into small cells of builders (assembly lines against cell manufacturing). Organization leadership is a small team managing the product portfolio with its own agentic system. Leadership becomes a hub to the product teams' spokes, helping them collaborate rather than aggregating information and managing complexity, which the agents now largely do. The humans focus on what they are good at: relationships, creativity, collaboration, generativity. Human in the lead represents a large shift in the way we work together in the software industry. The owner wants the GitHub description and the README to reflect this broader vision.

## Design references

- related: [04-decision-rights.md#45-several-humans-in-the-lead](../docs/design/0001-human-in-the-lead/04-decision-rights.md#45-several-humans-in-the-lead)

Untriaged. This is an idea, not a design commitment, until triage and shaping run. The README direction is HITLD-1193 and the design revision is HITLD-1194.
~~~
