---
id: HITLD-1114
title: A cloud probe shows whether a committed .claude/settings.json is read in a session, and whether a hook can allow the store attach
kind: work
state: done
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-67 c1]
---

## Done when

- A probe in a cloud session with one repository shows whether the harness reads the committed `.claude/settings.json` `permissions.allow` rules for that session. Done: see Result.
- The result is written as a short note on HITLD-804 and HITLD-805, each fact tagged as observed or inferred. Done.
- The probe leaves no change on main. Done: the probe branch is not merged.
- Moved out, not done: the second-repository case (needs a person to answer one attach prompt; observed instead in the first orchestrator session after HITLD-1115, see that item) and the hook probe (parked, decision HITLD-1133, now HITLD-1117).

## Why

Owner decisions HITLD-1102 and HITLD-1103 (2026-11-29) pick committed settings rules and a store-attach hook "if the probe passes". Nothing yet shows either works in a cloud session, and the permission design depends on it.

## Result (2026-11-29, probe branch hitld/HITLD-1114-a-cloud-probe-shows-whether-a, head 20ba0a7; not merged)

- Observed: in a cloud session started on one repository (default mode), the harness read the committed `.claude/settings.json` rules at session start. An allow rule for a Bash command and one for the MCP tool `list_repos` skipped the prompt (accept, reason rule, source config), and a deny rule refused (reject, reason rule, source config).
- Observed: `add_repo` raised a permission request with `server_policy_ask_only: true` although a committed allow rule named it. A committed rule does not remove the store-attach prompt.
- Inferred, not proven: a rule written to the checked-out settings file mid-session took effect without a restart (a deny refused its command in an auto-mode session; the classifier refused the retry, so the cause is not certain).
- Inferred: a hook's allow is decided at the same client step and would not pass a server-forced ask. The official docs say the same (permissions page: a matching ask rule still prompts when a hook returns allow; an organization-forced ask for a connector tool still prompts after a hook allow). The docs do not say whether a PermissionRequest hook can answer such an ask. Not run.
- Inferred, not observed: attaching a second repository mid-session keeps the committed rules; a session started with two repositories may not read the repository's settings (the cloud documentation says only a session with one repository reads them).
- Cost: 102,571 tokens excluding cache reads, $2.14 list price.

## Notes

Probe B1 of the HITLD-805 design. Blocks the committed-rules build, the hook item and any claim in design text. The owner's own yes is needed only for any step that changes a guard.

Checked: searched work/items for probe, hook-allow, settings.json and preauthorized; HITLD-464 mentions hooks for secrets and HITLD-792 enables the plugin in cloud, neither probes permission rules.
