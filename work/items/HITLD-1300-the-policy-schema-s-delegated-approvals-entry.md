---
id: HITLD-1300
title: The policy schema's delegated_approvals entry can name a second decision and a grantee, so an extension like HITLD-1293 is on the entry and not only in the item notes
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The policy schema (schemas/policy/merge.schema.json) lets a `delegated_approvals` entry name an extending decision (for example HITLD-1293 moving the end date) and the grantee role, with the check (`hitld check policy`) validating both, and `merge approve --delegated-by` and the digest naming them.
- HITLD-1141's entry carries HITLD-1293 in that field, not only in the item's notes and the commit message.
- A test covers an entry with an extending decision and one with none. `npm run check` and `hitld work check` pass.

## Why

The HITLD-1141 executor found that the schema has no field for a second decision or a grantee, so the owner's extension of the end date to 2026-12-13 (HITLD-1293) is recorded only in the item notes and the commit message. A reader of the policy file alone cannot tell why the date is not 2026-12-06. It is a policy-schema change, so the owner's own yes is needed at merge.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Related: HITLD-1141, HITLD-1294 (an entry ends by a release or a count, not a date; the same schema), HITLD-872.

Checked: delegated_approvals, extending decision, grantee. Found HITLD-1141 (the entry), HITLD-1294 (how an entry ends), HITLD-872 (the mechanism); none adds a field for the extending decision. No duplicate.
