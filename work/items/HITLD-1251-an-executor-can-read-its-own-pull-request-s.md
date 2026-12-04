---
id: HITLD-1251
title: An executor can read its own pull request's check results, because the guard blocks `gh api` and the executor reported CI as not checked
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- A `hitld` command shows an executor the check results of its own branch's pull request (the names and outcomes of the check runs, read-only), and the guard allows it and nothing else on the forge, with a test that a write is still refused.
- The execute skill tells the executor to use it before it reports, and a report that says CI was not checked names why.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The executor guard refuses `gh api`, so an executor cannot read CI and reports it as not checked, and the chief of staff reads it for every pull request. The check would be cheaper and earlier at the source. It serves the owner, who gets a report that says whether CI passed.

## Notes

Seen on 2026-11 and 2026-12 executor reports (HITLD-1126's executor said CI was not checked). Checked on 2026-12-04: that executor did not open its pull request; pull request 772 says it was opened by the HITLd merge queue (as the owner's account), so it is not evidence for HITLD-1203. Guard-held (executor guard) and skill-held. Related: HITLD-133 (a gh api mention), HITLD-1203 (permission denials of an orchestrator). Next release by default (the rc.2 freeze, HITLD-874).

Checked: gh api, check-runs, CI result and reads CI. Found HITLD-133 (a gh api mention) and HITLD-1203 (permission denials in an orchestrator session); none lets an executor read CI. No duplicate.
