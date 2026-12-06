---
id: HITLD-804
title: An orchestrator session is started with permission rules for its owner-authorized commands, and each command runs only with a matching signed owner decision
kind: work
state: planned
created: 2026-11-22
project: HITLD-15
needs: [HITLD-254]
constraint_of: [HITLD-404 c4]
---

## Why

The owner decided (HITLD-803, 2026-11-22) how their decisions reach the orchestrator: standing allow rules plus a signed decision check. On 2026-11-22 orch-6's harness refused `dispatch start` because the owner's list came through the chief of staff and not through a message typed in its own session, and the run's cap of 2 (HITLD-204) could not be raised without the owner typing in that session. The owner wants never to talk to the orchestrator.

## Done when

- The committed `.claude/settings.json` holds `permissions.allow` rules rendered from `rights.preauthorized` (decision HITLD-1102): `dispatch start`, `dispatch follow-up`, `config write person` and `config write machine`, `run start --replace`, `run resume`, `quota declare`, the merge commands and `store pull`, `store push` and `store status` (decisions HITLD-1104). The list is data in the policy, not code. `store attach` is not on it unless the cloud probe shows a hook can allow it for the owner-configured address only (HITLD-1103, HITLD-1117).
- Each listed command, before it acts, finds a recorded owner decision of the command's kind, from another writer, not a default and not reversed, and refuses with a typed fault naming the missing decision when there is none. Proof of the answer is verified once signed answers land (HITLD-36, HITLD-564), named as the hardening (decision HITLD-1105).
- Every use is a `rights log` entry; a revoked decision makes the command refuse at once. Taking a command off the list is a policy pull request, not a rewrite at run start.
- Tests cover a command with a matching decision, one without, a revoked one, a command outside the list, and a default-answered decision, which does not authorize. `npm run check`, the offline eval gate and `hitld work check` pass.
- A permission and guard change reaches main only with the owner's own yes.

Moved from rc.2 to rc.3 by the owner's cut-line decision HITLD-973 (2026-11-23).

Moved from rc.3 back into rc.2 at the owner's word (2026-11-25): the owner types an allow in the orchestrator's session for every merge pass (two per pull request: the pass that merges main in, then the pass after checks re-run), and asked why. HITLD-803 already settled the fix; this puts its three pieces (this item, HITLD-804, HITLD-805) in rc.2. Owner-held: a permission and guard surface.

Seen again 2026-11-29: at the hand-over to orch-19 the store attach and every merge pass again needed the owner's typed allow in the new session. This item (signed owner decisions behind permission rules) is the designed fix.

## Amended 2026-11-29 (decisions HITLD-1102 to HITLD-1106)

Scope for rc.2 is the probe (HITLD-1114) plus the committed merge and sync rules (HITLD-1115) and the skill change (HITLD-1116); the store-attach hook is HITLD-1117 (rc.3). The build depends on the probe showing the harness reads the committed rules in a cloud session (probe B1). The first bullet's "at run start" wording is replaced because hitld cannot grant the orchestrator a permission; only committed settings the harness reads can.

Checked: searched work/items for preauthorized and settings.json; the new build items HITLD-1114 to 1117 split this item's work and are linked here rather than duplicated.

## Probe result and docs finding (2026-11-29, HITLD-1114, decision HITLD-1133)

Observed: committed `permissions.allow` and `permissions.deny` rules are read in a one-repository cloud session and applied (accept or reject by rule, source config). Observed: `add_repo` still asks (`server_policy_ask_only`) despite a committed allow rule. Inferred, supported by the permissions documentation: a hook allow does not override ask rules or an organization-forced ask, so the store attach stays owner-typed; whether a PermissionRequest hook can answer it is parked in HITLD-1117. Inferred, not observed: the rules keep applying after a second repository is attached, and the cloud documentation says only a session with one repository reads the committed file.

## Observed 2026-11-30 (HITLD-1151, finding HITLD-1203)

Observed: in orchestrator session orch-22 (two repositories attached), `hitld store pull` and `hitld merge` for pull requests 759 and 760 were denied although `Bash(hitld merge)` and `Bash(hitld store pull)` are in the committed `.claude/settings.json` (HITLD-1115). The go came from the chief of staff as a peer message, not as the owner's own typed message. The owner's approvals were already stored. Not separated yet: whether the rules do not reach a two-repository session, or the classifier denies a peer-sent go. HITLD-1203 holds the probe that separates them; this build waits on it.


## Seen on 2026-12-06

The auto-mode permission check refused an executor's send_message to the orchestrator (HITLD-1326), and the orchestrator's own `quota declare`, `rights log` and `dispatch start` until the owner typed in its session. The repository's allow rules reach only a session with one repository, and the orchestrator has two (HITLD-1348 covers finding a finished executor from its branch).
