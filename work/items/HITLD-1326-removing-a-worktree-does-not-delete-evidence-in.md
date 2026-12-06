---
id: HITLD-1326
title: Removing a worktree does not delete evidence in its ignored files that a merged report cites
kind: work
state: done
created: 2026-12-05
project: HITLD-15
needs: [HITLD-1325]
constraint_of: [HITLD-67 c2]
claimed_by: D-01M94GYC4FY5YKX9
source_issue: 826
release_note: "Policy can declare `env.evidence_paths`, worktree folders (a measurement tool's results folder) whose ignored files removing a worktree copies into the private store under `evidence/<holder>/`, kept on the machine, before it deletes them; a failed copy refuses the removal. Removal also refuses while a run ID a report on the branch cites under `bench_runs` names another ignored file, which would exist nowhere else."
---

## Done when

- Policy can declare evidence paths (for example a measurement tool's results folder); removal copies them into the store, or refuses, before deleting the worktree.
- Removal refuses when a merged report's cited run record exists only inside the worktree.
- A test covers both.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

GitHub issue 826: a measurement run saved its record in the worktree's gitignored results folder, the item's report cited it, and removing the worktree after the merge deleted it. On main `removeFromDisk` runs `git worktree remove --force`, whose own comment says it removes the ignored files, and the save step (`git add -A`) does not save ignored files. Planned for rc.2 on the owner's instruction, because worktree removal is part of Consumer live (HITLD-67 c2).

## Notes

Same function as HITLD-1325, so it needs HITLD-1325 first. The report shape already has `bench_runs`; core stores no bench-run record yet, so the check by cited run may need the measurement tool's design (HITLD-609) for the run-ID half. If so the first line (declared evidence paths) lands alone and the second moves to its own item.

Need:
- Asked: bug: Removing a merged item's worktree deleted measurement evidence its report cited (GitHub issue 826)
- Need: Evidence a report cites survives the removal of the worktree it was made in.
- Who else: one data point; issue 825 is about the same records' integrity
- Options: declared evidence paths copied out before removal, or refuse; do nothing and the owner copies by hand (the orchestrator's stopgap); check every cited run ID
- Recommended: declared evidence paths copied or refused (the literal request) because it meets the need with the least that was asked

Checked: ignored files, worktree removal, evidence path, cited run, run record, results folder, bench_runs; HITLD-609 designs the measurement tool but not removal.

## Review round 1 (D-01M94JPNNF69Z6RB)

An independent review of the first round found that removal listed every ignored file, so a large node_modules exceeded git's output buffer and refused removal even with no evidence paths declared. Fixed in commit 6178ecd: nothing is listed when no evidence path is declared and no run is cited, declared paths are listed by pathspec, and the cited-run check lists only files whose names could hold a cited ID. The schema refuses "." as an evidence path, and a bench_runs entry names a run only in the contract's "<run ID> (<what>)" form.
