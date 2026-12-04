---
id: HITLD-1227
title: "Spike: what close signal and usage figure a VS Code Copilot worktree session gives, written up with a decision on the fallback"
kind: work
state: done
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- A written result says, for a VS Code Copilot worktree session on the owner's machine and for a `copilot -p` run, how the end of a session is seen (the stop and `sessionEnd` hooks, the closing commit, a status call) and what usage figure each reports, including the figure the VS Code UI shows and whether it can be read programmatically. Done: see Result.
- Done: see Result. The result says whether a per-session usage figure is available for each local surface; where it is not, it names the fallback of the decision HITLD-1213 (the closing commit as the signal, usage unknown, request and credit and wall-clock caps) and whether that is enough for the budget and the pace controller.
- Follow-up items are filed from it, each with a done-when, after a search of the tracker. Done: HITLD-1238, 1239 and 1240.
- `hitld work check` passes.

## Why

The owner said there must be a usage figure per session, as VS Code shows one. The CLI probes answer it for `copilot -p` and ACP, but nothing yet shows how a VS Code worktree session ends or what it reports. Without it the VS Code executors run with no cap. It serves the owner, who sets the budgets.

## Notes

The decision HITLD-1213 (2026-12-02). Probes already show: the stop and `sessionEnd` hooks fire once per `-p` run, within the same second of each other; `read_agent` returns a child's turns; the usage file is per run. Not probed: VS Code session close, VS Code usage. Needs the owner's laptop for a probe script. Related: HITLD-611.

Checked: searched work/items for close signal, sessionEnd, usage and VS Code. Found HITLD-611 (Claude sessions), HITLD-642 and HITLD-643 (the Copilot adapter is designed later), HITLD-106 and HITLD-792 (Claude Code hooks); none studies the Copilot close signal. No duplicate.

## Result (2026-12-04)

Run on the owner's Mac with VS Code 1.141.0 (stable), whose Copilot sessions run the Copilot runtime 1.0.116 inside the app (provider `copilotcli`); three probe scripts (v5 local session, v6 and v7 worktree sessions), each in a throwaway repository. Each fact is tagged observed or from the docs.

- **Hooks.** Observed: repository hooks (`.github/hooks`) fired in a local session, once for each of the two event spellings registered (camelCase and PascalCase: `toolName`/`toolArgs`, `tool_name`/`tool_input`). Observed: in an Agents-window worktree session they logged nothing, in two of two sessions, while VS Code's own hooks ran. Observed: a user-level hook in `~/.copilot/hooks` fired for every event in both worktree sessions. Not separated: whether folder trust or the worktree path stops repository hooks (the second session's trust setting could not be confirmed). Docs: user, policy and plugin hooks run regardless of repository trust. Not probed: a plugin hook in a worktree.
- **End of a session.** Observed on a local session: `agentStop` (reason `end_turn`) and `sessionEnd` (reason `complete`) within 40 ms at the end of every turn. Observed on worktree sessions: `agentStop` at the end of the turn, then `sessionEnd` (reason `user_exit`) 40 to 80 s later, followed within 20 ms by a `session.shutdown` record in the session file. Not separated: whether Mark as Done, a window reload or leaving the session fires it. Observed: Mark as Done removed the worktree folder. Observed: nothing fired on a local session's tab being closed. No status API is documented.
- **Usage.** Observed: every session writes `~/.copilot/session-state/<id>/events.jsonl`. It holds `session.usage_record` for each model call (token details by type, model, credits, duration), `session.usage_checkpoint` (running `totalNanoAiu`, `totalPremiumRequests`), and at the end `session.shutdown` with an `accountingSnapshot`: `totalNanoAiu`, `totalPremiumRequestCost`, `tokenDetails` (input, cache_read, cache_write, output), per-model and per-agent metrics, and code changes. This is the same shape as the CLI's `--usage-output-file`. The figure the VS Code hover shows matched `totalNanoAiu` (152,686,800 shown as 0.2 credits). Worked example, two worktree sessions: fresh input 9, cache write 7,643 and 16,858, output 190 and 228, so the ledger figures are 7,842 and 17,095 (cache read 42,582 and 33,416 left out), and 103,396,650 and 178,941,700 nano credits. In the usage records the `input` token count is already fresh, with cache read counted apart.
- **Model.** Observed: Auto is Copilot Fusion, and the session records `selectedModel: auto`, the `chosenModel` (`mai-code-2-flash`, `gpt-6-luna`) and a `selectionReason`. Not probed: Fusion's Standard, High and Max modes.
- **Worktrees.** Observed: VS Code made the folder `<repo>.worktrees/<slug>` on branch `agents/<slug>`. The worktree flow is in the Agents window (Chat: Open Agents Window, New Session, This Computer, folder, isolation New Worktree).
- **Not found:** an OpenTelemetry file (the setting wrote nothing), an Agent Debug Logs summary, and the numbers behind `chat.agentHost.agentOrchestrationLimits`.

**Answer.** A per-session usage figure a program can read exists on every local surface: `--usage-output-file` and ACP for `copilot -p`, and the session file for VS Code sessions, local and worktree. The fallback of the decision HITLD-1213 (usage unknown, request and credit caps) is not needed for usage; the closing commit stays the authoritative end, with the session file's shutdown record and the `sessionEnd` hook as hints, since the hook fires per turn on one surface and once at the end on another. The guard is the gap: a repository hook does not load in a VS Code worktree session, so the guard must be delivered at the user level or as a plugin there, and the canary must run in the worktree. A sixth fact for the design: VS Code names the worktree branch itself.

Follow-up items filed from this result: HITLD-1238 (a user-level hook for worktree executors), HITLD-1239 (reconcile reads the session-state end record), HITLD-1240 (the worktree branch name against the claim branch). The existing items HITLD-1222, 1225, 1226 and 1233 are updated with the facts above.

## Addendum (2026-12-04): the plugin route

A fourth probe (v8) installed a local plugin whose only job was to log hooks, in VS Code 1.141.0 on the owner's Mac.
- Observed: the plugin's hooks fired for every event in an Agents-window worktree session (session start, two tool calls with their results, agent stop), and VS Code's own `/hooks` listing showed the repository hooks as "Won't run" and the plugin hooks as enabled. So a hook delivered by an installed plugin runs in a worktree session where a repository hook does not. The decision HITLD-1241 (the owner chose to probe this first) is answered.
- Observed: the explanation text next to "Won't run" was not captured, so the cause is the badge's own wording, not yet read; the docs say repository hooks need a trusted folder.
- Observed: VS Code copied the plugin to `~/.copilot/installed-plugins/_direct/<name>-<hash>/` and ran its hooks with that folder as the working directory; the payload's `cwd` is still the session's worktree folder. A change to the plugin needs a reinstall. Also observed: the plugin showed in Customizations only after a VS Code restart.
- Observed, new for the guard: with the model Auto chose this time (`gpt-6-luna`) the file-writing tool is named `apply_patch`, and its `toolArgs` is a string, a patch (`*** Begin Patch`, `*** Add File: D.txt`, `+hello`), with a path relative to the session folder; the earlier Auto choice used `create` with `path` and `file_text`. The guard must read both (HITLD-1222).
- Observed: the worktree session ran in a worktree of the probe repository (`repo.worktrees/<slug>`).
- Docs, not probed: a plugin in the Claude layout (`.claude-plugin/plugin.json`, `hooks/hooks.json`), which is what the HITLD plugin already is, is read by VS Code; whether its hooks fire in the Copilot harness is the item HITLD-1238's first task.
