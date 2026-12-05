---
id: HITLD-1324
title: A token figure that a decision quotes comes from a hitld command that reads the session record and cross-checks it, not from a model's reading of the record
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
needs: [HITLD-1305]
constraint_of: [HITLD-404 c3]
---

## Done when

- A hitld command returns a dispatch's token usage (input, output, cache write, cache read, and the cap from its claim) read deterministically from the executor session's result events, and `hitld ledger correct-tokens` can take its output directly, with no figure typed or transcribed by hand or by a model.
- The command cross-checks itself: the per-dispatch figures of one session must sum to the session's own total, and a session's cumulative figure must not fall between result events; a mismatch is an error that names the two figures, not a number.
- The command also reports the remaining budget against the claim's cap, so a decision that quotes a figure (a cap raise, a follow-up round) takes it from this output.
- The orchestrate skill and the chief-of-staff skill say: a figure that changes a decision comes from this command, never from a subagent's reading of the session record; a hand-read figure is marked as such and re-read before it reaches the owner. A test or check fails if the skill text omits it.
- `npm run check` and `hitld work check` pass.

## Why

In the HITLD-1142 run a haiku subagent extracted the push-round token figures from the executor's session record and returned 148,490; the true figure was 6,513. The orchestrator passed it on, the chief of staff passed it to the owner without a second read, and the owner was asked for a 150,000-token raise on a figure that put the executor over its cap when it was in fact 103,186 under (decision HITLD-1321, corrected in its Correction section). Telling the agents to double-check is an instruction to ephemeral sessions that each forget it; the guard against a wrong figure belongs in a command that cannot misread the record and in skill text a check enforces.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Owner-held: skill text. HITLD-1305 is the compact read this builds on; this item adds the cross-check, the remaining-budget line and the rule in the skills. Related: HITLD-1125 (correct-tokens), HITLD-1162, HITLD-1076 (the cap a follow-up shares, whose second instance this was).

Checked: searched work/items for token extraction, subagent figures, cross-check and correct-tokens; HITLD-1305 covers a compact read without a cross-check, HITLD-1125 the correction command, none the cross-check or the skill rule.
