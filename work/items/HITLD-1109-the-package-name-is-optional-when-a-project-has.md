---
id: HITLD-1109
title: The package name is optional when a project has one package
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "A. Optional with one package: The package argument may be left out when the project declares exactly one package; with several it is required."
answered_at: 2026-11-29T05:06:20.984Z
answered_via: question-tool
answered_by: owner
---

## Question

Must every release command name a package?

HITLD-901 row 6.

Reversibility: two-way.

## Options and recommendation

- A. Optional with one package: The package argument may be left out when the project declares exactly one package; with several it is required.
- B. Always required: Every release command names the package.
- C. Never required: The default package is always used.

Recommended: Optional with one package. Single-package projects stay simple and a second package forces explicitness.

## Answer

Recorded in the front matter once answered.
