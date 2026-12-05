---
id: HITLD-1197
title: A store shared by machines on different releases refuses or warns, so an older writer cannot silently drop newer ledger lines
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
---

## Done when



- When a machine on a newer release writes to a store that a machine on an older release also reads, the older one learns of it. Either a store-level release marker makes the older release refuse, or a check at upgrade or store sync warns. Nothing stays silent.
- A test shows an older reader does not take a lease or dispatch twice because it missed `lease-taken`, `dispatched` or `merge-approved` lines.
- The release note and the upgrade guide say what to do.

## Notes

From the independent review of PR 759 (HITLD-1112): rc.1's `readLedger` turns a newer line into a `problems` entry and drops it from `events`, and nothing stops work when `problems` is non-empty. Today only the release note ("upgrade together") guards against it. A design decision first (marker versus check), so it needs the owner's yes on the approach. Next release by default (HITLD-874).

Checked: searched the tracker for "mixed", "older release", "store marker", "newer ledger" on 2026-11-30. HITLD-110 (upgrade on a pin change) covers upgrading a project, not two machines sharing a store; HITLD-652 is the v3 schema approval. Neither covers this.
