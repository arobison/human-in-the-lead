---
id: HITLD-805
title: The design says how an owner decision reaches the orchestrator's permission checks
kind: work
state: planned
created: 2026-11-22
project: HITLD-15
needs: [HITLD-254]
constraint_of: [HITLD-404 c4]
---

## Why

HITLD-803 (the owner, 2026-11-22) settles how an owner decision reaches the orchestrator's permission checks: allow rules plus a signed decision check. Design parts 4 (decision rights) and 13 (operations) must say it, and `docs/` changes only through the curator job and a design PR.

## Done when

- Parts 4 and 13 say the chosen answer: committed `.claude/settings.json` rules rendered from `rights.preauthorized`; the command list as data (the merge commands and `store pull`, `store push` and `store status` are on it, store attach is not unless a hook is shown to work); that a command runs only with a recorded owner decision of its kind, from another writer, not a default and not reversed, with signed proof named as the hardening (HITLD-36); that taking a command off the list is a policy pull request; and that every use is logged.
- The text states what the cloud probe must show before any claim is made about a cloud session (HITLD-1114).
- The design PR reaches main only with the owner's own yes. `npm run check` and `hitld work check` pass.

Moved from rc.2 to rc.3 by the owner's cut-line decision HITLD-972 (2026-11-23).

Moved from rc.3 back into rc.2 at the owner's word (2026-11-25): the owner types an allow in the orchestrator's session for every merge pass (two per pull request: the pass that merges main in, then the pass after checks re-run), and asked why. HITLD-803 already settled the fix; this puts its three pieces (this item, HITLD-804, HITLD-805) in rc.2. Owner-held: a permission and guard surface.

## Amended 2026-11-29 (decisions HITLD-1102 to HITLD-1106)

The owner answered the five design questions in the chief-of-staff session; the draft text is in the HITLD-805 design read. rc.2 builds only the probe and the merge and sync rules (HITLD-1114, 1115, 1116). This design PR reaches main only with the owner's own yes.

Checked: searched work/items for the same design text; HITLD-254 is the question this settles and closes with the PR.

## Probe result and docs finding (2026-11-29, HITLD-1114, decision HITLD-1133)

Observed: committed `permissions.allow` and `permissions.deny` rules are read in a one-repository cloud session and applied (accept or reject by rule, source config). Observed: `add_repo` still asks (`server_policy_ask_only`) despite a committed allow rule. Inferred, supported by the permissions documentation: a hook allow does not override ask rules or an organization-forced ask, so the store attach stays owner-typed; whether a PermissionRequest hook can answer it is parked in HITLD-1117. Inferred, not observed: the rules keep applying after a second repository is attached, and the cloud documentation says only a session with one repository reads the committed file.
