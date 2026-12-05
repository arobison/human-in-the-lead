---
id: HITLD-1329
title: A rights ask can leave a decision item with no ask record and no asked or sent events, and one ask in a script ran for twenty minutes
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
source_issue: 822
---

## Done when

- The ask writes the ask record and the `asked` event before or together with the item, or a recovery step finds and completes an item that has neither.
- A reproduction of two asks run back to back in one script finds where the time goes, and each ask finishes within a set bound.
- A test kills the ask after the item is written and checks the recovery.
- `npm run check` and `hitld work check` pass.

## Why

GitHub issue 822: the second of two rights asks in one script wrote the decision item and then spent about twenty minutes on the CPU without writing its `asked` and `sent` events. On main `askQuestion` (core/lib/rights/flow.mjs) creates the item first, then the ask record, then the trust and ledger events, with nothing transactional and no repair, so a kill or hang in between leaves a planned decision with no ask record; `pendingDecisions` then lists it with a null `asked_at`. The cause of the long run is not found: several steps cost more as the repository and the store grow (branch scan after a create, a full work check before and after, a rewrite per link).

## Notes

Next release by default (the rc.2 freeze, HITLD-874); it touches Consumer live clause c3 (every choice recorded with its trust and attention records) if it hits in the self-hosted run. Related: HITLD-1287 (tracker reads slow with branch count, issue 694), HITLD-288 (a different ledger gap, in `rights reverse`). Owner-held: decision rights.

Need:
- Asked: bug: A second rights ask in one script hangs after writing the item and never records its ledger events (GitHub issue 822)
- Need: Every ask leaves a complete record, and takes about a minute however many run in one script.
- Who else: issue 694 shows the same growth; one data point for the orphan
- Options: make the ask atomic or repairable and find the slow step; do nothing and delete the orphan by hand; a general repair for any decision item without its ask record
- Recommended: make the ask repairable and find the slow step (the literal request) because it meets the need with the least that was asked

Checked: rights ask hang, slow, asked and sent, no ledger event, orphan decision; HITLD-288 is `rights reverse`, not the ask.
