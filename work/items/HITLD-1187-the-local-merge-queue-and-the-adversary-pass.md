---
id: HITLD-1187
title: The local merge queue and the adversary pass run a branch's tests without the owner's credentials, network or home directory
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
needs: [HITLD-955]
constraint_of: [HITLD-69 c2]
---

## Done when

- In local push mode the queue and the adversary pass run a branch's tests under a separate OS user or namespace with no network and no home directory.
- A check shows CI for agent branches holds no secret and a read-only token.
- `hitld work check` passes (and `npm run check` and the offline eval gate if files change).

## Why

They now run as the orchestrator's user beside the GitHub sign-in and the store (design 14.2, 6.3 'it is not a sandbox'). Decision HITLD-1171, from the owner's walk-through of `Fable design implications.md` on 2026-11-30.

## Notes

Proposed: reuses the per-OS mechanism of HITLD-955. Tests that need the network break and need an allowance.

Checked: searched work/items for branch tests, sandbox and credential; HITLD-955 sandboxes executors, not the queue.
