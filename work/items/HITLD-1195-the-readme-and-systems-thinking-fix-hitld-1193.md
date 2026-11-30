---
id: HITLD-1195
title: The README and systems-thinking fix (HITLD-1193) joins the rc.2 milestone
kind: decision
state: done
created: 2026-11-30
project: HITLD-15
decider: owner
answer: "A. Move HITLD-1193 into HITLD-67: constraint_of changes to HITLD-67 with the clause to be assigned; the rc.2 milestone gains one open item; HITLD-1194 (design revision) stays out."
answered_at: 2026-11-30T04:31:27.585Z
answered_via: chat
answered_by: owner
---

## Question

The owner wrote in chat on 2026-11-30: pull the readme fix into rc.2. HITLD-1193 (README and docs/systems-thinking.md state the vision, built part kept honest; signal SIG-19) sat under HITLD-402 with the clause to be assigned. The rc.2 freeze (HITLD-874) makes a constraint change a decision. Does it move into the rc.2 milestone, HITLD-67?

HITLD-1193 is dispatched as D-01M8NBCTHPEMFMFE and owner-held (public text); its README line 247 contradicts line 5 about whether the release is out, which is wrong for a consumer reading the README at rc.2.

Reversibility: two-way.

## Options and recommendation

- A. Move HITLD-1193 into HITLD-67: constraint_of changes to HITLD-67 with the clause to be assigned; the rc.2 milestone gains one open item; HITLD-1194 (design revision) stays out.
- B. Leave it under HITLD-402: No change; it ships when HITLD-402's release ships.

Recommended: Move HITLD-1193 into HITLD-67. The owner asked for it, the work is already dispatched, and the README is what a first consumer reads at rc.2.

## Answer

Recorded in the front matter once answered.
