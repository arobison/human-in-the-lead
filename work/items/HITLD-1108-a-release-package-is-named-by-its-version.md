---
id: HITLD-1108
title: A release package is named by its version
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. By version: The record is work/releases/<package>/<version>.md."
answered_at: 2026-11-29T05:06:16.740Z
answered_via: question-tool
answered_by: owner
---

## Question

Is a release record named by version?

HITLD-901 row 3: how release records and packages are named. `hitld release migrate` moves work/releases/v0.1.0-rc.1.md to work/releases/main/0.1.0-rc.1.md.

Reversibility: two-way.

## Options and recommendation

- A. By version: The record is work/releases/<package>/<version>.md.
- B. By date: The record is named by release date.
- C. By sequence number: The record is named by a running number.

Recommended: By version. The upgrade reader already expects main/<version>.md (core/lib/install/upgrade.mjs).

## Answer

Recorded in the front matter once answered.
