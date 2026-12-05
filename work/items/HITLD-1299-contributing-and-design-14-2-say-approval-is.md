---
id: HITLD-1299
title: CONTRIBUTING and design 14.2 say approval is always read from trailers, but an owner-merged squash carries only Signed-off-by, and the HITLD-1095 answer text names the wrong Delegated-by decision
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- CONTRIBUTING.md and design 14.2 step 6 say how approval is read for an owner-merged squash, which carries only the owner's `Signed-off-by` (core/lib/merge/pull-request.mjs, about lines 530 to 535), and for a delegated squash, which carries `Approved-by`, `Delegated-by` and `Reviewed-by`; the word "always" is gone or true.
- The text of decision HITLD-1095's answer, where it says which decision `Delegated-by` names, is corrected by a note or appended record (the answer itself is not rewritten): HITLD-872 names HITLD-855 or HITLD-159, as CONTRIBUTING.md already says.
- No code changes. `hitld work check` passes.

## Why

The independent review of PR 729 (HITLD-1111) found both; the HITLD-1150 executor left them out of its change (scope: the DCO check's message and the ci.yml comment) and asked whether to take them. The chief of staff files them as one documentation item, as the executor and the orchestrator recommended.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Related: HITLD-1150, HITLD-1111, HITLD-1095.

Checked: Delegated-by, Signed-off-by, always read from trailers. Found HITLD-1111 (the wording change this follows), HITLD-1150 (the DCO check text); neither covers these two nits. No duplicate.
