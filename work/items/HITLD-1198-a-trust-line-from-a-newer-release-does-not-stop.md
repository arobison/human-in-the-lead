---
id: HITLD-1198
title: "A trust line from a newer release does not stop every trust read: the reader's behavior is decided before trust v3 ships"
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
---

## Done when



- The owner decides what `readTrustEvents` does with a line from a newer release: stop (as now), skip with a reported problem as the ledger does, or something else, and the design text says why.
- The chosen behavior is built and tested before any trust v3 line can be written.

## Notes

From the independent review of PR 759 (HITLD-1112): the new `readTrustEvents` throws for the whole log on one newer line, and it is called from the merge and orchestrator paths, the rights flow, the digest and cadence. It fails closed and matches design 16.5, and a corrupt line already throws, so nothing is wrong today. It is a decision to take before trust v3. Owner decision. Next release by default (HITLD-874).

Checked: searched the tracker for "trust v3" and "trust line" on 2026-11-30. No existing item.
