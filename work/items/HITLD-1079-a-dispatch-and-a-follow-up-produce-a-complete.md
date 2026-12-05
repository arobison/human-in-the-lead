---
id: HITLD-1079
title: "dispatch start and dispatch follow-up print a complete session spec, so a brief is never rewritten by hand and the reporting address is always the orchestrator's session id"
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
---

## Done when
- Both commands print the whole executor brief and the reporting address (the orchestrator's session id, never a lease id or the executor's own id) as one block that the chief of staff passes unchanged; a test fails if the follow-up text can carry free text into the reporting line.
- The brief names the start point (the branch head to build on) by sha, taken from the remote when the command runs, so a brief cannot name a commit that was never pushed.
- A test covers a follow-up whose message mentions another session id: the reporting address does not change.

## Why

This run's relay errors all came from hand-written text on the way from the orchestrator to the executor: paraphrased briefs, the 1047 reports sent to the executor's own session id, a lease id used as an address, a follow-up whose last sentence was garbled and whose start point was a commit that was never pushed (HITLD-871 round 4, 2026-11-29).

## Notes

A hand-over without prose and replacement on measured context pressure are already designed in HITLD-492; this item is only the spec of one dispatch. Related: HITLD-804, 805, 254 (permission rules and signed owner decisions for the orchestrator's commands).

## Amended 2026-11-29 (HITLD-1076 design, decision HITLD-1123)

rc.3: the cloud follow-up spec starts with `hitld work resume <ID> --dispatch <new> --budget <N>`, which writes a `resume:` claim commit that reconcile reads, so round 2 counts against its own cap. Note from orch-19: it could not read an executor session's token usage; the session record is the source.

Checked: searched work/items for the same change before amending; no duplicate.
