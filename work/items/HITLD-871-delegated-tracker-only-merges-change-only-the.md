---
id: HITLD-871
title: Delegated tracker-only merges serve only item-less publish branches and share the queue's checks, approval and ledger writes
kind: work
state: done
created: 2026-11-22
project: HITLD-15
constraint_of: [HITLD-67 c1]
claimed_by: D-01M88NC0G604RHSV
release_note: "`hitld merge --tracker-only <pull request>`, the chief of staff's, merges an item-less `work publish` pull request after the queue's guards and refuses a branch with a live dispatch; under the owner's delegation it merges recorded answers and recorded choices, and anything else waits for the owner's yes, recorded with `hitld merge approve` for that head."
---

## Why

The review found that a pull request whose files are all under `work/` merges by delegation with the owner's sign-off, and that the answer check (`core/lib/merge/answers.mjs`) compares only four fields of an answered decision, so such a branch can rewrite a decision's title, question or options, another item's Done-when, or add items whose bodies become later executors' briefs. The chief of staff's hand-merge of tracker-only pull requests is prose only and skips the queue's answer, symbolic-link, quarantine and private-term checks.

## Done when

- `hitld merge --tracker-only <pull request>` serves only item-less `work publish` branches and refuses any branch that has a live dispatch (the queue owns those). It runs the queue's answer check, the symbolic-link rule, the quarantine and duplicate-ID guards and the private-term check, and verifies the head branch's origin.
- The queue's rule for a claimed item is an allow-list: the claimed item may change only the keys the claim and close flow writes, every other key and the body equal (a test over the whole key space, including an unknown key).
- An added decision is verified by regenerating its whole file with the rights flow's own writer from the ask record and the answered event, and comparing the normalized file (a test that an extra field of any kind is refused).
- Owner-only state changes with no decision behind them (promoting `proposed` to `planned`) are refused.
- The delegated merge and the queue share one approval check and the same `merged` and trust ledger writes, so a dispatch never stays "awaiting merge" after such a merge (a test).
- A queue pass does not drop a `work publish` branch's approval (a test).
- A merge-path or skill change reaches main only with the owner's own yes. `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The review found that a pull request whose files are all under `work/` merges by delegation with the owner's sign-off, and that the answer check (`core/lib/merge/answers.mjs`) compares only four fields of an answered decision, so such a branch can rewrite a decision's title, question or options, another item's Done-when, or add items whose bodies become later executors' briefs. The chief of staff's hand-merge of tracker-only pull requests is prose only and skips the queue's answer, symbolic-link, quarantine and private-term checks.

After three rounds an architecture review found the findings came from three structural problems (field deny-lists, a second merge path copying the queue's pieces, unlocked state writes) and the owner chose to cut the scope to the case the queue cannot serve.

## Notes

Findings T5 and T6 and the operating-model review's O6.

Scope cut by the owner after the architecture review of PR 661 at c9b4eec. The locked queue-state helper is HITLD-1077 and lands first. Executor and curator branches stay with the queue.
