---
id: HITLD-1282
title: Design 14.2 says what a batch does when main moves during its test, and how candidate branches are named and checked (HITLD-818)
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- Design 14.2 says that a batch behind main is retested or refused (it must not land a tree nobody tested), that the commits inside a batch are tested, and that candidate branches named `hitld-queue/*` pass `checkCommits` and `findTerms` on the batch's text, and the queue matches it with a test.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

A batch that is behind main lands a tree nobody tested, and a candidate branch is not checked for private terms or commit-message rules. It serves the owner, whose main must contain only tested and checked content.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), out of the independent review recorded in the scratchpad file named in each Notes. Findings B5 and B6 against HITLD-818, which is planned. Owner-held (design and merge path). Next release by default (the rc.2 freeze, HITLD-874).

Checked: candidate branches, hitld-queue and main moves. Found HITLD-818 (planned: how batches are tested); none names the behind-main case or the check of candidate branch text. No duplicate.
