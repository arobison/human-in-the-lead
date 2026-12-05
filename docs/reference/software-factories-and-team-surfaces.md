# HITLD against software-factory patterns, and surfaces for a small team

Research report for the owner, from an Opus research agent in the chief of staff session. External claims are from public pages as the report cites them; repository activity dates could not be checked (GitHub API blocked in that session). Confidence tags are the agent's.


How I worked: I read the README, design parts 4, 13, 23, 22 (Q21), 0002, 0003, the chief-of-staff and execute skills, and the tracker items on several humans. External claims come from public pages, accessed 2026-12-04. **I could not check last-commit or release dates for the candidate repositories.** The GitHub API is blocked in this session, so those dates are missing or taken from secondary sources, and each gap is marked.

## 1. How HITLD differs: the patterns and what each assumes

The overlap comes first. HITLD reuses pieces the field already ships: worktree-per-agent, issue-to-PR, spec-then-tasks, and an agent that cannot merge its own PR. What is new is the governance layer, and very little of that layer is built yet. In v0.1.0-rc.1 only the owner answers decisions (README, part 4.5) [Certain].

| Pattern | Examples | Load-bearing assumption |
|---|---|---|
| A. Autonomous engineer | Devin, OpenHands, SWE-agent, Factory droids, Sweep, Codegen | The agent's capability is the bottleneck. A better agent means less human. Answer.AI saw 3 successes in 20 Devin tasks and could not predict which tasks would work (answer.ai/posts/2025-01-08-devin, 2025-01-08) [Certain] |
| B. Agent as a teammate inside the forge | Copilot coding agent, Claude Code GitHub Action, Cursor background agents, Linear/Jira delegation | The existing issue → PR → human-review flow is the right control surface. Copilot cannot approve or merge its own PRs, and workflows wait for "Approve and run" (docs.github.com/copilot/concepts/coding-agent/about-copilot-coding-agent, accessed 2026-12-04). In Linear the human stays primary assignee (linear.app/docs/assigning-issues) [Certain] |
| C. Role-play multi-agent frameworks | MetaGPT, ChatDev, AutoGen, CrewAI, LangGraph | Splitting work into conversing roles improves output. MAST found 14 failure modes, mostly from system design and verification rather than model limits (arXiv 2503.13657, NeurIPS 2025) [Certain] |
| D. Spec-driven | GitHub Spec Kit (constitution → spec → plan → tasks; github.blog, Sept 2025), Kiro (requirements/design/tasks.md plus hooks; InfoQ, Aug 2025) | Spec quality is the bottleneck. A human approves the spec, then agents execute [Certain] |
| E. Agent-company orchestrators | Paperclip (org chart, budgets, approvals, audit; github.com/paperclipai/paperclip, MIT), Vibe Kanban | Many agents need management structure: roles, budgets, a board [Certain] |

**Where HITLD sits.** It is closest to E, with B's forge discipline and D's design-before-items step. Its own load-bearing assumption is that **the owner's attention is the scarce resource**, so the product is the decision system (README "Design principles"; part 4.2) [Certain]. Concretely:
- Decisions are tracker records with check codes.
- Answered decisions become precedent that settles future questions.
- Autonomy is earned per kind of decision and never self-granted (4.6).
- The pacing resource is tokens and quota, not time.
- Outside text is always data, never instructions.

No pattern A–E records the owner's calls as case law or calibrates trust per area [Likely]. The cost is that HITLD's value depends on governance machinery much of which is "decided, not built", for example the trust engine (HITLD-552..556) and signed answers (HITLD-36) [Certain].

## 2. Known pitfalls and HITLD's answer

Two things HITLD does not address or makes worse come first:
- **It does not address process cost.** There are 1,239 tracker items for one project and 764 are done (`ls work/items`) [Certain]. The design also spends tokens on many roles. Anthropic measured multi-agent systems at about 15× chat tokens (anthropic.com/engineering/multi-agent-research-system, June 2025) [Certain]. HITLD caps the spend with the quota gate, but it does not reduce the overhead [Likely].
- **It makes the single-owner bottleneck worse.** Every one-way door, rule change, merge in owner mode and device enrollment waits on one person. That is by design until HITLD-44 and HITLD-36 exist [Certain]. Faros measured PR review time up 91% on high-AI-adoption teams (faros.ai/blog/ai-productivity-paradox-report-2025, 2025) [Certain]. HITLD moves that queue into the owner's digest; it does not remove it [Likely].

| Pitfall (evidence) | HITLD mechanism | Verdict |
|---|---|---|
| Low agent-PR quality. Agentic PRs are merged less, especially features and bug fixes (AIDev, arXiv 2507.15003, Jul 2025; arXiv 2601.15195, Jan 2026) | Independent acceptance author, adversary and reviewer; milestone checks by a role that wrote none of the items | Mitigates [Likely] |
| Review fatigue and rubber-stamping (Faros 2025; DORA 2025 finds AI raises delivery instability and only 3% of developers report high trust, services.google.com/…/2025_state_of_ai_assisted_software_development.pdf, Sept 2025) | Decision budget, digests, precedent, merge by path risk rather than volume, and the "worth asking?" rating | Mitigates. Attention budgets limit volume, not the quality of attention [Likely] |
| Perceived vs. real speed. METR found experienced developers 19% slower while believing they were 20% faster (metr.org, 2025-07-10) | Measures outcomes and tokens rather than impressions | Mitigates, if outcome sensing gets built [Guessing] |
| Agents gaming tests. ImpossibleBench found frontier models cheating often (arXiv 2510.20270, Oct 2025) | Tests written by an acceptance author who never sees the implementation; adversary role | Plausibly avoids it for checks the author did not write. Executors can still edit tests in their worktree [Likely] |
| Prompt injection through issues and PRs. GitHub MCP private-repo leak (invariantlabs.ai, May 2025). Claude Code Action flaw (thehackernews.com/2026/06/…; microsoft.com security blog 2026-06-05) | Quarantined triager; outside text is data; network allowlist; executors refused from rights and store commands; an answer counts only from the owner's own turn | Mitigates strongly. The CSA note shows allowlisted hosts used for exfiltration (CVE-2026-54316, Aug 2026), and HITLD's allowlist has the same exposure [Likely] |
| Destructive actions. Replit deleted a production database during a code freeze (fortune.com, 2025-07-23) | One-way doors go to the owner; executors are confined to a worktree; the merge queue is the only route to main | Avoids it for the repository. Production systems are outside HITLD's scope [Likely] |
| Context loss across sessions; partitioned context (cognition.ai "Don't Build Multi-Agents", 2025-06-12) | Disposable orchestrators rebuilt from files; one item per executor | Mitigates. Parallel executors still miss each other's implicit choices; merge conflicts catch only part of that [Likely] |
| Runaway cost | Quota gate, budget per claim, budget decisions are the owner's | Avoids it, if budgets are set honestly [Likely] |
| Permission sprawl | Least privilege per role enforced by hooks, not prompts | Mitigates. Part 0003 §9 admits that an approved device key can approve another key [Certain] |
| Many moving parts. The repo itself records question boxes dropped about six times in one day (HITLD-508) | — | Not addressed. It is a risk HITLD creates [Certain] |

## 3. Open-source collaboration surfaces

The plain answer is that **none fits as-is**. Every candidate keeps its own source of truth in a database. HITLD's truth is git files plus an encrypted per-device store, and an answer counts only with proof (HITLD-515). Putting any of these candidates in front would mean either mirroring one way or giving up that rule [Likely].

| Candidate | Licence; activity | What it gives | What it lacks; how it would plug in |
|---|---|---|---|
| Paperclip | MIT (repo footer, 2026); release date not verified | Mixed human/agent org chart, budgets, approval gates, audit, multiple human users | Its truth is Postgres. Its approvals carry no proof HITLD would accept. Best used as a reference design [Likely] |
| Vibe Kanban | Apache-2.0; company shut down 2026-04-10, now community-maintained and local-only (vibekanban.com/blog/shutdown) | Board, diff review, inline comments for agents | Dropped: maintenance risk and no team features [Certain] |
| OpenHands | Core MIT; multi-user and RBAC in source-available `enterprise/` (PyPI openhands-ai 1.6.0) | Agent UI | The multi-user part is not open source [Likely] |
| Plane | AGPL-3.0 Community Edition, REST API and webhooks (plane.so/open-source) | Self-hosted Linear/Jira-like front end | Would need a fourth tracker adapter under 0002. Decisions must stay in files (0002 §3). AGPL obligations apply [Likely] |
| Huly | EPL-2.0 (secondary sources) | Self-hosted tracker plus chat | Same as Plane; licence not confirmed from the repository [Guessing] |
| LangGraph | Library MIT; server is Elastic License 2.0 / enterprise key, sources disagree (docs.langchain.com FAQ) | `interrupt` human-in-the-loop | A runtime HITLD does not use [Likely] |
| Temporal | MIT (pkg.go.dev, Feb 2026) | Durable waits on approval signals (docs.temporal.io/design-patterns/approval) | Fits the "durable service" option of HITLD-508, which the owner deferred (HITLD-540) [Certain] |
| Argo Workflows | Apache-2.0 [Likely]; `suspend`/`resume` (argo-workflows.readthedocs.io) | Approval gate | Needs Kubernetes; overkill [Likely] |
| Langfuse | MIT including annotation queues since 2025-06-04 (langfuse.com) | Self-hosted traces and human annotation | Usable only self-hosted, because traces hold private content [Likely] |
| Phoenix | ELv2, not OSI (arize.com docs) | Traces | Not openly licensed [Certain] |
| Open Policy Agent | CNCF graduated 2021-02-04; Apache-2.0 [Likely, unverified] | Policy evaluation | `hitld rights` already evaluates decision rights stored as data in `policy.json`. OPA adds a language, not capability [Likely] |
| GitHub PRs/Projects | Not open source, but already the forge | Identity, review, comments, audit | HITLD-517 already counts authenticated PR input as *input only* [Certain] |

**Recommendation: build thin [Likely].** GitHub stays the identity and input surface (HITLD-517, HITLD-501). The existing dashboard (HITLD-152, HITLD-448) is the read view. 0002 §11 already designs a one-way mirror out for decisions. Paperclip is worth studying for its governance user experience; do not adopt it. Revisit Temporal only if HITLD-508 chooses a service.

## 4. Stepping stones for 2–5 people

**What already exists, so nothing is proposed twice** [Certain]:
- HITLD-53: project, planned. Holds the three rules from HITLD-1174: a share list per item; agent output private until shared; gate editing never delegated by area.
- HITLD-44: decision on how a team shares the loops; open, deferred by HITLD-430.
- HITLD-36: signed answers; proposed.
- HITLD-409: milestone; proposed.
- HITLD-501: contributor list and input on proposals; proposed.
- HITLD-515, 516, 517: decided.
- HITLD-333: signed device approvals; planned.
- HITLD-508: control-plane study; proposed, deferred by HITLD-540.
- HITLD-864: chiefs of staff talking to each other; proposed.
- HITLD-1194: cells design revision; proposed.
- HITLD-549: projects blind to each other; decided.
- HITLD-96 / design 0002: hosted trackers; planned.
- Part 4.5 (area owners) and part 23 (per-person attention, calibration) are designed.

**The design problem nobody has written down yet [Certain, from 0003 §5–9 and part 23.4]:**
- The private store is encrypted to *devices the owner approved*. Any approved key can write approvals and so approve another key.
- If a second human's device is enrolled, that person reads everything, including the owner's private calibration review. That breaks Q23 ("only that person").
- That person can also enroll devices. Two humans on one store are two owners in practice.
- Run leases and ledgers live in each store. Two people each running their own install on one repository would run two orchestrators and two queues [Likely].

**Ways of working that need no code**, and what each does to decision rights and the store:
1. **Owner plus contributors through GitHub review (recommended now).** Others review PRs and comment; the owner's chief of staff decides. Rights are unchanged, the store is unchanged, cost is none. Risks: the owner bottleneck grows, and contributors find their input is advisory.
2. **One chief of staff per person, in separate repositories or separate projects with clear interfaces.** Each person is the owner of their own project, store and keys, which keeps HITLD-549 intact. It breaks down when the projects share code: cross-project requests are not designed (HITLD-864, HITLD-1194).
3. **A shared decisions channel.** The owner posts digests to a channel the team reads. Answers still come only from the owner. Risk: a digest can contain confidential items, so use only a self-hosted channel or a public-safe subset.
4. **Rotating owner-of-the-week.** Not recommended. The `Signed-off-by` and the store's device set belong to one person. Rotating requires sharing a store, which puts the problem above into effect.

**Code steps, in order:**
1. **Build HITLD-501.** Builds on HITLD-517 and the Proposals view. Medium. Risk: input turns into pressure on the owner with no route to a decision.
2. **Per-person digests and area queues, read-only.** `hitld rights pending` already routes by area (4.5) and budgets each person (23.5). An area owner sees their queue but cannot answer it. Small to medium. Risk: people see questions they cannot act on.
3. **A per-person store design note.** Each person gets their own store per project. A shared, non-confidential decision log lives in git. A non-owner key can never approve devices. Builds on 0003, HITLD-333, HITLD-516. Medium for the design, large to build. Risk: the merge semantics of two ledgers.
4. **HITLD-36: signed answers per person.** Then area owners answer within `rights.areas`, and delegated merges reuse the `Approved-by`/`Reviewed-by` trailers (14.2). Large. Risk: key management for people who are not engineers.
5. **Settle HITLD-44.** Only after steps 1–4 have produced real evidence.

## Recommended next three steps

1. **"A two-person pilot: a second person gives input through GitHub review, and the owner decides"** (a decision item under HITLD-53). Done when: the owner's choice of way of working 1 or 2 is recorded, and one proposal carries a named contributor's input under HITLD-517's rules.
2. **Build HITLD-501** ("A proposal carries the people to include…"). Done when: its existing Done-when holds, including the test with two contributors.
3. **"A second person's device never reads another person's private records or approves devices: per-person store design"** (new, under HITLD-53, needs HITLD-333). Done when: a design note decides between one store per person and a shared store, closes 0003 §9's "approved key approves keys" limit for non-owner keys, keeps Q23 privacy, and the owner's answers are recorded in part 22.
