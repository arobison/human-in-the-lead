---
id: HITLD-1120
title: Lockstep groups and release trains are made on the release pull-request path, with each record checked
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-191 c?]
---

## Done when

- `release make --branch` accepts several records of one release, the record-to-tag check accepts one record per member of a lockstep group or per release a train needs, and the release workflow tags each and drafts one release per record.
- The merge approval is still one owner approval for the group or train. Tests cover a group and a train.
- `npm run check` and `hitld work check` pass.

## Why

HITLD-901 row 8: groups and trains can only be made at a terminal by a person who can push tags, which conflicts with the autonomy direction in HITLD-948 and HITLD-949. The owner chose an interim doc plus this ordered build item (decision HITLD-1110).

## Notes

Size L, release path, owner-held. Order: before any project ships two packages, and before the terminal-only path is the only route. Nothing in this repository uses a group or train today. File stays proposed until a consumer needs it.

Checked: searched work/items for groups, trains and several records; HITLD-762 and 898 built the terminal-path groups and trains (done) and say nothing about the pull-request path.

Moved on 2026-11-30 from HITLD-67 to HITLD-191 c? by the owner's decision HITLD-1164 (the rc.2 freeze, HITLD-874: new friction goes to the next release).
