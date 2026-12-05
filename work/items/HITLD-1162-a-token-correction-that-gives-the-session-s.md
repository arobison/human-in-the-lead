---
id: HITLD-1162
title: A token correction that gives the session's parts records where the parts came from, and the estimator weighs it as measured
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-404 c?]
---

## Done when

- `schemas/ledger-entry.schema.json` allows a `tokens_source` value for a correction made from a session record's parts (for example `session-record-parts`), and `hitld ledger correct-tokens` writes it when the parts are given and the record they came from is named.
- The estimator weighs that value as measured, not typed. The schema text for `typed` says which corrections stay typed (a total with no parts).
- The plugin's shipped schema matches. A test covers the write and the estimator weight. `npm run check` and `hitld work check` pass.

## Why

HITLD-1125 made `ledger correct-tokens` take the session's parts (input, output, cache write) and compute the total. Its executor kept `tokens_source` at `typed` because the schema allows only session-record, result-file, notification and typed, and none fits: session-record means the system read the record itself. A part-based correction is a measured figure that a person carried over, so labeling it typed undersells it and the estimator discounts it.

## Notes

Owner-held: public schema change. Raised by the HITLD-1125 executor and the independent review of PR 741 (nit: the label undersells the figure). Do not widen the enum without the owner; the version rule for closed schemas applies.

Checked: searched work/items for tokens_source; HITLD-438 added the field and HITLD-846 records usage per executor; neither has a value for a part-based correction.

Moved on 2026-11-30 from HITLD-67 to HITLD-404 c? by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
