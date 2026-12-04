---
id: HITLD-1279
title: "The scratchpad material the chief of staff kept is landed in the repository: the Copilot probe scripts, the support refresh, the velocity report, the landscape corrections, the public docs plan and the audit rows"
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- `probes/copilot/` holds the Copilot probe scripts and their README (the latest of each: the CLI probes, the messaging probe, the ACP client and the VS Code v5 to v8 probes; not the probe results, which hold the owner's paths and session data); HITLD-1227 cites the folder.
- `docs/reference/` holds the Copilot support refresh of 2026-12-01 (evidence for HITLD-643 and the design corrections), the velocity report of 2026-11, the second-round landscape corrections, and the audit rows; `docs/notes/public-docs-plan.md` holds the plan HITLD-1193 cites, and `docs/notes/dyno-chief-of-staff-brief-2026-11-20.md` holds the brief sent to dyno's chief of staff (HITLD-609).
- Each file is read once for private data before it is public, and none of the private store, the forgery material, the first-run archive or the Copilot CLI binaries is committed.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

These files exist only in a session's scratchpad, and the owner's rule is that nothing that could be a tracker item lives only there. Until this lands they are kept on the branch `claude/kind-sagan-m4hvjr` of this repository, which the environment designates for the chief of staff's own commits.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. Owner-held (public text). The files are on the branch named above (commit bc8fb3d, a fast-forward push; main's tree plus the files) (directories probes/copilot, docs/reference, docs/notes); landing them is a pull request from that branch, which the chief of staff does not open unasked. Next release by default (the rc.2 freeze, HITLD-874).

Checked: scratchpad, probes folder, docs/reference and public-docs-plan. Found HITLD-1253 (the sweep), HITLD-1227 (the spike) and HITLD-1193 (cites the plan); none lands the files. No duplicate.
