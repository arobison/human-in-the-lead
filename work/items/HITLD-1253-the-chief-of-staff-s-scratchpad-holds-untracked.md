---
id: HITLD-1253
title: The chief of staff's scratchpad holds untracked information from this run (a follow-up list, design drafts, probe scripts, digest notes), and each piece is filed in the tracker or kept in the repository
kind: work
state: done
created: 2026-12-04
project: HITLD-15
---

## Done when

- Done: see Result. Each of these is either filed as a tracker item or decision, committed in the repository where it belongs, or recorded as discarded with the reason: the old follow-up list (followups-to-file.md, about 25 follow-ups from pull requests 389 to 412 and the 404 re-review), the Copilot design drafts and the owner's answers (copilot-design/), the Copilot and VS Code probe scripts and their README (copilot-probe/, used for HITLD-1227), the private-store approval forgery memo and its proof-of-concept scripts (private-advisory/), the digest notes (digest.txt, notes1.txt, which hold the list of delegated approvals and mistakes owed to the owner), the triage notes for the GitHub issues (triage_brief.txt, triage.json) and the cut-line list for the open rc.2 constraints (rc2-open.txt).
- Nothing from the scratchpad is needed to read the tracker: a reader with only the repository can find each result, each script that produced it and the reason for each discard.

## Why

The scratchpad dies with the session, and the owner has said that must not lose information. Some of these have been filed already (the Copilot batch HITLD-1207 to 1241 came from copilot-design), and some may be stale, which is why each one is checked against the tracker first.

## Notes

Written by the chief of staff on 2026-12-04 right after the owner's rule (see the item on keeping nothing in scratchpads). The chief of staff sweeps its own scratchpad and does the filing itself, one piece at a time, with a `Checked:` line each. Spike scripts are best kept in the repository (for example under a probes folder) so a later probe can reuse them; the private-store forgery memo describes a confirmed weakness in design 0003 row 201, so check first that it was filed and handled before anything is committed. Next release by default (the rc.2 freeze, HITLD-874).

Checked: scratchpad, probe scripts, followups, forgery memo and digest. Found HITLD-1227 (the spike; its result is in the item but the scripts are not), HITLD-107 (store remote evals and docs) and HITLD-1237; none holds these notes.. No duplicate.

## Result

Done on 2026-12-04. Four independent read-only readers went through the whole scratchpad (about 700 files and 180 directories); the chief of staff checked their claims against the tracker and the code before filing.

**Filed as tracker items** (each with a `Checked:` line):
- Copilot gaps: HITLD-1266 (budget cap and report check on Copilot), 1267 (guard refuses edits to Copilot's hook, agent and plugin files), 1268 (copilot-cli capability set and eval profile), 1269 (a custom agent per role), 1270 (design parts 15.1, 15.3, 15.6 and the support table). Small facts added to the Notes of HITLD-1206, 1222 and 1230.
- Velocity report: HITLD-1271 (standing batch for quiet hours), 1272 (scheduled wake), 1273 (review depth by risk), 1274 (`refill-skipped` event), 1275 (review and ready events), 1276 (the velocity feedback loop design).
- Research and audit: HITLD-1277 (re-check design items against the landscape corrections), 1278 (the 13 done items with partial or no evidence).
- Review findings and issues: HITLD-1280 (does a batch land through its own pull request), 1281 (failed batch reruns once), 1282 (design 14.2 batch behind main), 1283 (trust engine shadow mode), 1284 (cancelled and stale checks), 1285 (settled design items leave proposed; HITLD-254's loop), 1286 (GitHub issues 688 and 692), 1287 (issue 694), 1288 (the doubled refusal text).
- The review follow-ups of HITLD-1045 and 1149 were HITLD-1242 to 1251.

**Kept in the repository** (on the branch `claude/kind-sagan-m4hvjr`, commit bc8fb3d, until HITLD-1279 lands them): `probes/copilot/` (the probe scripts and README), `docs/reference/` (the Copilot support refresh, the velocity report, the landscape second-round corrections, the done-items audit), `docs/notes/public-docs-plan.md`.

**Already in the tracker, discarded:** the old follow-up list (every bullet checked: HITLD-667, 698, 704 to 717, 670, 654, 656, 669 and others; two were fixed on main and three judged harmless), the Copilot design drafts and the owner's answers (decisions HITLD-1207 to 1220, milestone 1221, items 1222 to 1241), the probe result folders (analysed in HITLD-1227), the item and decision drafts, the design notes of HITLD-805, 1075, 1076, the docs update reports, the roadmap and placement notes, the batch scripts, the orchestrator briefs and hand-over notes, the executor briefs and relays, per-pull-request checkouts, diffs and commit messages (all merged), mutation, fuzz, race and escape harnesses (their findings are filed; the knowledge-base timing check was clean and is recorded on HITLD-55), screenshots, dashboards, logs, downloaded papers and docs, and derived dumps.

**Held for the owner, not committed, not deleted by the chief of staff:** the private-store forgery memo and proof-of-concept scripts (sent to the owner; details stay in the private advisory, HITLD-333), the owner's conversation digest (`digest.txt`, `interaction-digest.jsonl`), a copy of the private store, the first-run archive, one 14-byte file named like a credential that was not opened, and one test repository with a `secrets` folder.

**Left undone:** GitHub issues 116, 129, 141 and 151 and 159 were routed in the 2026-11-16 triage (closed as duplicate or no action) and are still open with one comment each; whether to close them is the chief of staff's call under the owner's issue process and is on the digest. HITLD-955 (the sandbox) is under HITLD-69, not in rc.3's `needs`, which contradicts decision HITLD-1219; that is the owner's to place.
