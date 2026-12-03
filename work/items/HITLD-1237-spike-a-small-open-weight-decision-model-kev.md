---
id: HITLD-1237
title: "Spike: a small open-weight decision model (Kev) answers choose-one questions on our own history, and a study says which routing and triage calls it could take at a 5% error budget"
kind: work
state: proposed
created: 2026-12-03
project: HITLD-15
---

## Done when

- A labelled set is built from our own history for three choose-one questions: which decider a pull request needs (the owner-held categories against the ones I may approve after a review), how a GitHub issue is triaged (duplicate, needs info, fixed on main, new item), and whether a review finding is a nit or important. The labels come from what the owner and the chief of staff actually decided, never from a model, and the item's report gives the count for each question and says where the labels came from.
- A written study runs the open-weight Kev family (at least the 0.8B and one larger size, from the project's README) on the held-out part of each set, as shipped and, where the data is enough, after fine-tuning on the rest, and gives per question: accuracy, calibration (Brier score), and the share of cases it would settle at a 5% error budget, set against the frontier model that makes the call today on the same inputs.
- The study tests the three weaknesses its own sources name: an answer that changes with option order, a confidence that drifts on text unlike its training data (a different project's issues), and a line of instructions placed inside the text. It reports each as a number.
- The study says what it would take to run: hardware, latency per call, and where it would run, and says how it fits the Copilot-only rule of the decision HITLD-1207 (it may only be an optional piece, never one a project needs).
- The study ends with a decision per question: take the calls above a threshold and escalate the rest to the frontier model or the owner, or leave it. Any follow-up item is filed with a done-when and a `Checked:` line.
- `hitld work check` passes.

## Why

The weekly usage is at 89% and a frontier model reads every routine yes-or-no call. The chief of staff's rule for ordinary pull requests is already "approve when confident, otherwise hand it to a reviewer or the owner", and a small decision model that returns only probabilities is built for that cascade. It also fits the planned quarantined reader of HITLD-959: a model that returns fixed-shape probabilities and no text cannot be told to write instructions, though it can still be pushed to a wrong choice. It serves the owner, whose time and usage are the limits.

## Notes

Raised by the owner on 2026-12-03 as a thought to investigate later; not set under a milestone and not for rc.3. What the sources say, all developer-reported and not yet checked by us: Kev is an Apache-2.0 family of small decision models by Jared Palmer (README, github.com/jaredpalmer/kev) that returns probabilities for yes-or-no, choose-among and ordered-score questions in one forward pass, and imitates the hosted Jev service of TypeSafe, whose training data is not public. The README gives accuracy on its own dev and new-source sets (Kev-4B 0.817 and 0.838, Kev-27B 0.851 and 0.889, Jev 0.857 on dev), warns that confidence is not a measured accuracy and that calibration is a single temperature, and lists a 0.8B size that runs on any Apple Silicon Mac. The paper "JEV-as-a-Judge" (arXiv 2609.26550, CMU) reports a cascade that accepts when confident and escalates otherwise at 93.4% against a frontier model's 92.5% for 41% of the fee, one live replication that missed by 0.6 points, and a gap of 7 to 28 points on code, math and logic, so it must not judge code. News coverage names different model sizes from the README, and the news article could not be read, so the sizes are the README's. Not for the executor guard: it has to be deterministic and fail closed. Related: HITLD-511 (merge risk), HITLD-620 and 638 (classification and clearance), HITLD-959 (the quarantined reader), HITLD-561 and 640 (profile and model evidence), HITLD-112 (learned state), HITLD-1168 (family diversity), HITLD-127 (live evals across models), HITLD-616 (other models as executors).

Checked: searched work/items for decision model, classifier, confidence, escalat, cascade, Qwen, open-weight and local model. Found HITLD-127 (live evals across open-weight models; no decision model), HITLD-616 and HITLD-508 (calling out to other models as executors), HITLD-511 (merge-risk prediction), HITLD-620 and 638 (classification and clearance), HITLD-561 and 640 (execution profile from history; model evidence), HITLD-112 (learned state); the "classifier" hits are mostly Claude Code's auto-mode classifier. None studies a decision model for routing or triage. No duplicate.
