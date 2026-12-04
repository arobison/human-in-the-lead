---
id: HITLD-1298
title: The HITLD-1113 corrections are appended once, by the chief of staff through the library, with no new command
kind: decision
state: done
created: 2026-12-04
project: HITLD-15
decider: owner
answer: "B. A one-off append through the library, no new command: The chief of staff appends the correction events once through the library, from a list the item records with a dry run first. No new public surface; no test of the append path. The corrections are append-only, so a wrong entry needs a further correction."
answered_at: 2026-12-04T23:44:52.809Z
answered_via: chat
answered_by: owner
opened_from: [HITLD-1113, HITLD-1096]
---

## Question

HITLD-1113 builds the reclassification of past chief-of-staff approvals as delegated and shows the owner and delegated counts apart, but nothing appends the correction events to the store's trust log. How do the corrections get in? The approvals to correct are a closed past set (those made since HITLD-855), so this happens once.

Asked in the chief of staff session on 2026-12-04. The owner said it should be a one-time thing and that a one-off solution sounds right; the executor recommended a new chief-of-staff-only command, `hitld merge reclassify`.

Reversibility: two-way.

## Options and recommendation

- A. A new chief-of-staff-only command: `hitld merge reclassify --items <IDs> --since 2026-11-22 --basis HITLD-855|HITLD-865` appends the events. A new public command with tests, named in the release note; the pull request is owner-held (merge path).
- B. A one-off append through the library, no new command: The chief of staff appends the correction events once through the library, from a list the item records with a dry run first. No new public surface; no test of the append path. The corrections are append-only, so a wrong entry needs a further correction.
- C. Merge as built and file the append as a new item: The reclassify code and the digest line ship; the append waits as its own item and the counts stay unchanged until it is built.

Recommended: A new chief-of-staff-only command. The executor's recommendation: reusable and tested.

## Answer

Recorded in the front matter once answered.
