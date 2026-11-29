---
id: HITLD-1131
title: Design how intake groups signals from different sources by the underlying need they share, so one general solution is shaped once
kind: work
state: proposed
created: 2026-11-29
project: HITLD-28
constraint_of: [HITLD-405 c?]
---

## Done when

- Design 2.2 (triage) and 3.3 (the signal record) say how signals that share an underlying need are found when their words differ. Today triage step 1 matches "by normalized summary and, for bugs, by stack trace, error text, and component", which only catches the same request said twice. The note says what is added (a `need` field on the signal, written by the quarantined triager inside its fixed schema, with the same validation as `kind` and `area`), how a need is matched to open signals, items and projects, and what happens on a match: the signal is attached to the same project being shaped, which raises its reach.
- It says what evidence a cluster needs before shaping offers a general option next to the literal one (at least two signals from different sources or requesters), where the owner sees it (the shaping queue's order by reach, and the project's Options), and how a wrong grouping is undone (a signal is detached with the reason recorded and the triage-accuracy sensor in 2.2 counts it).
- It keeps the existing rights: the cluster feeds shaping and never decides a bet; triage escalates to the owner only for the reasons 2.2 already lists; the cluster's source text stays untrusted data and never reaches an executor.
- It lists the build items it implies, each filed with the owner's choices recorded. `hitld work check` passes.

## Why

The owner wants one general solution shaped once rather than the same feature built three ways for three projects (2026-11-29). The design has the shape (clusters of signals feed shaping, 2.3) but its matching is by wording, so two projects asking for the same need in different words are not clustered.

## Notes

Design item; `proposed`, the owner decides when it starts. Part of intake and triage (HITLD-29, which it extends and which is still `proposed`); relates to HITLD-1130 (the by-hand Need record whose lines this item's field replaces) and HITLD-1015. Matching by meaning is a judgment, so it is measured by the 2.2 duplicate-detection precision and recall sensors, as the design already measures matching.

Checked: searched work/items for cluster, group by need and duplicate signal; design 2.2, 2.3, 3.3. Only HITLD-29's "a duplicate is linked to the existing item" touches it, and that is the same request twice, not the same need in different words.
