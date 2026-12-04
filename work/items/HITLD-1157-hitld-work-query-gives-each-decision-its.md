---
id: HITLD-1157
title: `hitld work query` gives each decision its default and deadline as a structured field
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-191 c?]
source_issue: 418
---

## Done when

- A decision record keeps its default and deadline as front-matter fields (an option label and a time), and `hitld work query --json` returns `default_if_unanswered` as `{option, label, deadline}` or null for a decision that has none.
- A decision drafted by `hitld` writes the fields, and the old prose line (`If unanswered by <time>: <option>`) is read when the fields are absent, so existing decisions are not left out.
- A test covers a decision with the fields, one with the prose line only, and one with neither.
- The schemas and the data model text name the field. `npm run check` and `hitld work check` pass.

## Why

Issue #418: a board that leads with what needs the owner cannot sort decisions by the time their default comes due, because the read API does not carry it and the only source is a prose line.

## Notes

Owner-held: item schema, the public read surface. Same pattern as HITLD-126 and the token-estimate fields. The owner's rule (no deadline is set by hand) stays: the deadline here is the one a drafted decision already carries, not a new one.

Checked: searched work/items for deadline, default and work query; HITLD-45 mentions a milestone's external deadline, HITLD-509 and 532 are other deadlines; no item puts a decision's default in `work query`.

Moved on 2026-11-30 from HITLD-67 to HITLD-191 c? by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
