---
id: HITLD-1352
title: "Spike: Omnigent as a launch option behind an executor profile, tested on one small item with the guard, telemetry, exit code and usage checked"
kind: work
state: proposed
created: 2026-12-06
project: HITLD-15
---

## Done when

- One small, well-specified item runs through Omnigent (https://github.com/omnigent-ai/omnigent) as the launch command of an executor profile (HITLD-956), on this machine, in a sandbox, and the result states plainly whether each check held: (1) HITLD's commit guard hook fires when the real Claude Code CLI is run through its `claude-sdk` harness; (2) its anonymised telemetry is off and the agent receives only the environment variables the profile names; (3) a non-interactive run returns an exit code and a report HITLD can read; (4) a token count HITLD's budget can use is available; (5) one trivial item on a local model through Ollama, with the report-shape failures counted as in HITLD-960.
- The write-up records the Omnigent version, the licence, how the harness was started, and what HITLD would have to build to use it as a harness adapter, so the result can be repeated.
- `hitld work check` passes.

## Why

The owner asked on 2026-12-06 whether Omnigent would be useful inside HITLd, and whether HITLd is reinventing it. A read of its README and docs (one agent's read; not tested) found it launches the real Claude Code CLI as a subprocess, runs headless, has a REST API and MCP relay, a deny-by-default environment and a sandbox, and supports Ollama through an OpenAI-compatible endpoint. It also found anonymised telemetry on by default, no audit record of approvals, and no statement that the CLI's own hooks fire under every harness. The checks above are the ones that decide whether it is a launch option.

## Notes

Checked: HITLD-616, 956, 959, 960 (the local model pilot), 541; none names Omnigent. Not built before the rc.3 design items; place with HITLD-960. Placement is the owner's. The spike never touches the merge path.
