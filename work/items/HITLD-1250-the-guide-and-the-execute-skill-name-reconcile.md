---
id: HITLD-1250
title: The guide and the execute skill name reconcile's walk depth of 50 commits, and the message for a report beyond it names the depth
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- The guide and the execute skill say that reconcile reads at most the last 50 commits of a dispatch's branch (`DEPTH` in core/lib/dispatch/reconcile.mjs) when it looks for a round's report, and what an executor should do on a branch with more than 50 commits since its claim.
- When a report would lie deeper than the walk, reconcile's message names the depth, and a test shows it.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

A long round whose report sits more than 50 commits back would be read as having no report, with no hint why. It serves the owner, who is told a dispatch did not report.

## Notes

From the independent review of the pull request for [HITLD-1149](https://github.com/arobison/human-in-the-lead/blob/main/work/items/HITLD-1149-dispatch-reconcile-reads-a-round-s-report-when.md): `git log --first-parent -n50` in reconcile.mjs. A non-blocking finding. Needs the skill and the guide, so it is owner-held (skill text). Next release by default (the rc.2 freeze, HITLD-874).

Checked: reconcile depth and 50 commits. Found HITLD-1149 and HITLD-746; none documents the walk depth No duplicate.
