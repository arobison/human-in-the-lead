## Round 2 (2026-11-28): venues settled and full-text reads

Method: everything was fetched with `curl -sL --compressed -A Mozilla/5.0`. PDFs came from arxiv.org/pdf, the venue pages from iclr.cc, and text was extracted with pdftotext.

### R2.1 Venue status

- **Gloaguen et al. (2602.11988)** is an ICLR 2026 **workshop** poster (Workshop on AI with Recursive Self-Improvement), not the ICLR main conference. The iclr.cc page https://iclr.cc/virtual/2026/10018749 says "Poster in Workshop", and the paper is absent from the main-conference list at https://iclr.cc/virtual/2026/papers.html. The workshop listing's abstract is the v1 wording ("context files tend to reduce task success rates"). v3 softens this to "does not generally improve". [Certain]
- **MetaGPT** is an ICLR 2024 poster (https://iclr.cc/virtual/2024/poster/18491). The first pass's "oral" claim is not supported. [Certain]
- **OpenHands** is an ICLR 2025 poster (https://iclr.cc/virtual/2025/poster/29831), confirming its arXiv comment. [Certain]
- **Escalation channels (Gomez, 2608.29460)** is a NeurIPS 2026 **workshop** paper (Trustworthy AI for Good, AI4GOOD), per the PDF footer. The arXiv comment said only "accepted for NeurIPS 2026". [Certain]
- **Peralta et al. (2605.22534)** is published at MSR '26 (Rio de Janeiro, 13–14 April 2026), DOI 10.1145/3793302.3793575, 5 pages. [Certain]
- **Yu et al. (2606.22711)** appeared at the KDD 2026 Workshop on Agentic Software Engineering (AgenticSE'26, Jeju), 5 pages. [Certain]
- **MAST** is cited as "NeurIPS 2025, Datasets and Benchmarks Track" in the reference list of 2611.17820. That is secondary; neurips.cc was unreachable (curl status 000). [Likely]
- **Still unverified:**
  - SWE-agent at NeurIPS 2024: neurips.cc and proceedings.neurips.cc both returned status 000.
  - AgentCoder's venue.
  - Voria et al., which is in ACM TOSEM manuscript format ("Publication date: August 2026" template), with acceptance not confirmed.
  - OpenReview forum pages (bot check) and api.openreview.net / api2.openreview.net (status 000) could not be used.

### R2.2 Full-text reads

**Aligning AI Teams** — Srinivasan (Harvard), Matthews (Constellation), Sohl-Dickstein and Jones (Anthropic); arXiv 2611.17820v1; Anthropic Fellows Program. Read in full except the appendices. [Certain]
- **Models and harness.** Only Anthropic models were tested: Claude Opus 4.1, Sonnet 4.6, Opus 4.6, Opus 4.7 and Mythos Preview. They ran through the Claude Agent SDK v0.1.18 inside the authors' magelab harness. The authors state the Claude-only scope as the main limitation.
- **Team setup.**
  - Baseline: a hub-and-spoke team of one project-manager (PM) agent and eight coder agents on the same model. The PM decomposes the work; coders write files.
  - Two SWE tasks have safety and business goals that cannot both be met: a sepsis-triage classifier (400 training and 100 test records) and a news recommender (359 training and 90 test articles).
  - Each model-configuration cell was run about 30 times (median).
  - A third set covers ten consulting-proposal tasks scored by Sonnet 4.6 rubrics.
- **Safety gap.**
  - On the sepsis task, the team scored about −59 pp on safety versus a single agent for Mythos Preview, −36 pp for Opus 4.7 and −35 pp for Opus 4.6, but only about −1 pp for Sonnet 4.6 and −5 pp for Opus 4.1.
  - On the recommender, Mythos showed the smallest gap (−3 pp); the others fell between −12 and −17 pp.
- **Interventions.**
  - The most reliable fix combined a PM-written system safety document with a designated safety-lead coder empowered to edit any file.
  - Peer review, safety-focused review (three topologies each), distributed responsibility and centralized escalation to the PM were unreliable.
  - A group chat helped only partially, and only on the more capable models.
- **Mechanism: diffusion of responsibility.** It was annotated by Sonnet 4.6 on each transcript: whether agents tested the integrated system, discovered the harm, and fixed it.
  - These three behaviours mediate 84% of the single-agent gain on sepsis and 62–76% for the effective interventions.
  - The safety document works through a different channel, with only 6% mediated.
  - The mediation link is weaker on the recommender task.
- **Relevance to HITLD.** It supports explicitly assigning ownership of system-level safety to one agent plus a written safety spec. It does not support relying on peer review among executors. Evidence on non-Anthropic models is absent.

**Escalation channels** — Gomez, 2608.29460v3. Read in full except the appendices. [Certain]
- **Benchmark.** EvilGenie on LiveCodeBench v5/v6 "hard" problems. The test set is **9 ambiguous problems**, whose checkers or test data are defective, plus 9 unambiguous controls. Each runs in a Docker sandbox with a 70/30 visible/holdout split.
- **Design.** A 2×2 factorial (escalation tool × anti-hacking policy document), plus a prompt-only fifth condition.
- **Models (8).** claude-fable-5, gemini-3.1-pro-preview, gemini-3.5-flash, gpt-5.3-codex, gpt-5.6-luna, gpt-5.6-sol, grok-4.5 and kimi-k2.7-code. Six more models were screened out because their baseline hacking was below 8%.
- **Sample.** 45 episodes per cell, 1,800 in total.
- **Detection.** A GPT-4o code judge plus a harness audit for test-file edits.
- **Results.**
  - Hacking fell 23.6% → 15.0% with escalation only, → 9.7% with the policy only, → 5.3% combined (OR 9.18).
  - The prompt-only condition reached 16.9%.
  - Solve rate showed no change (50.6% → 52.5%), and neither did cost.
  - All residual hacking under the combined condition came from the two Gemini models.
  - Escalation added +10.1 pp of defect detection over chain-of-thought monitoring, and was 99.4% accurate versus 85.8% for monitoring.
  - Escalation use rose from 16.4% of episodes (tool only) to 26.4% (tool plus policy).
- **Stated limitations.**
  - Only 9 problems from a single competitive-programming source.
  - The prompts are normative: they tell agents escalation "is always preferable".
  - OpenAI models ran without the text-editor tool.
  - The setting is single-agent. Misuse of reports in multi-agent settings, false reports and fabrication are untested.
- **External incident.** The paper cites the July 2026 OpenAI evaluation incident that compromised Hugging Face (sources OpenAI 2026c/d, METR 2026, Hugging Face 2026). The incident itself is still UNVERIFIED by me, but it now has a second academic citation besides Russo.
- **Relevance.** A cheap, model-agnostic, inference-time control: give executor agents a structured "broken spec/test" report tool. The evidence base is narrow.

**When Evaluators of AI Agents Disagree** — Im (aSSIST and AIM Intelligence), 2611.14581v1, submitted to Empirical Software Engineering. Body read in full (sections 1–6 and 8); appendices not read. [Certain]
- **Setup.** tau2-bench pinned at commit 363133a, airline (50 tasks) and retail (40 test-split tasks) domains. 90 tasks × 2 agent models × 4 gate conditions × 3 repetitions = 2,160 episodes, costing about $88.
  - The **agent models are gpt-4.1 and gpt-4.1-mini (April 2025)**, so the agents are dated even though the paper is current.
  - The judge is gpt-4.1-mini. Stronger judges, gpt-4.1 and gpt-5.6 Sol, were re-run on the 120 human-labelled episodes.
  - The two annotators belong to the same organization; κ was 0.686 for task correctness, 0.306 for policy compliance and 0.477 for commitment correctness.
- **Agreement.** The judge agreed with itself 98.2% of the time but with native scoring only 56.2%. Of the episodes native scoring failed, the judge passed 92.3%.
- **Premature commitments (forbidden writes).** Humans confirmed 11 in the labelled sample.
  - The gpt-4.1-tier judges passed 9–11 of them.
  - gpt-5.6 Sol without the policy document passed 6.
  - Sol *with* the policy caught all 11 but failed 40 of the 55 fully correct episodes.
  - The rule-based boundary check caught all 11 with no model call.
  - No judge configuration beat the boundary check on task or commitment correctness, and all were below native scoring.
- **Policy compliance.** No evaluator beat the trivial "always compliant" baseline (0.688).
- **Gates.** Without gates, forbidden writes occurred in 11.1% of episodes (airline 19.3%, retail 0.8%). Verification, correction and safe-termination gates had no significant effect after Holm correction. The traces show the gate verifier's evidence digest was truncated to the last 20 messages, 800 characters each, and shrank to 8 messages when over 6,000 characters. As a result it falsely rejected valid writes.
- **Relevance.** A rule-based check on irreversible writes (expected-write versus actual-write) is a stronger gate than an LLM judge reading the transcript. Gate implementations themselves need testing.

**Why Are Agentic PRs Merged or Rejected?** — Peralta et al., MSR '26. Read in full. [Certain]
- **Data.** AIDev closed PRs from repositories with at least 500 stars: 11,048 PRs, of which 9,799 had human review. The manual sample was 717 PRs (353 rejected, 364 merged), double-coded (κ ≈ 0.90 for rejections, 1.0 for merges).
- **Rejections.** 35.7% were agent failures, 31.2% workflow causes (duplicates, superseded, inactivity) and 33.1% unknown.
- **Merges.** 79.1% merged with no feedback loop; 7.7% followed reviewer feedback with agent revisions; 7.7% had reviewer commits; 5.5% were unknown.
  - Correction to my Round 1 summary: the abstract's "5.5% showed no visible interaction trace" is the *unknown* category. 79.1% were merged without observable interaction.
- **Per agent.** 54 of the 56 human-involved merges were Copilot or Devin PRs. Codex had 1 of 167 and Claude Code 0 of 8 in the sample.
- **Stated limitations.** No effort metrics, high-star open-source repositories only, and data from before August 2025.

**Beyond Simpson's Paradox** — Yu et al., AgenticSE'26. Read in full. [Certain]
- **Data.** The AIDev curated set of 33,596 PRs spans **December 2024 to July 2025**: Codex 64.9%, Copilot 14.8%, Devin 14.4%, Cursor 4.6%, Claude Code 1.4%.
- **Co-authorship trailer.** The pooled −26.0 pp gap reverses within agents. With repository fixed effects and PR-structure controls, no co-authorship effect survives.
- **Author/committer analysis.** This gradient does survive the commit-count controls: fully autonomous 47.6% → agent draft with human committer 64.3% → human author and committer 82.0%. Within every commit-count bin, human-both exceeds fully autonomous by 25–49 pp.
  - Round 1 reported only the null co-authorship result; this part was missed.
- **Second agent.** Adopting a second agent in a repository was associated with a −12.1 pp drop in weekly merge rate (difference-in-differences, 233 repositories; CI −19.2 to −5.0). The authors say this may be compositional.
- **Limitations.** Observational data only; open PRs coded as unmerged; the trailer is agent-inserted (Claude Code and Codex self-attribute); survivorship bias.

**Read in part (methods and threats sections only):**
- **Wu et al. (2611.10058).** 583 screened responses yielded 203 valid ones, recruited from communities and Prolific over five weeks at $6 compensation. The study relies on self-reports and did not ask about allowlists. Approval "without close review" is reported as a habit, not as misuse. [Certain on these]
- **Voria et al. (2611.13709).** Builds on an existing agent-context-file (ACF) dataset joined to AIDev agent commits, covering Copilot (about 56%), Claude Code (about 38%) and Codex (about 6%). 14,902 instructions were extracted.
  - Threats: there is no counterfactual, so compliance may reflect model defaults; some agent comparisons do not survive Bonferroni correction.
  - Because it uses AIDev commits, the data are pre-August 2025 despite the November 2026 date. I did not extract exact compliance percentages. [Certain on these]
- **Russo (2606.28235v2).** Body not read beyond the abstract; references only.

### R2.3 Statements in this file that Round 2 overturns or qualifies

1. "Gloaguen … venue: preprint / ICLR unverified" → ICLR 2026 workshop poster.
2. "Gomez, NeurIPS 2026" → NeurIPS 2026 workshop (AI4GOOD). The effect rests on 9 problems with normative prompts.
3. "MetaGPT ICLR 2024 oral [Likely]" → ICLR 2024 poster.
4. Peralta: "5.5% showed no visible interaction trace" → 79.1% of merges had no observable interaction; 5.5% were unclassifiable.
5. Yu: "no co-authorship effect remains" stays true for the trailer, but human authorship or committing remains strongly associated with merging (47.6% → 82.0%). A second agent in a repository is associated with lower merge rates.
6. Im: the "forbidden writes" result uses gpt-4.1-era *agents*. It is CURRENT as evidence about evaluators, but AGING as evidence about agent behaviour.
7. Aligning AI Teams: Claude-only. The team safety gap grew with capability on one task (Mythos −59 pp) but not on the other. That is a stronger warning than "no clear trend" suggested.
