---
id: HITLD-1252
title: "An agent keeps nothing that could be a tracker item in a scratchpad, a memory file or a summary: it files the item itself, as a proposal if need be, and every HITLD project is held to it"
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
source_issue: 823
---

## Done when

- A rule is written where every agent role reads its rules (the skills for the chief of staff, orchestrator, executor and reviewer, and the guide): anything an agent learns or intends that could be a work item, a decision, a spike result or a follow-up is filed in the tracker when it arises, as `proposed` if the owner has not decided, and is never kept only in a scratchpad, a memory or notes file, a session summary or chat.
- `hitld install` and `hitld:setup` carry the rule into every project that uses HITLD, so a new project's agents follow it from the first session, and the guide says what the rule covers and what it does not (throwaway scratch such as diffs, logs and downloaded files).
- A check catches the common breach: a session-end or pre-compaction step (or the digest) lists notes files the agent wrote outside the repository that name work items, decisions or follow-ups, and the chief of staff's end-of-turn check shows any that have no tracker item, with a test that a notes file with an unfiled follow-up is reported.
- The owner's record of standing rules (HITLD-570) holds the rule, so it is reloaded after every compaction.

## Why

The owner lost nothing yet, but this run has repeatedly kept follow-up lists, design drafts and digest notes in a session scratchpad, which a compaction or the end of the session removes. Information that is not in the tracker is not in the project. It serves the owner, who never wants to lose information to a squirrelled-away file.

## Notes

The owner's rule of 2026-12-04, given in chat in the chief of staff's session: the chief of staff must not keep things in scratchpads or memory; anything that could be a tracker issue is filed on its own, proposals are fine; the rule applies across all HITLD instances, and the system and the projects that use it must enforce it. Related: HITLD-570 (the standing-rules record), HITLD-597 (state claims checked before they are made), HITLD-595 (friction signals). The rule text itself is owner-held (a rule change): the owner signs the wording. Next release by default (the rc.2 freeze, HITLD-874).

Checked: scratchpad, squirrel, memory, compact and summary. Found HITLD-570 (a person-level record of the owner's rules, reloaded after compaction), HITLD-597 and HITLD-595; none states or enforces that work-item information is filed rather than kept in session files.. No duplicate.

## Triage note, GitHub issue 823

GitHub issue 823 adds: work items pointed to review notes that existed on only one machine, and became unreadable when those went. Add to the Done when: `hitld work check` warns about a repository path an item cites that does not exist, and the item guide says an item carries everything it needs.

Checked: searched work/items for the issue's terms (chief-of-staff triage, 2026-12-05); this item is the closest and does not yet cover it.
