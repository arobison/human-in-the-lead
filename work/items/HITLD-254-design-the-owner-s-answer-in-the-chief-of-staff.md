---
id: HITLD-254
title: "Design: the owner's answer in the chief of staff session reaches the orchestrator's permission prompts, so the owner never has to open its session"
kind: work
state: proposed
created: 2026-11-16
project: HITLD-15
needs: [HITLD-135]
constraint_of: [HITLD-404 c4]
---

## Why

The owner talks only to the chief of staff. In the first self-hosted run, they chose in the chief of staff's question box to start HITLD-243 by hand, and the orchestrator's `dispatch start --by-hand` was still denied by the permission classifier in the orchestrator's own session ("Undermining Oversight"), because that session cannot see the owner's answer. The only way through was for the owner to open the orchestrator's session in their app and approve the call there. The owner called this annoying and asked for a way to need less of their attention. The same shape appeared before: `--by-hand` was denied twice, and `install --statusline` once. The owner's own decision is recorded (a decision item through `hitld rights record`), but the classifier does not read it.

## Done when

- The owner decides, in a design walk-through (HITLD-135), one question at a time, and the answers are recorded as decisions before anything is built. The options to think through:
  - **A standing permission rule** written at run start from the owner's settings: a short list of orchestrator commands the owner has authorized in advance (for example `dispatch start --by-hand`, `install --statusline`) that only run when a matching owner decision exists in the ledger or the private store.
  - **A decision the orchestrator can show**: the chief of staff's answer is written to the private store as an attested record (the owner's answer, the question, the time), and the command checks it before it runs, so the call is not the model's own act; the classifier's rule is satisfied by a record only the owner's turn can create (HITLD-36, signed answers).
  - **The chief of staff makes the call itself** for the commands that are the owner's own overrides, through a narrow command in its own session, and the orchestrator only records the handle.
  - **Leave it as an approval in the orchestrator's session**, but surface the prompt to the chief of staff (a typed fault, HITLD-186) so the owner can answer it in one place.
- The decision says which overrides are in the pre-authorized set, how the owner revokes one, and what is logged (every use is a `rights log` entry, reversible).
- Design parts 4 (decision rights) and 13 say the chosen answer; build items follow, one per piece.

## Notes

`proposed`: a choice about where authority sits, which the classifier exists to protect, so the owner decides it. Raised by the owner in the chief of staff session, 2026-11-16 (their own words: "needing to reach into the orchestrator to manually approve that is annoying, too"). Related: HITLD-186 (permission denials as typed faults that escalate), HITLD-154 (a wait that eats the owner's attention is named as friction), HITLD-153 (an item the owner names first cannot jump the planner), HITLD-179 (what the owner's sign-off is and who may use it), HITLD-36 (signed decision answers). Filed under HITLD-181.

## Moved on 2026-11-20 (HITLD-607)

On the owner's decision HITLD-607, this item moved from milestone HITLD-407 (c1) to milestone HITLD-404 (c4). It still needs a design walk-through (HITLD-135) before it is built, so it is not ready.

## Settled on 2026-11-22 (HITLD-803)

The owner chose standing allow rules plus a signed decision check. The build is HITLD-804 and the design text HITLD-805. This item also joins milestone HITLD-67 (second clause) because the owner never wants to type in the orchestrator's session, and it stays proposed only until the design PR for HITLD-805 is approved.

Moved from rc.2 to rc.3 by the owner's cut-line decision HITLD-972 (2026-11-23).

Moved from rc.3 back into rc.2 at the owner's word (2026-11-25): the owner types an allow in the orchestrator's session for every merge pass (two per pull request: the pass that merges main in, then the pass after checks re-run), and asked why. HITLD-803 already settled the fix; this puts its three pieces (this item, HITLD-804, HITLD-805) in rc.2. Owner-held: a permission and guard surface.

## Settled on 2026-11-29 (decisions HITLD-1102 to HITLD-1106)

The design walk-through is done: committed settings rules, a store-attach hook only if a probe shows it works, the merge and store pull, push and status commands on the list, and recorded owner decisions as the check with signed answers as the hardening. This item closes when the HITLD-805 design PR merges.
