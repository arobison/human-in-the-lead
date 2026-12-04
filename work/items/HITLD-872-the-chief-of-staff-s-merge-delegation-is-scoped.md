---
id: HITLD-872
title: The chief of staff's merge delegation is scoped, expires, is recorded as delegated, and needs an independent reviewer
kind: work
state: done
created: 2026-11-22
project: HITLD-15
constraint_of: [HITLD-67 c1]
claimed_by: D-01M8JW875PP2NQHQ
release_note: "The chief of staff can approve a presented pull request under a scoped delegation the owner sets in merge.pull_request.delegated_approvals (areas, the subareas it may clear and an end date, never guard, policy, rights, skill or design-rule changes, and the merge path, the command line, schemas, the release path and plugin build, plugin manifests and launcher, CI and package scripts, the test runner, its helpers and its expected skips, the typecheck, format and eval-gate settings, the installer, credentials, secrets, the store, the send gate, the DCO and security checks, the harness adapter and the project's merge.public_globs), only with an independent reviewer's verdict; its squash keeps the owner's Signed-off-by and adds Approved-by, Delegated-by and Reviewed-by, and it no longer counts toward the owner's clean run."
---

## Why

Decision HITLD-855 let the chief of staff approve merge-queue pull requests on its own through rc.2. The operating-model review found the gate no longer binds: the owner mostly took the chief of staff's recommended option, within minutes, and delegated approvals carry the owner's own sign-off. The owner chose to scope the delegation and add an independent reviewer (decision HITLD-865).

## Done when

- HITLD-855's delegation is rewritten as a scoped unlock: named areas, an end date set by the owner, and never guard, policy, rights, skill or design-rule changes.
- A delegated code merge needs an independent read-only reviewer's verdict (a different agent from the one that built it) recorded with the approval; without one the chief of staff stops and asks.
- A delegated squash keeps the owner's `Signed-off-by` as the standing certification of origin (decision HITLD-1095; the DCO main check needs a person's sign-off), and adds `Approved-by: chief-of-staff`, `Delegated-by` naming the delegating decision and, when a reviewer gave a verdict, `Reviewed-by`. The approval is recorded with the acting role as decider (`approved_by: chief-of-staff`), and the merge owner's `clean_run` and latency count only owner approvals (decision HITLD-1096).
- The chief-of-staff skill's tracker-merge step adds `Delegated-by: HITLD-159`, and delegated code approvals use `--delegated-by HITLD-855`.
- The chief-of-staff skill states all of the above, and a digest line reports the share of owner answers that took the recommended option in under a minute.
- A skill or rights change reaches main only with the owner's own yes. `hitld work check` passes.

## Notes

Operating-model review O1; decision HITLD-865. Until this lands, the chief of staff applies the scoped rule by hand: it asks the owner for guard, policy, rights and skill changes and stops for an independent read of any delegated code merge.

Known gap until HITLD-930 is built: the reviewer is a free-text name (`--reviewed-by`) that the command compares only with the branch's dispatch ID and the approving session. Nothing binds it to an agent that exists or to the head it read, so the independence check rests on the chief of staff giving a true name.

Files under merge.owner_paths are delegable when their area is in the entry; that is intended, since the delegation is the owner's own yes for those areas. A bare-folder merge.public_globs entry (such as `src/api` without `/**`) matches nothing here, as in publicSurface; that is a known gap, HITLD-1144.

## Built on the review skill (2026-11-22)

The independent reviewer's read is the review skill's independent-read brief (HITLD-930); the owner chose to build review into the system (HITLD-929).

## Amended 2026-11-29 (decisions HITLD-1095 and HITLD-1096)

The third bullet said the squash carries no owner `Signed-off-by`; that would fail the DCO main check. The owner chose a standing certification instead, so the sign-off stays and means origin, not review. The ledger fields are the follow-up item HITLD-1112, the text change HITLD-1111 and the reclassification HITLD-1113.

Checked: searched work/items for Signed-off-by and Delegated-by; HITLD-159, 655 and 1075 are the neighbours; no other item carries this build.
