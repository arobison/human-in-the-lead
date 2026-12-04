---
id: HITLD-1206
title: "A hitld launcher owns the Copilot sessions over ACP: it starts an executor, sends follow-up rounds, records each prompt's usage, and never auto-approves a permission request"
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c2]
---

## Done when

- A `hitld` command (the launcher) starts `copilot --acp` as a child process it owns, creates or loads a session, sends a prompt, and sends follow-up prompts to the same session; the session keeps its context across prompts (a test with a stub ACP server, and one recorded run against the real CLI, show a code word carried from one prompt to the next).
- The launcher writes a ledger event for each prompt with its usage as ACP reports it: fresh input (inputTokens minus cache read minus cache write), output and cache write count toward the ledger, cache read does not; model ids are normalised from the dot form (`claude-sonnet-5.5`).
- The launcher never auto-approves an agent's permission request. A request is answered by the guard's policy, or cancelled when the policy says nothing; a test shows a permission request for a denied tool is refused and logged, and a test shows no code path answers `allow` on its own.
- The launcher passes the executor's identity (`HITLD_*` environment, the dispatch ID) and sets the session ID itself, so the guard and the ledger can tie each prompt to its dispatch.
- The chief of staff and the orchestrator start and message executors only through the launcher. The chief of staff does not dispatch work items; the orchestrator does, as today.
- The launcher says what it cannot do: no channel back from a child to its parent (the closing commit plus a stop or end-of-session hook signal carry the report), and a controller that dies takes its sessions with it unless the sessions are reloaded by ID.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Copilot's ACP mode is the only documented way to send a follow-up round to a live session from outside it, and a process started from an agent's shell tool does not reliably outlive the call. Without one owner process, every follow-up round would be a fresh session that loses its context, and nothing would record each prompt's usage. It serves the owner, who needs the cost and the guard on every Copilot dispatch.

## Notes

From the Copilot probes the owner ran on 2026-12-01 (probe v3 and the messaging probe): `copilot --acp` answers `initialize`; a follow-up `session/prompt` on the same session kept context; `session/list` and `session/load` work; a second process could load and prompt a live session; ACP returns usage per prompt (inputTokens includes cache). A client that auto-approved permission requests was refused by the auto-mode classifier, so the launcher must not do that. Design rules still open: the interim public-only hardened hook and the sandbox exchange folder (HITLD-955, HITLD-959), the guard timeout that fails open, and follow-up rounds in an untrusted folder skipping repo hooks. rc.3 by the owner's decision of 2026-12-01 (Copilot-only control plane, local first); it is a constraint of the Copilot milestone HITLD-1221 (clause c2) and the owner's decision is HITLD-1220. Related: HITLD-616, HITLD-643, HITLD-1185.

Checked: searched work/items and work/milestones for ACP, "Agent Client Protocol", launcher and Copilot. Found HITLD-616 (design of calling out to other harnesses; design only), HITLD-643 (the Copilot adapter design and support-table refresh), HITLD-1185 (a neutral headless harness spike), HITLD-33 (live evals on a Copilot profile) and HITLD-1026 (a detached executor in a cloud session); none builds a launcher or mentions ACP. No duplicate.

## Added on 2026-12-04 (probe notes, scratchpad sweep HITLD-1253)

- A Copilot CLI notice 'Connected Connectors could not be loaded' can appear in the text of an ACP reply; the launcher's client must ignore it.
- The launcher may want to pass `--max-ai-credits` (a per-round credit cap) and `--secret-env-vars` (strips secrets from the shell and MCP environments, next to the HITLD_* variables); neither was used in the probes. Not yet a decision.
