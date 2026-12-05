---
id: HITLD-1253
title: The chief of staff's scratchpad holds untracked information from this run (a follow-up list, design drafts, probe scripts, digest notes), and each piece is filed in the tracker or kept in the repository
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- Each of these is either filed as a tracker item or decision, committed in the repository where it belongs, or recorded as discarded with the reason: the old follow-up list (followups-to-file.md, about 25 follow-ups from pull requests 389 to 412 and the 404 re-review), the Copilot design drafts and the owner's answers (copilot-design/), the Copilot and VS Code probe scripts and their README (copilot-probe/, used for HITLD-1227), the private-store approval forgery memo and its proof-of-concept scripts (private-advisory/), the digest notes (digest.txt, notes1.txt, which hold the list of delegated approvals and mistakes owed to the owner), the triage notes for the GitHub issues (triage_brief.txt, triage.json) and the cut-line list for the open rc.2 constraints (rc2-open.txt).
- Nothing from the scratchpad is needed to read the tracker: a reader with only the repository can find each result, each script that produced it and the reason for each discard.

## Why

The scratchpad dies with the session, and the owner has said that must not lose information. Some of these have been filed already (the Copilot batch HITLD-1207 to 1241 came from copilot-design), and some may be stale, which is why each one is checked against the tracker first.

## Notes

Written by the chief of staff on 2026-12-04 right after the owner's rule (see the item on keeping nothing in scratchpads). The chief of staff sweeps its own scratchpad and does the filing itself, one piece at a time, with a `Checked:` line each. Spike scripts are best kept in the repository (for example under a probes folder) so a later probe can reuse them; the private-store forgery memo describes a confirmed weakness in design 0003 row 201, so check first that it was filed and handled before anything is committed. Next release by default (the rc.2 freeze, HITLD-874).

Checked: scratchpad, probe scripts, followups, forgery memo and digest. Found HITLD-1227 (the spike; its result is in the item but the scripts are not), HITLD-107 (store remote evals and docs) and HITLD-1237; none holds these notes.. No duplicate.
