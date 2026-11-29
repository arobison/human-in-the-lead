---
id: HITLD-1115
title: The committed .claude/settings.json holds permission rules rendered from rights.preauthorized, covering the merge commands and store pull, push and status
kind: work
state: done
created: 2026-11-29
project: HITLD-15
needs: [HITLD-1114]
constraint_of: [HITLD-67 c1]
claimed_by: D-01M8M4JEHTYAMV5A
release_note: "Policy rights.preauthorized lists commands the harness runs without a prompt; hitld rights settings renders them into .claude/settings.json, each only with its owner decision."
---

## Done when

- `hitld` renders `.claude/settings.json` `permissions.allow` from `rights.preauthorized`: the merge commands and `store pull`, `store push` and `store status`. Store attach is not on the list.
- A command runs on the list only when a recorded owner decision of the command's kind exists from another writer, is not a default and has not been reversed. A test shows a default-answered decision does not authorize. Proof of the answer gets stronger when HITLD-36 and HITLD-564 land.
- Taking a command off the list is a policy pull request, not a run-start rewrite.
- Moved out, not done here: whether the committed rules still apply after the owner-typed store attach (the second-repository case HITLD-1114 could not observe) can only be seen after this lands, so the first orchestrator session afterwards records it under HITLD-1151 (chief of staff's decision, 2026-11-29).
- The probe result (HITLD-1114) is cited. `npm run check` and `hitld work check` pass.

## Why

Owner decisions HITLD-1102, 1104 and 1105 (2026-11-29). hitld cannot grant a permission itself, so the committed rules are the way an owner decision reaches the permission check.

## Notes

Owner-held: rights and permission rules. rc.2 builds only the probe and the merge and sync rules (decision HITLD-1106). This is the build part of HITLD-804.

Checked: searched work/items for preauthorized and settings.json; HITLD-804 and 805 describe the design and the original build, and are amended to point here rather than duplicated.

## Build (2026-11-29, dispatch D-01M8M4JEHTYAMV5A)

- Policy `rights.preauthorized` holds the list as data: per kind, the owner decision behind it (HITLD-1104 for both sets) and the exact commands. `hitld rights settings` checks the committed `.claude/settings.json` against it and `--write` renders `permissions.allow`, keeping every other key. Store attach is not on the list.
- The check is at render: a command renders only while its decision, read from the owner's checkout, is done, decided and answered by the owner, not a default, not a precedent's and not reversed (trust record). A test in `core/test/preauthorized.test.mjs` holds the committed file to the render, so taking a command off is a policy pull request.
- The build rests on the HITLD-1114 probe result (2026-11-29, probe branch head 20ba0a7): observed there, a one-repository cloud session reads the committed `permissions.allow` and `permissions.deny` rules and applies them (accept or reject by rule, source config), and `add_repo` still asks (`server_policy_ask_only`) despite an allow rule, which is why store attach is not on the list.
- The command fails closed: a trust record that does not read, or a tracker error other than a missing item, refuses with the `settings` error and writes nothing.
- A decision the tracker reports not found counts as absent only when the owner's checkout holds no item file named for its ID. A file the tracker keeps unread (front matter that does not parse, a symbolic link) refuses as unreadable. The tracker's loading rules are unchanged.
- With a store address set, the trust record counts only after a pull that reached that address within 24 hours, the rule the store's settings copy already uses (`freshness`, settings/store-copy.mjs). An absent record with no such pull refuses: no reversals cannot be told from no record. With no address, the store is this machine's own, and an absent record means no events yet, as the other rights commands read it.
- Each rule is an exact Bash rule. The harness matches an allow rule only past a leading assignment of a known-safe variable (permissions documentation), so a command typed with `HITLD_*=` before it still prompts.
- Not built here: the per-command check at run time, the typed fault and the log entry per use (HITLD-804). Moved to HITLD-1151: the first orchestrator session after landing records whether the rules held after the owner-typed store attach.
