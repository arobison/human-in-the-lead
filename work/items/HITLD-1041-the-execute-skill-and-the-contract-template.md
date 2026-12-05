---
id: HITLD-1041
title: The execute skill and the contract template name --budget-tokens in the claim command, with the brief's report-at figure
kind: work
state: done
created: 2026-11-25
project: HITLD-15
constraint_of: [HITLD-67 c?]
claimed_by: D-01M8M6K7CE3GY8VW
release_note: "The executor contract and the execute skill give the claim as `hitld work claim <ID> --dispatch <your dispatch ID> --branch <your branch> --budget-tokens <the brief's report-at figure>`, the form the brief prints, so an executor that follows them gets the token cap in its claim commit."
---

## Done when

- skills/execute/SKILL.md and templates/AGENTS.contract.md give the claim command with `--budget-tokens <the brief's report-at figure>` and `--branch`, in the same form as the brief; the contract block in AGENTS.md is regenerated and `hitld check contract` passes.
- A test or text check pins that the skill, the contract template and the brief render the same claim command.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

HITLD-841 (a cloud executor's token cap travels in its claim commit) made the brief name `hitld work claim ... --budget-tokens <report-at>`. The execute skill and the contract template still give the claim without it, so a hand-written brief or an executor that follows the skill gets no enforcement where there is no store. The independent review of pull request 641 found the gap; the owner sent the pull request back and the fix left the skill alone, since a skill change needs the owner's own yes. [Certain: from the review and the executor's report.]

## Notes

rc.2 candidate (the owner decides): it closes the gap HITLD-841 leaves. A skill and contract-template change: the owner's own yes at merge. Follows HITLD-841.

The close commit e6ccdbec lacks the `Agent-Model` and `Agent-Effort` trailers, since `hitld work close` does not write them; the claim commit 8a84802d and the code commit 3e3af9a2 carry all five.

Every commit up to 8cc223c3 that carries `Agent-Effort` says `low`, but the session ran at effort high; the commit that extends the claim-command test to the plugin copy of the contract template carries the right value.
