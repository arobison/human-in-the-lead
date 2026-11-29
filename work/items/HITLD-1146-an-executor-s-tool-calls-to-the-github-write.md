---
id: HITLD-1146
title: An executor's tool calls to the GitHub write tools other than its own pull request are denied by the session settings
kind: work
state: planned
created: 2026-11-29
project: HITLD-15
needs: [HITLD-857]
constraint_of: [HITLD-69 c2]
---

## Done when

- The session settings of an executor-role session deny the GitHub write tools other than opening and updating its own pull request: `merge_pull_request`, `enable_pr_auto_merge`, `pull_request_review_write`, `create_or_update_file`, `push_files`, `delete_file`, `create_branch` and `update_pull_request_branch`. The rules are rendered by `hitld` from the executor role's definition, not typed by hand.
- A test shows each tool is refused for an executor-role session and that opening a pull request and updating its own branch still work.
- A cloud probe (as in HITLD-1114) records whether the deny rules still applied in a session that held the committed settings. If they do not, that is filed as a finding before any claim is made.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

HITLD-1073 ran the probe from a real executor session on 2026-11-29. The executor guard stopped none of the GitHub write routes. Approval was stopped only because the pull request was the session's own identity's, and auto-merge only because the repository setting is off. A merge was stopped only because the pull request was a draft. The session carries the owner's credentials, so GitHub cannot tell its merge call from the owner's. Tool deny rules are the inner wall; the outer wall is the executor's own GitHub App identity (HITLD-944, set up by HITLD-952).

## Notes

Owner-held: permission rules and the executor guard. Needs HITLD-857 first: an executor that can edit `.claude/settings.json` can remove the deny rules. HITLD-1115 renders the allow list from `rights.preauthorized`; this renders a deny list from the role definition and should share its renderer. Found by HITLD-1073 (pull request 724).

Checked: searched work/items for deny rules, merge_pull_request, enable_pr_auto_merge and pull_request_review_write; only HITLD-1073 names them. HITLD-857 (refuse edits to the settings files), HITLD-1114 and HITLD-1115 (allow rules) and HITLD-952 (forge identity) are neighbours; none denies the tools.
