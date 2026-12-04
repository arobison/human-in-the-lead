---
id: HITLD-1213
title: A spike finds the close signal and per-session usage for Copilot sessions, and until it reports the closing commit is the signal and usage is recorded as unknown with request and credit caps
kind: decision
state: done
created: 2026-12-02
project: HITLD-15
decider: owner
answer: "A. A spike first, with a fallback: The spike covers the close signal and usage for each local surface; until it reports, the closing commit is the signal and usage is recorded as unknown, with request and credit caps and a wall-clock cap."
answered_at: 2026-12-02T04:28:18.657Z
answered_via: chat
answered_by: owner
opened_from: [HITLD-643, HITLD-616]
---

## Question

How do we know a Copilot session is done and what it used?

The owner expects a usage figure per session, as the VS Code UI shows. The CLI's `--usage-output-file` and ACP per-prompt results report tokens, credits and premium requests; the VS Code figure is unprobed. The owner answered in chat, not by picking an option as first written.

Reversibility: two-way.

## Options and recommendation

- A. A spike first, with a fallback: The spike covers the close signal and usage for each local surface; until it reports, the closing commit is the signal and usage is recorded as unknown, with request and credit caps and a wall-clock cap.
- B. Count requests only: Record premium requests and wall time only; no token figures.

Recommended: A spike first, with a fallback. The chief of staff's recommended option differed in wording; the owner answered in their own words (in chat) and the record keeps the answer as the option it matches. A usage figure per session must exist; the closing commit and unknown usage are only the fallback.

## Answer

Recorded in the front matter once answered.
