---
id: HITLD-1203
title: The committed allow rules for the merge commands did not stop the permission denial in an orchestrator session with the store attached, and a go sent by another session is denied
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
needs: [HITLD-1151]
constraint_of: [HITLD-67 c2]
---

## Done when

- A cloud probe in an orchestrator session that has the private store attached records, tagged observed, which of these the harness does: (a) applies the committed `Bash(hitld merge)` and `Bash(hitld store pull|push|status)` allow rules; (b) lets the auto-mode classifier deny the command anyway; (c) treats a go sent by another session differently from the owner's own typed message.
- The result decides which of these HITLD-804 builds on: a rule that reaches the second-repository session, a hook, a settings file at another scope, or the owner's typed go as the only path. HITLD-805's design text says only what the probe showed.
- If the rules cannot reach the session, the owner decides the path (a decision item) before any design text or build claims otherwise.
- `hitld work check` passes.

## Why

Observed 2026-11-30 (orchestrator orch-22, session_0137mKgiAC1JWTicKAhx7PrQ): the committed allow rules for `hitld merge` and `hitld store pull` (`.claude/settings.json`, HITLD-1115, on main) did not stop the permission denial. The owner had approved pull requests 759 and 760 and the approvals were stored. The chief of staff sent the go to orch-22 as a message; orch-22 ran `hitld store pull` and `hitld merge`, and both were denied. The owner also does not want to type in the orchestrator's session (the owner's word, 2026-11-30), so both merges waited. The same denial hit the `add_repo` of the private store in a fresh orchestrator session.

[Likely] this is the case HITLD-1151 was filed to observe: the cloud documentation says only a one-repository session reads the committed settings file, and the orchestrator session has two repositories. [Guessing] the denial may instead come from the auto-mode classifier treating a go from a peer session as not the owner's own word. The two causes need different fixes, so the probe has to separate them.

The owner wants the fix, "never open the orchestrator", in rc.2 (the owner's word, 2026-11-30). HITLD-254, HITLD-804 and HITLD-805 are already in rc.2 under HITLD-803; this item is the finding that decides how they are built.

## Notes

Owner-held: a permission and guard surface. Related: HITLD-186 (a permission denial is a typed fault that escalates), HITLD-1114 (the one-repository probe), HITLD-1117 (the store-attach hook).

Checked: searched work/items for second repository, two repositories, settings file, classifier, store attach; HITLD-1114 (one-repository probe, done), HITLD-1117 (hook, proposed), HITLD-804 and HITLD-805 (the build and design) and HITLD-1151 (the observation) mention parts of this; none holds the finding that the rules did not hold, so this item is new.
