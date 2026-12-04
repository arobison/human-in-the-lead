# Copilot probes for HITLD rc.3 (run on your laptop)

Nothing here has been run against a real Copilot CLI. The script is a first draft. Some flags are assumed (`--no-color`, `--no-ask-user`, the `matcher` key in the hook file, `--allow-tool='write'`, `--resume=<id>`). If the CLI rejects one, edit the line and rerun; a rejected flag is itself a finding, so send the error.

## Part 1: the script (about 10 minutes, a handful of premium requests)

    bash run-probes.sh                 # uses your default model
    MODEL=<model-id> bash run-probes.sh

Requirements: the `copilot` CLI signed in, bash, git, python3. It works in a throwaway git repository under a temp directory. It never touches your real repositories and never pushes. At the end it prints a summary and writes `~/copilot-probe-results-<time>.tgz` with tokens, emails and your home path redacted. Skim `SUMMARY.md` inside before you send it.

What it settles:
| Probe | Question | Reading the result |
|---|---|---|
| P1 | Does a repo hook deny a tool call, and which output shape does the CLI honour (nested, top-level, exit 2)? Does a slow hook fail open? | In `SUMMARY.md`, `ran=YES` means the deny was NOT honoured. The payload shapes show the real field names. |
| P1c | The real input of an edit/create call | Needed so the guard can check write paths. |
| P9 | What identity or session variables a shell command sees | Decides how an executor learns who it is. |
| P5 / usage spike | Do the JSON stream, logs or `--share` transcript carry token or credit usage? | Lists fields with usage-like names. |
| Close signal | Which lifecycle hooks fire (sessionStart, stop, sessionEnd) | `lifecycle.txt`. |
| P8 | Does `--resume` work as a message to a stored session, and what happens when two processes use one session? | The `p8-*` files. |

## Part 2: manual checks in VS Code (about 20 minutes)

Do these by hand in VS Code with GitHub Copilot Chat; note what you see.

1. **Hooks load from a plugin and from the repo (P4).** In a scratch repo with the same `.github/hooks/probe.json`, ask an agent session to run a shell command. Does the hook log fire? Repeat with the setting `chat.useHooks` off. Does a `.claude/settings.json` hook also fire?
2. **Agent-created sessions (P18).** Ask an agent session: "Create a new independent session in a worktree and have it write hello.txt." Note: does it work, does the child have its own worktree, and does the setting `chat.agentHost.agentOrchestrationLimits` show real numbers?
3. **Status and final message.** From the parent, ask for the child's status and final message. Does it return the final message, or only a state?
4. **Child to parent (the open question).** Give the child the parent's session id in its prompt and ask it to message the parent when done. Does the parent receive it, and does it wake?
5. **Usage figure.** Where does the VS Code UI show consumed usage for a session? Hover, details pane, a log? Note the exact place and whether it appears in any file under `~/.copilot` or the VS Code logs folder (Output panel, "GitHub Copilot Chat").
6. **Fusion.** Run one task on Auto/Fusion. Is the list of models used visible anywhere other than the hover (logs, session files)?
7. **Background wake (P10).** Start a long task in a session, close the chat panel, and see whether the session continues and notifies when it finishes.

Send back: the tgz from Part 1 and a few lines per manual check (works / doesn't / what you saw).

## v3 (run this one; it replaces run-probes.sh v2)
Changes after your first run and the `copilot --help` output:
- P8 no longer combines `--trust-folder` with `--session-id`/`--resume` (the CLI refuses). The first run is trusted and its session id is read from the JSON stream; the resume runs are in an untrusted folder.
- New `p8-resume-guard`: the CLI help says a `-p` run in an untrusted folder skips repository hooks. If `ran-resume-nested` exists, a resumed run had NO guard. That would mean every resumed executor needs the folder in `trustedFolders`.
- New `p8-setid` / `p8-setid-resume`: can a launcher choose the session id with `--session-id`, then resume it?
- New `p1-sleepdeny`: the hook sleeps 8 s (timeout 3 s) then denies. `ran-sleepdeny` present = the timeout fails open.
- `p5-usage` now passes `--usage-output-file`: the help says it writes AI credits, premium requests and input, output, cache and reasoning tokens per model and per agent. SUMMARY.md prints it.
