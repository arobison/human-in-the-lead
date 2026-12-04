---
id: HITLD-1145
title: PR 719 (delegated approvals) waits for the allowlist of delegable subareas (HITLD-1143) before it merges
kind: decision
state: done
created: 2026-11-29
project: HITLD-15
decider: owner
answer: "B. Hold for HITLD-1143 first: PR 719 stays unmerged. The same executor adds the allowlist of delegable subareas to PR 719 (a path under no named subarea is refused by default; the fixed list stays as a second gate), then a fresh independent read and the owner's yes at the new head."
answered_at: 2026-11-29T16:37:09.758Z
answered_via: question-tool
answered_by: owner
---

## Question

PR 719 (HITLD-872) is at head caa4cdc8 after four rounds with an independent read that found no blocker; the never-delegated list is a fixed list and every read found more paths. Approve it now, or hold it for the allowlist of delegable subareas (HITLD-1143)?

Delegated approvals let the chief of staff approve ordinary pull requests under a policy entry that names areas and an end date. The never-delegated list refuses guard, hooks, policy, rights, skills, merge path, schemas, store, release, credential, test-runner and format-config paths. Three independent reads each found more paths the list lacked, so it cannot be shown complete. Nothing is delegable until the policy entry (HITLD-1141) lands with the owner's own yes.

Reversibility: two-way.

## Options and recommendation

- A. Approve at caa4cdc8: Approve and merge the denylist as the only second gate; HITLD-1143 follows before the policy entry; two minor follow-ups are filed.
- B. Hold for HITLD-1143 first: PR 719 stays unmerged. The same executor adds the allowlist of delegable subareas to PR 719 (a path under no named subarea is refused by default; the fixed list stays as a second gate), then a fresh independent read and the owner's yes at the new head.
- C. Send back for another change: The owner names the change; one more round and one more main-merge.

Recommended: Approve at caa4cdc8. The head had no blocker and nothing is delegable until the policy entry lands, so the allowlist could land before the entry without holding 719.

## Answer

Recorded in the front matter once answered.
