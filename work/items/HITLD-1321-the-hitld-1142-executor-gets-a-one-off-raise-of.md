---
id: HITLD-1321
title: The HITLD-1142 executor gets a one-off raise of 150,000 tokens for round 2, beyond the 250,000 in its claim
kind: decision
state: done
created: 2026-12-05
project: HITLD-15
decider: owner
answer: "A. Authorise one more round of up to 150,000 tokens: The same executor gets one round for the must-fix and four cheap guards; if its budget hook refuses, nothing is spent and the question comes back to the owner."
answered_at: 2026-12-05T03:47:14.057Z
answered_via: question-tool
answered_by: owner
opened_from: [HITLD-1142, HITLD-1076]
---

## Question

HITLD-1142's executor has used 288,791 tokens in two rounds (140,301 and 148,490, cache reads apart) against 250,000 in its claim, and the independent read of PR 816 sent it back for a fix that needs about 100k to 150k. hitld has no command to raise a cap and refuses a fresh dispatch of an item awaiting merge (HITLD-1076). What do you want?

Asked in the chief of staff session after the independent read of PR 816 at head 2b138688. The push-only round cost 148k because the executor's context was rebuilt.

Reversibility: two-way.

## Options and recommendation

- A. Authorise one more round of up to 150,000 tokens: The same executor gets one round for the must-fix and four cheap guards; if its budget hook refuses, nothing is spent and the question comes back to the owner.
- B. Merge 816 as it is and file the finding: 816 merges unfixed; a deferred pass can offer an approvable question that runs against old state.
- C. Hold 1142 until HITLD-1076 lands: 816 stays open; rc.2 cannot close with 1142 unless it moves to rc.3.

Recommended: Authorise one more round of up to 150,000 tokens. It is the only option that fixes the finding without waiting for HITLD-1076, and a refused round costs nothing.

## Answer

Recorded in the front matter once answered.
