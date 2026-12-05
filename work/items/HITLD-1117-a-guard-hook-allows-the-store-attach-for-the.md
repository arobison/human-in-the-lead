---
id: HITLD-1117
title: A guard hook allows the store attach for the owner-configured store address only
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1114]
constraint_of: [HITLD-404 c1]
---

## Done when

- A cheap check settles whether any hook type can answer the server-forced ask on `add_repo`: first read the hooks and permissions documentation for a PermissionRequest hook, then, only if it does not rule it out, one throwaway cloud session with the owner present to answer one prompt.
- If a hook can allow, a hook allows `add_repo` only for the store address the owner configured and denies any other repository; a test shows a different repository is refused.
- If no hook can, this item is dropped with the finding recorded on HITLD-804 and HITLD-805, and the owner-typed attach is the long-term path.
- `npm run check` and `hitld work check` pass.

## Why

Owner decision HITLD-1103 (2026-11-29): a hook, if the probe passes. Removes the last prompt in the orchestrator's cycle without a blanket allow.

## Notes

Parked by the owner (decision HITLD-1133, 2026-11-29): the HITLD-1114 probe saw `add_repo` ask under `server_policy_ask_only` even with a committed allow rule, and the Claude Code permissions documentation says a PreToolUse allow does not override an ask rule or an organization-forced ask (parameter-scoped allow for an MCP tool is not documented either). The one door the docs leave open is a PermissionRequest hook. A local project does not meet this prompt because its private store is a local folder; here the store is a second repository.


Owner-held: guard hook. rc.3 (decision HITLD-1106); retarget if the probe is positive early. Related: HITLD-674 (store attach).

Checked: searched work/items for store attach, add_repo and hook; HITLD-674 covers the attach behaviour, none covers a hook for it.

Moved on 2026-11-30 from HITLD-67 to HITLD-404 c1 by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
