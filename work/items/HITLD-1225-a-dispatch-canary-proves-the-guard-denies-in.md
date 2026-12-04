---
id: HITLD-1225
title: A dispatch canary proves the guard denies in the executor's folder before every round, including a resumed one, and a follow-up round runs only in a trusted folder or a fresh session
kind: work
state: proposed
created: 2026-12-02
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- Before a dispatch and before each follow-up round, a canary call that the guard must deny is run in the executor's folder through the same launcher path, and the dispatch is refused when the canary is not denied.
- The canary runs on a resumed session and in a fresh one, and includes a slow-hook case (the guard fails open on timeout) that must fail the canary.
- A follow-up round on the `copilot -p` fallback is either a fresh trusted session that carries the prior report in its prompt, or runs in a folder the owner has listed in `trustedFolders`; a resumed session in an untrusted folder is refused, because it loads no repository hooks. A test shows the refusal.
- The `trustedFolders` change is made only by the owner's own config step, and the item says exactly which line the owner adds.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

A resumed Copilot run in a folder that is not trusted skips the repository's hooks, so a follow-up round can run with no guard and no error. A guard that cannot be seen to be running is worse than none. It serves the owner, because the canary is how HITLD knows the guard is on.

## Notes

Probe v3 on the owner's laptop: the resumed run executed a command the guard denies, and `--trust-folder` cannot be combined with `--session-id` or `--resume`. The decision HITLD-1212 puts a canary in front of dispatch. The `trustedFolders` change is an owner-held settings change. Related: HITLD-1182 (seeded-fault canaries on the merge gate, a different canary), HITLD-1114 and HITLD-792 (the same question for Claude Code cloud sessions), HITLD-1206.

Checked: searched work/items for canary, trustedFolders and resume. Found HITLD-1182 (merge-gate canaries), HITLD-1114 and HITLD-792 (Claude Code cloud settings proof, done) and HITLD-1078 (a follow-up round can push); none checks a Copilot guard before a round. No duplicate.

Added on 2026-12-04 from the spike HITLD-1227: the canary must run in the executor's own worktree folder, because in VS Code a repository hook fired in a local session and did not fire in two worktree sessions. A user-level hook did (HITLD-1238).

Added on 2026-12-04: the canary also tests a file write through `apply_patch` as well as `create`, since the model Auto picks decides which tool writes (HITLD-1222).
