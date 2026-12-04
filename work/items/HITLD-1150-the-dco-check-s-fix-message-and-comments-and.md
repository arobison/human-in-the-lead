---
id: HITLD-1150
title: The DCO check's fix message and comments, and the ci.yml comment, still say the approver signs the squash
kind: work
state: in-progress
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1111]
constraint_of: [HITLD-67 c1]
claimed_by: D-01M91NXPW386FY7M
---

## Done when

- `core/lib/dco/check.mjs` (comment at lines 9-10, the user-facing `fix:` message near line 95, and the exempt-merge reason near line 157) and the comment at `.github/workflows/ci.yml` near line 200 say the sign-off on a squash is the owner's standing certification of origin, with approval recorded apart in its own trailers, in line with CONTRIBUTING, design Q20 and 14.2 as HITLD-1111 words them.
- No behaviour of the check changes: the same commits pass and fail. A test shows the new `fix:` text for a commit with no sign-off.
- `npm run check` and `hitld work check` pass.

## Why

The independent review of PR 729 (HITLD-1111) found that the text a contributor sees when the DCO check fails still says "the approver adds their Signed-off-by to the squash commit message", which contradicts the wording HITLD-1111 puts in CONTRIBUTING and the design. The executor's grep missed these files.

## Notes

Owner-held: the DCO check and the CI workflow. Wording only; HITLD-1111 owns the docs. Two nits from the same review, for the executor to take with this item if the owner agrees: CONTRIBUTING and design 14.2 step 6 say approval is always read from trailers, but an owner-merged squash carries only `Signed-off-by` (core/lib/merge/pull-request.mjs lines 530-535); and the HITLD-1095 answer text says `Delegated-by` names that decision, where HITLD-872 names HITLD-855 or HITLD-159.

Checked: searched work/items for "the approver adds", "approver's sign-off" and dco fix text; HITLD-76 and HITLD-179 mention the sign-off but neither changes the check's message. No item covers this.
