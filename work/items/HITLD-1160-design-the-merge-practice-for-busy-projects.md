---
id: HITLD-1160
title: "Design the merge practice for busy projects that the orchestrator built outside HITLD: replayed trains, item-keyed approvals, merge on green, a docs-only lane"
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-404 c2]
source_issue: 735
---

## Done when

- A design note (the merge section of the design, or a new section) says which of the seven parts the issue lists belong in HITLD and which stay a project's own practice: (1) each branch replayed onto main's tip with a patch check that tolerates tracker-only commits, (2) stacked trains that re-form around a member that fails or does not apply, (3) approvals keyed by item, (4) merge-on-green criteria set in policy, (5) a docs-only lane, (6) persistent worktrees with offline installs, (7) a freeze on main that is a real lock.
- Each part links the item that already covers it (HITLD-1011, 814, 1068, 1069, 980 and the approval items) or names a new one. The owner decides each row where the design and the owner's rules differ.
- Part (4), merge on green, is checked against decision HITLD-1154 (merges in core stay owner-approved) before anything is drafted.
- `hitld work check` passes.

## Why

Issue #735: the built-in queue did not fit a project with many branches merging a day, so its orchestrator wrote its own practice in shell scripts around HITLD. A second project asked how to copy it. Its narrower gaps are already separate items.

## Notes

Owner-held: the merge path. Issue #740 (merge trains were slow: flaky tests, late fast checks, small stacks) is a duplicate of this one and is closed with a pointer; its additions are evidence here: flaky tests, fast checks running late and small stacks all raised the cost of a train.

Checked: searched work/items for merge train, replay, batch and train; HITLD-1011, 1051, 1068, 1069 and 814 cover parts, and HITLD-1154 decided core merges stay owner-approved. No item designs the practice as a whole.

Moved on 2026-11-30 from HITLD-67 to HITLD-404 c2 by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).

## Triage note, GitHub issue 770 (a duplicate of #735)

Better consumer defaults for merge approvals: merge on green except for changed test baselines or reference outputs, a changed public API and areas the owner keeps; precedent settles more calls; non-blocking owner questions go into one daily digest. Main already merges a branch without asking when it changes nothing in `merge.owner_paths` or `merge.owner_areas`; only the defaults differ.
