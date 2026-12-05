---
id: HITLD-1333
title: With merge.flake_reruns set to 0 a test can still be quarantined, on other recorded evidence
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
source_issue: 749
---

## Done when

- `hitld quarantine add` accepts a fail and a pass on one commit from any run HITLd records, or an entry the owner answers through a decision.
- `hitld check policy` warns that 0 reruns disables evidence gathered by the queue.
- A test covers both.
- `npm run check` and `hitld work check` pass.

## Why

GitHub issue 749: with `merge.flake_reruns` at 0 the queue never reruns a failing suite, so it never records the fail-then-pass on one commit that `quarantine add` demands, and a load-sensitive test could not be quarantined; the project turned reruns back on. On main `quarantine add` accepts only the queue's own evidence (core/lib/cli/commands/quarantine.mjs) and the integration design does not say that 0 disables quarantine.

## Notes

Next release by default (the rc.2 freeze, HITLD-874). Owner-held if the evidence rule changes the quarantine guard. Related: HITLD-21 (built quarantine), HITLD-1090, HITLD-290.

Need:
- Asked: bug: Quarantine is unreachable when the merge queue is set to never rerun failing suites (GitHub issue 749)
- Need: A known load-sensitive test can be quarantined whatever the rerun setting.
- Who else: one data point
- Options: accept other recorded evidence or an owner entry; do nothing and document that 0 disables quarantine; a general evidence source
- Recommended: accept other recorded evidence or an owner entry (the literal request) because it meets the need with the least that was asked

Checked: quarantine add, no-evidence, flake_reruns, load-sensitive; HITLD-21 built quarantine, 1090 and 290 are adjacent.
