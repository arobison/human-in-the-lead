# HITLD-643 step 1: Copilot support-table refresh (checked 2026-12-01)

## How this was checked (read first)

- `docs.github.com` and `code.visualstudio.com` did not resolve from this session (the network allowlist blocks them), and `github.blog` was not opened. So I read the **source Markdown of both official doc sites** from their public repositories, cloned read-only into the scratchpad on 2026-12-01:
  - `github/docs` at commit `f68cde6` (2026-12-01T09:34-08:00), folder `content/copilot/` -> published at `https://docs.github.com/en/copilot/...` (same path, `.md` dropped).
  - `microsoft/vscode-docs` at commit `8012cbd` (2026-12-01T11:39+01:00), folders `docs/` and `release-notes/` -> published at `https://code.visualstudio.com/docs/...` and `.../updates/v1_NNN`.
  - For "what changed since 2026-11-14" I diffed each repo against its last commit before 2026-11-14 (`github/docs` `d59b263`, `vscode-docs` `aa064e9`).
- **[Certain]** = read today in that official source text. The rendered pages can differ slightly (Liquid variables, feature flags); I resolved the variables I quote. **[Likely]** = inferred from what the pages say. **[Guessing]** = not on any page.
- GitHub changelog: one search only (summaries, not opened). Nothing from it is used as a claim.
- Every URL below was read on **2026-12-01**.
- The VS Code docs moved on or before 2026-12-01: `docs/copilot/...` no longer exists. The URLs in the design's "Support table sources" for VS Code are stale (new paths below). The GitHub URLs redirect (`redirect_from`), so they still resolve.

## (a) Headline

**Solid**
- **Both surfaces now run one runtime and one hook format.** VS Code's default "Copilot harness" (default since 1.143) is the Copilot SDK runtime shared with Copilot CLI. Its hooks use the same `.github/hooks/*.json` `{ "version": 1 }` format as the cloud agent, documented in one GitHub hooks reference. [Certain] (VS Code hooks page; GitHub hooks reference)
- **A `preToolUse` command hook can deny on both surfaces.** A crash, exit 2 or any other nonzero exit **denies** the call (fail closed), even if stdout says allow. On the cloud agent, `ask` is treated as `deny`. [Certain]
- **Cloud agent hooks are loaded from the default branch.** The cloud agent only pushes to one branch (`copilot/...` or the PR branch) and cannot approve or merge. The claim-branch fence is therefore enforced by the platform there. [Certain]
- **Custom agents per role work on both surfaces.** Each is an `.agent.md` file with `tools` (which can be restricted) and `model`. VS Code adds `model-policy: required` and `reasoning-effort`. [Certain]
- **AGENTS.md, SKILL.md and MCP are read on both surfaces.** [Certain]

**Blocks a guard that must fail closed**
1. **A timeout fails open, on both surfaces, by design.** "Timeouts are fail-open for every event, including `preToolUse` and admin-deployed policy hooks." [Certain]
2. **HTTP `preToolUse` hooks fail open** on a network error, timeout or non-2xx response. [Certain]
3. **Empty or unparseable stdout falls through to the default behaviour.** On the cloud agent the default is that every tool is **pre-approved**, so a guard that prints nothing or prints bad JSON with exit 0 means **allow**. [Certain]
4. **In VS Code, the guard does not run in some cases, and nothing warns in a way the core can detect.** Repository hooks need a trusted folder. Custom-agent hooks need every folder trusted. A User setting `chat.useHooks: false` turns off repository and custom-agent hooks. [Certain] Hooks are also still **Preview** in VS Code. [Certain]
5. **On the cloud agent, agent-scoped hooks (in `.agent.md` front matter) are "CLI only".** So a per-role hook cannot be attached to a role there; the guard must be repository-wide and work out the role itself. [Certain]

**Unknown (not documented)**
- Whether `timeoutSec` has a maximum.
- Whether `preToolUse` fires for every MCP tool call.
- Concurrency limits for cloud-agent tasks.
- Any time cap for cloud-sandbox sessions. The 59-minute cap is stated only for Actions-based sessions.
- Whether cloud-agent commits can carry `Signed-off-by` or custom trailers.
- A push notification of task completion other than "requests your review" and polling.

## (b) Refreshed support table (Copilot columns only; checked 2026-12-01)

| Capability | Copilot, VS Code agent mode (Copilot harness) | Copilot cloud agent ("Copilot in the cloud") | Source (read 2026-12-01) |
|---|---|---|---|
| Reads `AGENTS.md` | Yes (`.github/copilot-instructions.md` or `AGENTS.md`) [Certain] | Yes (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`; nearest in tree wins) [Certain] | V1, G1 |
| `SKILL.md` skills | Yes; project `.github/skills/` (Copilot harness) [Certain] | Yes; `.github/skills`, `.claude/skills`, `.agents/skills` [Certain] | V2, G2 |
| MCP | Yes; workspace-root `.mcp.json` (`mcpServers`) or `~/.copilot/mcp-config.json`; `.vscode/mcp.json` is the deprecated Local format [Certain] | Yes; repository settings or `mcp-servers` in a custom agent; `local`/`stdio`/`http`/`sse`; explicit `tools` allowlist; secrets only `COPILOT_MCP_*` "Agents secrets" [Certain]. "Tools only": not restated today [Unknown] | V3, G3, G4 |
| Subagents | Yes, `task` tool. Parallel where independent: the docs show "use two subagents…" [Certain]; GitHub: "Where possible, the orchestrator agent will run the subagents in parallel" [Certain]. Subagents **share the worktree** [Certain]. Agents can also **create independent sessions with a new worktree, inspect status and send follow-ups**, within an experimental hourly limit [Certain] | Subagent hooks fire (`subagentStart/Stop`), so subagents exist [Certain]; one branch and one PR per task [Certain] | V4, V5, G5, G6 |
| Hooks | **Preview** [Certain]. Copilot format: `preToolUse` can allow/deny/ask/`modifiedArgs`; crash or nonzero exit = deny; **timeout = fail open**; HTTP = fail open; needs workspace trust; `chat.useHooks:false` disables repository and agent hooks; agent-scoped hooks supported; `PreToolUse` alias takes Claude matchers and tool names; also reads `.claude/settings.json` hooks [Certain] | A subset of events fires (`preToolUse`, `postToolUse`, `agentStop`, `subagentStop`, `sessionStart/End`…; not `notification`; `permissionRequest` has no effect). `ask` = deny. Crash = deny; **timeout = fail open**; tools are pre-approved, so no output = allow. Only `.github/hooks/*.json` **on the default branch**; no agent-scoped, policy or plugin hooks. Release status not stated as preview on GitHub pages [Certain] | V6, G7, G8, G9 |
| Packaging | Agent plugins (Copilot, Claude and legacy OpenPlugin formats; `plugin.json`); marketplace UI Preview [Certain] | Repository files and settings; personal skills, agents and instructions via a dotfiles `.copilot` directory (cloud sandbox only); "sandbox does not ship… installed plugins" [Certain] | V7, G7, G10 |
| Model and effort per task | Model yes (list, `model-policy: required`); effort yes (`reasoning-effort`) [Certain] | Model yes (issue assignment, `@copilot`, agents tab, API `model`; else Auto); reasoning level in the UI picker [Certain]; effort via API [Unknown] | V8, G11, G12 |
| Background completion | Sessions run in the Agent Host after the window closes; the orchestrating agent can inspect other sessions' status [Certain]; push event to an outside orchestrator [Unknown] | Copilot "requests a review from you when it's finished" (notification); agent tasks API `state` (`queued`…`completed`,`failed`,`waiting_for_user`,`timed_out`) by polling [Certain]; webhook [Unknown] | V5, G6, G12 |
| Isolation per task | Worktree per session ("separates working files, not the agent's access"); optional OS sandbox for terminal commands (Linux needs bubblewrap) [Certain] | Fresh cloud sandbox (default) or Actions runner per session; firewall allowlist [Certain] | V9, V10, G13 |
| Remote human channel | Cloud/remote sessions and continuation across GitHub surfaces [Certain] | `@copilot` PR comments (writers only), GitHub Mobile, Slack/Teams, steering in the session [Certain] | V11, G5, G6 |
| Billing | AI credits (token-based) since 2026-06-01; premium requests only on legacy annual plans [Certain] | Same, plus cloud and Actions compute from a separate monthly allowance [Certain] | G14, G5 |

**Sources**
- **G** = `https://docs.github.com/en/copilot/` +
  - G1 `reference/custom-instructions-support`
  - G2 `concepts/customizations/agent-skills`
  - G3 `how-tos/copilot-on-github/customize-copilot/configure-mcp-servers`
  - G4 `how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/configure-secrets-and-variables`
  - G5 `concepts/copilot-surfaces/copilot-on-github`
  - G6 `how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-on-github`
  - G7 `reference/hooks-reference`
  - G8 `concepts/customizations/hooks`
  - G9 `how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/use-hooks`
  - G10 `concepts/security-governance-and-network-settings/about-cloud-sandboxes`
  - G11 `how-tos/use-copilot-agents/cloud-agent/changing-the-ai-model`
  - G12 `how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-via-the-api`
  - G13 `concepts/security-governance-and-network-settings/risks-and-mitigations`
  - G14 `reference/copilot-billing/request-based-billing-legacy/what-changed-with-billing`
  - Also used: G15 `reference/custom-agents-configuration`, G16 `responsible-use/agents`, G17 `how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-from-cli`, G18 `concepts/agent-capabilities/choosing-and-delegating-agent-work/delegating-and-parallelizing-work-with-agents`.
- **V** = `https://code.visualstudio.com/docs/` +
  - V1 `agent-customization/custom-instructions`
  - V2 `agents/reference/agent-skills-reference`
  - V3 `agents/reference/mcp-configuration`
  - V4 `agents/run/subagents`
  - V5 `agents/run/tools#coordinate-work-across-sessions`
  - V6 `agent-customization/hooks`
  - V7 `agent-customization/agent-plugins`
  - V8 `agents/reference/custom-agent-file-reference`
  - V9 `agents/run/worktrees`
  - V10 `agents/run/agent-sandboxing`
  - V11 `agents/run/agent-harnesses`
  - Release notes: `https://code.visualstudio.com/updates/v1_146` (2026-11-11: Local harness deprecated).
  - Feature status: `build/feature-lifecycle.json` in microsoft/vscode-docs (`agent-hooks: preview`, `cloud-sessions: experimental`, `local-harness: deprecated, removed February 2027`).

## Answers to the eight questions

**1. Hooks (G7, G8, G9, V6)**

- **Available?** Yes on both surfaces. [Certain]
- **Status.**
  - VS Code: **Preview**. G8 says the VS Code hooks experience "is in public preview", and the lifecycle file says `agent-hooks: preview`. [Certain]
  - Cloud agent: no preview label on G7, G8 or G9. [Certain that none is shown; whether it is GA is Unknown]
- **Can a hook deny?** Yes. `permissionDecision: allow|deny|ask`; a `permissionDecisionReason` is required with deny; `modifiedArgs` rewrites the call. [Certain]
- **Failures.**
  - Exit 2: deny. Other nonzero exit: deny with "Denied by preToolUse hook (hook errored)". [Certain]
  - **Timeout: fail open** on every event. In VS Code the call goes to the normal permission flow; on the cloud agent tools are pre-approved, so the call runs. Default `timeoutSec` is 30. [Certain]
  - Unparseable or empty output: "falls through to default behavior". [Certain]
  - HTTP hooks: fail open. [Certain]
- **`ask` on the cloud agent:** treated as deny ("no user is available"); the same applies in CLI autopilot. In VS Code, "do not assume it will pause an unattended session". [Certain]
- **Concurrency:** `preToolUse` hooks for parallel tool calls run concurrently. [Certain]
- **Hook file format.**
  - Current: `{ "version": 1, "hooks": { "preToolUse": [ { "type":"command", "bash"|"command"|"exec", "timeoutSec" } ] } }` in `.github/hooks/*.json`. Also read from: `~/.copilot/hooks/`, inline `hooks` in `.github/copilot/settings.json`, `.claude/settings.json`, and plugins (CLI and VS Code only). [Certain]
  - Deprecated: **the whole VS Code Local harness**, its Local hook format included, since 1.146 (2026-11-11); removal **February 2027**. [Certain]
  - So the item's note is right about the date but too narrow: it is the harness that goes, not only a file format.
- **Cloud-agent specifics:**
  - The config "must be present on your repository's default branch" (G9). G7 says "loaded from `.github/hooks/*.json` files in the cloned repository". [Certain both; how they combine is Likely "default branch wins"]
  - A `disableAllHooks` in one file only skips that file. Policy hooks, agent-scoped hooks and plugin hooks are not supported. [Certain]

**2. Custom agents per role (G15, V8)**

- **Defined by:** `.github/agents/*.agent.md` (also org and enterprise level on GitHub), `~/.copilot/agents`, `.claude/agents` (Claude format, VS Code). [Certain]
- **Front matter:**
  - `tools`: aliases `execute`, `read`, `edit`, `search`, `agent`, `web`, `todo` and `server/tool`. `[]` disables all tools; unknown names are ignored. [Certain]
  - `model`
  - `disable-model-invocation` and `user-invocable`; `infer` is retired. [Certain]
  - `mcp-servers`: cloud agent only.
  - VS Code adds `model-policy`, `reasoning-effort`, `strict-tools-list` and `hooks`. [Certain]
- **Restricting tools:** yes, by allowlist. But `execute` (shell) cannot be narrowed by path in front matter. Path limits need a hook or the VS Code sandbox. [Likely]
- **Prompt length:** up to 30,000 characters. Versions are pinned by the commit SHA of the agent file. [Certain]

**3. Dispatch**

- **VS Code** (V4, V5):
  - Subagents via `task`. Parallel use is shown in examples, but "separate contexts don't guarantee separate files". [Certain]
  - For executors that must stay apart: "Create an independent session … with a new worktree"; the agent can inspect its status and send follow-ups. This is limited by `chat.agentHost.agentOrchestrationLimits` (experimental, on by default, a sliding one-hour window; the numbers are not published). [Certain]
  - Approval prompts may appear for these steps. [Certain]
- **Cloud agent:**
  - Ways to start a task:
    - Assign an issue (UI; the issues REST/GraphQL API with `agent_assignment`: `target_repo`, `base_branch`, `custom_instructions`, `custom_agent`, `model`; marked public preview). [Certain]
    - `gh agent-task create` (gh ≥2.80, public preview; `--base`, `--repo`, `--follow`). [Certain]
    - REST `POST /agents/repos/{o}/{r}/tasks` with `prompt`, `base_ref`, `model`, `create_pull_request` (public preview; user-to-server tokens only). [Certain]
  - The agent tasks API page lists **no `custom_agent` parameter**. [Certain that it is absent from the page]
  - **Follow-up:** `@copilot` PR comments from writers (the same custom agent continues) and "Fix with Copilot" on review comments. The agent does not see issue comments added after assignment. [Certain]
  - **Completion:** a review request or notification, the API `state`, and `gh agent-task view --log`. [Certain]
- **Parallel on the cloud agent:** "you can run several sessions in parallel" in cloud sandboxes. [Certain] A numeric limit is not published. [Unknown]

**4. Instructions.** Both surfaces read AGENTS.md and SKILL.md; `.github/copilot-instructions.md` is read by VS Code (Copilot harness) and by the cloud agent (G1). [Certain]
- **Portability:** VS Code reads Claude-format plugins, `.claude/agents`, and hooks in `.claude/settings.json`, with a `PreToolUse` alias that maps Copilot tool names to Claude names (`bash`→`Bash`, `edit`/`create`→`Edit`/`Write`). [Certain]
- The cloud sandbox loads no plugins. [Certain] So the HITLD **plugin** does not carry to the cloud agent. Its pieces do, as repository files: `AGENTS.md`, `.github/skills`, `.github/agents`, `.github/hooks`. [Likely]

**5. MCP** (V3, G3, G15). Yes on both.
- The cloud agent needs:
  - an explicit `tools` list;
  - secrets as Agents secrets prefixed `COPILOT_MCP_`;
  - outbound hosts on the firewall allowlist;
  - a `local` server binary present in the sandbox. [Certain]
- **Install catch:** `copilot-setup-steps.yml` runs **only on Actions-based sessions, not cloud sandboxes** (G10). So a `hitld mcp` stdio server must ship in the repository or be fetched at run time in a sandbox session. [Certain for setup steps; the workaround is Likely]

**6. Sandbox, permissions and git**
- **Cloud agent network and secrets:** firewall with GitHub and Copilot hosts by default, plus admin allowlists. Agents secrets only; Actions secrets are not passed. In a cloud sandbox only secrets, not variables, are available. [Certain]
- **Cloud agent git and commits:**
  - "can only perform simple push operations. It cannot directly run `git push` or other Git commands"; one branch. [Certain]
  - Commits are "authored by Copilot, with the human who started the task marked as the co-author", **signed (Verified)**, and the message links to the session log. [Certain]
  - `Signed-off-by` or custom trailers (Agent-Role, Agent-Model): not documented. [Unknown] My guess: the brief can ask for trailers but the platform writes the commit, so they are not guaranteed. [Guessing]
  - Workflows on its PRs need a writer to approve them (configurable). The person who started the task cannot approve the PR. [Certain]
- **VS Code:** git runs in the user's terminal with the user's identity, so `git commit -s` and `--trailer` work as normal. [Likely; standard git, not a documented Copilot feature] The worktree is not a security boundary. The OS sandbox limits terminal reads and writes (`readwritePaths`; "denied takes precedence"). Network is open by default. [Certain]

**7. Models and cost.**
- **Cloud agent models:** Auto, or a named list (Claude Opus 5.5, Sonnet 5.5, Haiku 4.5/5.5, Gemini 3.8 Flash/4.x, GPT-5.6/6.x, Grok 4.5–4.7, MAI-Code). [Certain]
- **Billing:** AI credits (token-based) since 2026-06-01. Premium requests remain only on legacy annual plans. Cloud and Actions compute come from a separate allowance. [Certain]
- **Concurrency limits:** generic rate limits only. [Certain] No per-agent concurrency number is published. [Unknown]

**8. What changed since 2026-11-14** (from the diffs)
- VS Code hooks page:
  - dropped "(Preview)" from its title, though `FeatureStatus: agent-hooks` = preview remains;
  - added the workspace-trust requirement;
  - `chat.useHooks:false` now turns off repository and agent hooks in the Copilot harness;
  - added "deprecated Local format" migration;
  - added hook warnings (`chat.hooks.showWarnings`).
- GitHub hooks reference: added "Managed hook restrictions" (CLI only). The fail-open/fail-closed rules are **unchanged since before 11-14**; the existing table just did not record them.
- VS Code feature status:
  - `local-harness: deprecated` (1.146, 2026-11-11, so it was announced just before the last check but is missing from the design);
  - `agent-hooks` added as preview;
  - `cloud-sessions` experimental.
- VS Code docs URLs moved from `/docs/copilot/...` to `/docs/agents/...` and `/docs/agent-customization/...`.
- Cloud sandbox was extended to JetBrains (preview). Not relevant to HITLD.

## (c) Where 15.3–15.7 is now wrong or incomplete

1. **15.5 VS Code "Dispatch".**
   - "Parallel execution is not documented" is out of date. Parallel subagents are documented, but they share the worktree.
   - The better primitive for executors is **agent-created independent sessions with a new worktree**, plus status inspection and follow-up messages (V5).
   - `parallel_subagents` should be read as "parallel sessions with worktrees", subject to the experimental orchestration limits.
2. **15.5 VS Code "Hooks".**
   - Missing:
     - the Copilot hook format is the CLI format, not a VS Code-specific one;
     - agent-scoped `hooks` in `.agent.md` work in VS Code;
     - hooks need workspace trust and can be turned off by the User setting `chat.useHooks`;
     - the fail-open cases (timeout, HTTP, no output).
   - The Local harness and its hook format are deprecated and go in February 2027. The adapter must target the Copilot harness only.
3. **15.5 VS Code "Tools".** The workspace `.mcp.json` is right. Add that `.vscode/mcp.json` is the deprecated Local format.
4. **15.5 VS Code "Isolation".** Add the OS-level agent sandbox (terminal read/write paths, network). It is a second fail-closed layer for writes made from the shell, though not for the edit tool, which is gated by permissions. [Likely; the sandbox page is about terminal commands]
5. **15.5 cloud agent "Dispatch".**
   - Add the REST agent tasks API (preview; no `custom_agent` field) and issue assignment through the API with `agent_assignment.custom_agent` and `model` (preview).
   - `gh agent-task create` is still preview, and its page lists no custom-agent flag.
6. **15.5 cloud agent "Constraints".**
   - "Capped at 59 minutes" applies only to **Actions-based** sessions.
   - Since 2026-10-28 the new "Copilot in the cloud" experience defaults to **cloud sandboxes**, which:
     - have no `copilot-setup-steps.yml`, no self-hosted runners and no variables (secrets only);
     - can span repositories in one organization;
     - keep chat data for the life of the account (Actions: 28 days).
   - The adapter must choose and pin the environment: "you choose the environment when the session starts".
7. **15.5 cloud agent "Hooks: a subset… the merge queue is the real guard".** Incomplete:
   - `preToolUse` deny works, `ask` = deny, and a crash fails closed;
   - but a timeout or empty output means **allow** (tools are pre-approved);
   - the hook config is taken from the **default branch**;
   - agent-scoped hooks are not supported;
   - the role must come from the custom agent name or the prompt (`COPILOT_AGENT_PROMPT` is in the environment). [Certain env var; role detection is Likely]
8. **15.5 cloud agent "Tools".** `COPILOT_MCP_*` is still right, but secrets now live in the repository- or organization-level **Agents** secrets type; the `copilot` environment was migrated automatically. A local MCP binary needs an install path that does not rely on setup steps.
9. **15.5 cloud agent "Claim and close".** The brief's claim commit must go to the platform-made `copilot/...` branch. The agent "cannot run git push or other Git commands" directly. The design's `Signed-off-by` and Agent-Role/Agent-Model trailer requirements cannot be confirmed for cloud-agent commits. Commits are authored by Copilot with the human as co-author and are GitHub-signed.
10. **15.3 interface.**
    - `usage_reporting` for Copilot is token-based AI credits, not "requests". Per-task usage via the API or the session is [Unknown]; `/usage` exists in the session (G6).
    - `effort_selection` is true for VS Code (`reasoning-effort`) and true in the cloud-agent UI.
    - `hooks: 'full'|'subset'|'none'` cannot express "hooks that deny but fail open on timeout". Add a field such as `hook_fail_mode: 'closed'|'open-on-timeout'|'open'`, or treat open-on-timeout as `subset`.
11. **15.7 table.**
    - "Preview" for VS Code hooks is still right, but the row should note the fail-open cases.
    - "Model and effort: effort unconfirmed" (VS Code) is wrong: it is now yes.
    - "Background completion: unconfirmed" (VS Code) is now partly answered by session-status tools.
    - The cloud agent "Subset" hooks cell needs the default-branch and pre-approved notes.
    - The VS Code source URLs are stale.

## (d) Three biggest open questions for the owner walk-through

**Q1. How does the executor guard fail closed when a hook timeout fails open by design?**
- A. **Hook plus a self-deadline.** The guard script enforces its own deadline below `timeoutSec` (for example a 60 s budget inside `timeoutSec: 120`) and exits nonzero on any internal error or timeout, which denies. It never relies on empty output, and it emits an explicit allow only on a positive match. The rest of the window is a hard hang or a kill by the runtime, which still fails open. Back it with the merge-queue check: refuse merges outside the claim's `touches` and role paths. [Likely workable]
- B. **A, plus the OS sandbox on VS Code** (`readwritePaths` limited to the worktree and role paths, shell network off). The cloud agent instead relies on the platform's single-branch push plus the merge queue.
- C. **Treat Copilot as `subset` until the vendor offers fail-closed timeouts.** Copilot executors get public items only (as 15.3 says now). This conflicts with the decision that executors must run on Copilot.

**Q2. Which dispatch primitive does the adapter use on each surface?**
- VS Code options:
  - (i) subagents via `task`: parallel, but one shared worktree, so only read-only roles (reviewer, adversary);
  - (ii) agent-created independent sessions with a new worktree each, for executors; experimental orchestration limits apply; the completion report is read through session-status tools;
  - (iii) the owner starts sessions by hand.
- Cloud agent options:
  - (i) assign the public-twin issue through the API with `agent_assignment.custom_agent` and `model` (preview; always opens a PR; GraphQL needs the `GraphQL-Features` header, and this session's own gh cannot use GraphQL);
  - (ii) the REST agent tasks API (preview; no custom agent, so the role goes in the prompt);
  - (iii) `gh agent-task create` (preview).
- Completion is a review request plus API polling at defined points. Follow-up is `@copilot` on the PR.

**Q3. Commit provenance on the cloud agent: DCO and Agent-Role/Agent-Model trailers.**
- A. Relax the rule for cloud-agent commits: GitHub's signature, Copilot as author and the human co-author count as provenance. The merge queue adds the trailers (or a `Signed-off-by` from the owner) when it squashes or rebases.
- B. Keep the rule. The brief asks the agent for trailers; the merge queue refuses commits without them; measure the hit rate in evals (HITLD-33) before relying on it.
- C. Run cloud executors only through a merge step that re-commits under the owner's identity with `-s` and trailers, which rewrites authorship (a cost to traceability).
- Related, and to settle in the same session: classification. Cloud-sandbox chat data is kept for the life of the account, against 28 days for Actions. That bears on what a cloud executor may receive (HITLD-637).
