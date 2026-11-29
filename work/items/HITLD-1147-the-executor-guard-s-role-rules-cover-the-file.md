---
id: HITLD-1147
title: "The executor guard's role rules cover the file tools: no Write, Edit or NotebookEdit outside the checkout or on ledger, decision-answer and security records"
kind: work
state: planned
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-69 c2]
---

## Done when

- The executor guard's role rules cover the file tools, not only the shell: an executor's `Write`, `Edit` and `NotebookEdit` are refused outside its claimed checkout, and inside it on the ledger, a decision's answer fields, the security records and the quarantine file.
- A test sends each refused write to the guard as the PreToolUse input the harness sends, and shows the guard still allows an executor's ordinary edits to code, tests, docs and its own item's result.
- The role definitions state which paths each role may write through the file tools.
- The guard change reaches main only with the owner's own yes. `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

HITLD-1073 showed on 2026-11-29 that `core/harness/claude-code/hooks/guard.mjs` applies role refusals to shell commands only. From a real executor session, a `Write` to a ledger file in the private store and an `Edit` of a decision's answer succeeded with nothing refusing either. The trust record is derived from the ledger and the tracker, so a non-shell route reaches the records that later earn autonomy. A decision's answer in a merged diff is checked against recorded answers, but those records are ledger events the same tools can write. In owner mode the owner's review contains it; at the first unlock it would not.

## Notes

Owner-held: guard and role rules. Belongs to "The system earns trust" (HITLD-566) and is a constraint of HITLD-69 c2. HITLD-857 covers the settings files and the plugin copy through the same hook and could be built together. Found by HITLD-1073 (pull request 724).

Checked: searched work/items for guard file tools, Write, Edit, NotebookEdit and write-path guard; design 10.2 lists the write-path guard as still to come and HITLD-1073 names it, but no item builds it. HITLD-857 covers only the settings files.
