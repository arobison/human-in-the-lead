---
id: HITLD-1107
title: Release names pre-release stages alpha, beta, rc by default
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. alpha, beta, rc by default: Those three stages are accepted unless a project's profile lists others."
answered_at: 2026-11-29T05:06:12.256Z
answered_via: question-tool
answered_by: owner
---

## Question

Which pre-release stage names does the release package accept by default?

HITLD-901 row 2: the version grammar and release profile. HITLD-901 design read, 2026-11-29.

Reversibility: two-way.

## Options and recommendation

- A. alpha, beta, rc by default: Those three stages are accepted unless a project's profile lists others.
- B. rc only: Only rc is accepted.
- C. Any identifier: Any semver pre-release identifier is accepted.

Recommended: alpha, beta, rc by default. Matches common practice and keeps the check strict enough to catch typos.

## Answer

Recorded in the front matter once answered.
