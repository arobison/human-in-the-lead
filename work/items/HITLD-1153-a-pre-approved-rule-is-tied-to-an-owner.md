---
id: HITLD-1153
title: A pre-approved rule is tied to an owner decision that covers that command, and the settings check compares more than permissions.allow
kind: work
state: planned
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1115]
constraint_of: [HITLD-404 c4]
---

## Done when

- The design says what makes an owner decision cover a pre-approved command (for example, each `rights.preauthorized` entry names the decision that authorised that command set, and the check refuses an entry whose decision does not name it), and the check enforces it. Decision HITLD-1105 says authority comes from a recorded owner decision "of that kind"; today the check accepts any owner-answered, non-default, non-reversed decision for any listed command.
- The settings check compares the whole rendered file, not only `permissions.allow`: `deny`, `defaultMode` and other keys drift is refused, and `.claude/settings.local.json` is covered or named as out of scope with a reason.
- `npm run check` and `hitld work check` pass.

## Why

The independent review of PR 731 (HITLD-1115) found both gaps. The schema already blocks flags, wildcards, env prefixes and `&&`, and every change to the list is a policy PR the owner merges, so nothing widens the list unseen; but the record check proves only that some owner decision exists. HITLD-1105 accepted a weak record check until HITLD-36 ships signed answers; this item makes the weak check at least name the right decision.

## Notes

Owner-held: policy and settings. HITLD-857 stops executors editing these files; this item is the check that catches a change that gets past it. Decision records carry no field that says which command they cover, so the design comes first.

Checked: searched work/items for "of that kind", preauthorized and settings drift; HITLD-1115 builds the list, HITLD-1105 states the rule, HITLD-857 and HITLD-36 are related hardening; none ties an entry to the decision that covers it.
