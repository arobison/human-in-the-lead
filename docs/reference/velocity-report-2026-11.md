# Where merge time goes: hitld velocity report (PRs 627 to 759, 2026-11-24 to 2026-11-30)

Read-only analysis. Tags: [Certain] read directly from data, [Likely] strong inference, [Guessing] weak inference.

## The headline

**About 82% of PR lead time is spent with the whole system stopped, not with any agent or CI doing anything.** [Certain, by the measure below] Over the window 2026-11-24 00:21Z to 2026-11-30 05:58Z (150 h), there were 14 stretches of more than 90 minutes with no ledger event, no commit on any PR, no PR opened or merged and no workflow run. They add up to 117 h, 78% of the window. [Certain] Those stretches cover 82% of the summed first-commit-to-merge time of the 39 code PRs, and 17 of the 39 PRs straddle at least one. [Certain] They fall almost every day at about 06:00 to 15:00Z, and once from 11-26 02:17Z to 11-28 03:24Z (49 h). [Certain] They match the owner being asleep or away [Likely]; the 49 h gap may be a holiday [Guessing]. It was not the weekly quota: the snapshot read 53% used on 11-25, and the budget pauses on record were 2 to 45 minutes long. [Likely]

Inside the hours when the system runs, CI is not the bottleneck. A PR's first CI run is about 5% of active time. [Certain] The rest goes to executor rounds (about 40%), the gaps between send-back rounds for review and triage (about 27%), waiting for the owner's go after the last report (about 19%), and the merge pass after the go (about 13%). [Certain for the arithmetic, Likely for the labels; see the gaps section] Executor slots are mostly empty: the cap is 8, the average when any executor runs is 1.7, and in 86% of the window none runs at all. [Certain]

So the biggest lever is to keep the pipeline moving while the owner is away. Faster tests come far down the list.

## Data sources and gaps

| Source | Status | Used for |
|---|---|---|
| GitHub PRs, commits, timelines, reviews (`gh api`) | present | PR open and merge times, commits, queue-pass commits |
| GitHub Actions runs and jobs since 2026-11-24 (889 runs, jobs for 761 CI/CodeQL runs) | present | per-check wall time, runs per PR, causes of re-runs |
| Ruleset "Protect main" | present | required checks and the strict (up-to-date) flag |
| Ledger `ledger/*.jsonl` (19 files, run 2026-11-24-1 and earlier) | present | dispatched, started, reported, merge-approved, merged, paused, lease events |
| `merge/reports/*.json` (97), PR bodies, commit bodies | present | the executor's own `npm run check` wall clock |
| `dispatch/briefs` (184), `dispatch/progress` (1 file) | present, not needed | |
| `duration_ms` on reported events | **missing**: null on 220 of 220 | dispatch spans worked out from dispatched-to-reported `at` times instead |
| `tokens` on reported events | sparse: 47 of 220, many typed by hand or corrected | per-PR token totals for 22 of 39 PRs only |
| An independent review event (reviewer dispatch, verdict) | **missing**: every dispatch is role executor; GitHub has 1 review and 2 comment events in 90 PRs | review time inferred as the report-to-next-dispatch gap |
| A "ready for owner" event | **missing**: `presented_at` on merge-approved is the queue presentation, which came *after* the owner's go in 22 of 23 cases | owner wait taken as last executor report to the owner's go (the owner-message time in the merge-approved notes, else the approval time) |
| Owner answer latency on decisions | **unusable**: 58 asked/answered pairs since 11-24, all 0 minutes apart (the question is recorded when it is answered) | not measured |
| Merge queue's local gate run time | not recorded on its own | the go-to-merged span includes it |
| Issue search in the owner's other repositories | **not reachable**: the session is bound to this repository (HTTP 403 on `users/arobison/repos`; search returns only this repository) | issues from this repository only |

"Code PR" means a merged PR that touches a file outside `work/`. That gives 39 PRs from 627 to 759: 627, 628, 629, 631, 632, 633, 634, 639, 641, 642, 643, 648, 651, 652, 655, 658, 660, 661, 662, 676, 683, 686, 687, 690, 696, 697, 698, 699, 716, 717, 718, 719, 725, 729, 731, 736, 741, 757, 759. PR 760 is still open.

**Tracker-only PRs (one line):** 53 in the same range, open to merge median 3 min, p90 10 min, mean 63 min (a few waited overnight). They are cheap and not a velocity problem. [Certain]

## 1. Per-phase timeline (39 code PRs, minutes)

Phases come from GitHub and ledger timestamps. "First commit" is the executor's claim commit. [Certain]

| Phase | n | median | mean | p90 |
|---|---|---|---|---|
| First commit (claim) to PR opened (executor round 1) | 39 | 10 | 12 | 19 |
| Ledger dispatched to first reported | 37 | 14 | 16 | 25 |
| PR opened to first CI start | 39 | 0 | 0 | 0 |
| PR opened to first green (CI and CodeQL both success) | 39 | 3 | 17 | 4 |
| First green to queue presentation | 37 | 124 | 448 | 672 |
| Last executor report to owner's go | 39 | 20 | 164 | 616 |
| Owner's go to approval recorded | 23 | 2 | 58 | 48 |
| Approval to merged (merge pass) | 37 | 5 | 25 | 28 |
| Last commit to merged | 39 | 7 | 32 | 25 |
| **PR opened to merged** | 39 | 128 | 487 | 697 |
| **First commit to merged (lead time)** | 39 | **139** | **500** | **703** |
| Lead time minus system-idle stretches ("active lead") | 39 | **57** | **88** | **143** |

**Where active time goes.** Summed over the 39 PRs, total 3,538 active minutes: [Certain arithmetic; the labels are Likely]

- Executor working (dispatched to reported, every round): 1,432 min, 40%.
- Between rounds (report to the next dispatch: independent review, triage, deciding the send-back): 971 min, 27%.
- Last report to the owner's go: 680 min, 19%.
- Go (or last report) to merged (merge pass, permission retries): 455 min, 13%.

**Send-backs.** Dispatch rounds per PR: 1 round for 19 PRs, 2 for 9, 3 for 5, 4 for 3, 5 for 1 and 6 for 1 (one PR had no dispatch). Half the PRs (19 of 39) needed at least two rounds. [Certain] PRs with one round had a median active time of 48 min; PRs with two or more had 106 min (mean 43 vs 136). [Certain] Report to next-round dispatch: median 27 min, p90 490 min, n=37. [Certain] Content commits after the PR opened: median 1, p90 3, max 7. [Certain]

**Merge-queue update passes.** The queue merged main into the branch ("merge queue: bring ... up to date with main") 26 times across 39 PRs (median 1, max 2). Executors merged main themselves 14 times. [Certain]

**Owner's go comes before the presentation.** In 22 of 23 PRs with an owner-message time on record, the owner's message came before the queue's presentation (approved ahead). The CoS recorded it a median 2 min later. [Certain] The presentation step adds no owner wait. The wait sits before the go: last report to go, median 20 min, mean 164. [Likely]

### The 10 slowest PRs (by first commit to merged)

| PR | Item | Lead h | Active min | Idle h | Rounds | CI runs | Queue passes | Main merges | Commits after open | Where the time went |
|---|---|---|---|---|---|---|---|---|---|---|
| 661 | HITLD-871 Delegated tracker-only merges serve only item-less publish branches... | 95.1 | 679 | 83.8 | 6 | 6 | 0 | 1 | 4 | 6 rounds, and it spanned the 49 h gap; 2.05 M tokens |
| 683 | HITLD-1052 A live lock holder is never revoked by the clock... | 52.7 | 123 | 50.7 | 2 | 5 | 0 | 0 | 4 | almost all of it the 49 h gap |
| 698 | HITLD-1047 The queue holds back a ready item whose files overlap an open decision's files | 22.7 | ~90 | ~20 | 2 | 5 | 1 | 1 | 2 | 12 h from presentation to approval (overnight) |
| 658 | HITLD-877 A decision naming a run scope ... lets the chief of staff start | 15.9 | 245 | 11.8 | 5 | 7 | 1 | 0 | 5 | 5 rounds plus overnight |
| 699 | HITLD-1029 The chief-of-staff and orchestrate skills say how to record an owner's approval | 11.7 | small | ~11 | 1 | 3 | 1 | 0 | 1 | overnight |
| 719 | HITLD-872 The chief of staff's merge delegation is scoped, expires... | 11.7 | 106 | 9.9 | 3 | 8 | 1 | 3 | 7 | most CI runs of any PR; 815 k tokens |
| 696 | HITLD-1054 The merge queue installs dependencies on the branch under test | 11.1 | small | ~10 | 1 | 3 | 1 | 0 | 1 | overnight |
| 717 | HITLD-1086 Executors run fast and affected checks while working... | 11.0 | small | ~10 | 1 | 5 | 1 | 1 | 3 | overnight |
| 697 | HITLD-1046 When the owner's awaiting-merge queue is full... | 11.0 | small | ~10 | 1 | 3 | 1 | 0 | 1 | overnight |
| 718 | HITLD-1077 Every writer of the merge queue's state file takes a short lock... | 10.9 | small | ~10 | 1 | 3 | 2 | 0 | 0 | approved, then waited 10 h to merge overnight |

[Certain for the figures; "overnight" is Likely] Ranked by active time instead, the slowest are 661 (679 min), 658 (245), 642 HITLD-823 "A handover does not leave approved merges with no orchestrator to apply them" (222 min, 4 rounds), 655 HITLD-387 (145), 641 HITLD-841 (143) and 643 HITLD-824 (139). Each of these had two to six rounds. Measured on active time, send-back rounds are the cost driver. [Certain]

## 2. CI cost

**Required checks** (ruleset "Protect main"): `check`, `typecheck`, `dco`, `Analyze (actions)`, `Analyze (javascript-typescript)`, `public`. `strict_required_status_checks_policy` is **false**, so GitHub does not require a branch to be up to date with main before it merges. [Certain] The `check` job is the aggregator, so in effect `tests`, `evals`, `format`, `tracker`, `ui-bundle` and `reproduce-floor` are required too. [Certain from ci.yml]

**Wall time per job** across the 126 CI runs on these PRs (minutes): [Certain]

| Job | median | p90 | max |
|---|---|---|---|
| tests (critical path in 126 of 126 runs) | 3 | 3 | 4 |
| Analyze (javascript-typescript), CodeQL workflow | 2 | 2 | 2 |
| Analyze (actions) | 1 | 1 | 1 |
| evals (offline eval gate) | 1 | 1 | 1 |
| typecheck, format, dco, public, tracker, ui-bundle, reproduce-floor, check | under 1 | under 1 | under 1 |

- CI workflow wall per run: median 3, p90 4 min (one run on PR 660 took 88 min, an outlier). CodeQL: median 2 min. The two workflows run in parallel, so a run is green about 3 to 4 min after a push. [Certain]
- **Runs per PR:** CI median 3, mean 3.2, p90 5, max 8. CodeQL the same. Only 2 of 126 runs were manual re-attempts, and 3 of 126 failed. [Certain]
- **CI wall per merged PR:** CI median 9, mean 12, p90 17 min. CodeQL median 5 min, running in parallel. Billed job-minutes: CI median 14, CodeQL median 7, so about 21 runner-minutes per PR, plus a 3-minute CI run on main for every merge (125 main push runs, plus CodeQL and Scorecard). [Certain]
- **Share of lead time:** summed CI wall (the longer of the CI and CodeQL chains) is **2.3% of total lead time** and about 13% of active time. Most of it runs in parallel with review and owner waits, so it is not all on the critical path. [Certain for the shares; Likely that it is mostly off the critical path] The first CI run, from PR open to green, is about 5% of active time. [Certain]
- **Causes of the 126 CI runs:** [Certain from head-commit messages]
  - first run: 39 runs, 106 min
  - content or fix commits (send-backs and the executors' own fixes): 53 runs, 236 min
  - merge-queue update merges: 26 runs, 86 min
  - executor merges of main: 4 runs, 13 min
  - close commits: 4 runs, 11 min
- **Re-runs a different merge flow would avoid:** the queue-update and executor-main-merge runs, 30 of 126 runs and 99 of 452 CI minutes (**about 22% of CI time**). With strict=false, GitHub does not require these runs. hitld's own queue chooses to bring branches up to date. [Certain for the counts; Likely that most could be skipped, because HITLD-1068's notes say many main moves touched only `work/`] Another 52% comes from send-back rounds. Fewer rounds would cut that, not a different merge flow. [Certain]

**Executor's local full check.** The `npm run check` wall clock given in reports, PR bodies and commit bodies (n=15) was 135 to 193 s, median about 168 s. [Certain] `check:fast` took 30 to 100 s. In 4 of about 14 reports (PRs 719, 725, 729, 741) the first full run failed on a small fixture or cap, and a second full run followed, about 2.7 extra minutes. [Certain] The full check is about 3 min of a median 10 to 14 minute executor round, roughly 20 to 25%. [Likely]

## 3. Executor work time

These figures come from the ledger. `duration_ms` is never filled in, so each span is the dispatched-to-reported time.

- All dispatches since 11-24: 116. Spans median 9.8 min, p90 58 min. 6 abandoned (no live executor and no report at resume), 2 interrupted at the token cap. [Certain]
- On the 39 PRs: executor rounds took 1,432 active minutes, mean 37 per PR, which is 40% of active time. [Certain]
- Coding versus own checks: about 3 min of each round is the full `npm run check` (above). The remainder, about 7 to 11 min median, is reading, coding and the report. [Likely]
- Tokens per PR, where known (22 of 39): median 228 k, p90 815 k, max 2.05 M (PR 661, 6 rounds). [Certain, but many figures were typed or corrected by hand]
- **Slot use:** in the 8,757-minute window since 11-24, minutes at each concurrency level were 0 executors: 7,553 · 1: 748 · 2: 254 · 3: 106 · 4: 38 · 6: 48 · 8: 9. The mean when any executor ran was 1.74, against a cap of 8 (HITLD-1002 "This repository's policy lets up to 8 executors run at once", done). Executor-minutes used are 3% of 8-slot capacity over the window, and about 13% of capacity over the hours the system ran. [Certain] I cannot tell from the data why slots sat empty: no ready work, the owner-queue hold (HITLD-1046), dependencies, or the orchestrator not refilling. No ledger event records a refill skip. [Certain that nothing records it]
- **Orchestrator churn:** 13 lease handovers since 11-24, mostly at "8 completions" (HITLD-795 "This repository's policy hands an orchestrator over at 30 percent of its context or 8 completions"). Release to take was usually 3 to 10 min, sometimes 35 to 46 min, and once 5.3 h after a handover for "asked". [Certain] At about 5 min each, that is around an hour of dispatch stall over the week. [Likely]
- **Budget pauses:** 11-25 02:50 to 03:35 (45 min, "no reading yet: claude-weekly has no usage reading"), 11-28 03:24 to 03:31 and 05:00 to 05:02. [Certain] The 45-minute pause came from a missing usage snapshot, not from an exhausted budget. [Certain]

## 4. Owner and permission-gate waits

- **Last report to the owner's go:** median 20 min, mean 164, p90 616, so 19% of active time, and much more of the idle time. [Certain for the figures] The owner gives the go ahead of the presentation in 22 of 23 cases, so the queue's own presentation step is not where the wait is. [Certain]
- **Approval to merged:** median 5 min, p90 28, mean 25 (with idle stretches included). [Certain]
- **Permission gate, typed go:** HITLD-1203 "The committed allow rules for the merge commands did not stop the permission denial in an orchestrator session with the store attached, and a go sent by another session is denied" (proposed, Consumer live/rc.2, owner-held) records three denied merge passes on 2026-11-30. The owner approved PRs 759 and 760 at 05:29Z (merge/pull-requests.json `approved_ahead`), the passes were denied until the owner typed "go" in the orchestrator at 05:52Z, and 759 merged at 05:56Z. [Certain] That cost 27 minutes on one batch, plus a trip into the orchestrator session for the owner. [Certain] The earlier gaps between approval and merge (p90 28 min) may include similar denials, but no event records a denial. [Guessing]
- **Questions the owner answers:** latency cannot be measured. Asked and answered are written together (0 min apart on all 58 pairs). [Certain]

## 5. GitHub issues on speed, waiting, cost and throughput (arobison/human-in-the-lead)

130 issues, 118 open. The owner's other repositories are **not reachable** from this session. [Certain]

| # | State | Title (short) | Gist | Tracker |
|---|---|---|---|---|
| 604 | open | Merge gates wait behind executors' heavy jobs | Finished branches waited hours; about half of a 41-min gate run was waiting for machine load; timing tests failed under load and were rerun | HITLD-1011, HITLD-1052 |
| 677 | open | Dispatch refill keeps starting new work while approved branches pile up | Items finish faster than they reach main; each merge sends every waiting branch round again | HITLD-1046 (done), HITLD-1068, HITLD-559, HITLD-1011 |
| 735 | open | Ship a merge practice for busy projects | Replayed trains, item-keyed approvals, merge on green, a docs-only lane | HITLD-1160 |
| 740 | closed | Merge trains were slow | Flaky tests, late fast checks and small stacks; make the fixes queue policy | HITLD-1160 |
| 584 | open | Detect a patch chain of fix rounds | Review, fix, review loops of up to 6 rounds, each finding new problems in the last round's code | HITLD-981 |
| 169 | open | A flake fix proves itself without many full-suite runs | Repeated full runs to prove a flake fix waste wall clock | HITLD-290 |
| 342 | open | perf: run status, claims, ready list, ledger tail read too much | Dashboard reads took 8 to 14 s | HITLD-600, HITLD-980 |
| 603 | open | Every store list walks the whole private store | Feedback took 3 to 5 min | HITLD-1010 (done) |
| 636 | closed | Read-only run status blocks for minutes during a merge | Lock contention | |
| 657 | open | Machine lock capacity is ignored | Every heavy step runs one at a time | HITLD-1050 (done) |
| 669 | open | Env lock can't tell measurement from heavy work | A strict load rule stalls progress | |
| 670 | open | SessionStart version-check hook runs for minutes | Startup cost | HITLD-1057 |
| 688, 694 | open | Tracker check and reads slow down as the tracker grows | Cost grows with repository size | |
| 733 | open | work check can walk from the filesystem root for hours | Unbounded walk | |
| 455 | open | Executors die when a print-mode orchestrator ends its turn | Watchdog missed it for over an hour | HITLD-737/738/746/779/780 |
| 752 | open | An executor's finished report can be missed when the watcher lapses | Finished work waited hours unseen | **no item found** |
| 176 | open | Owner mode for starting runs | Run ended and went idle; nobody told the owner | HITLD-291 |
| 295, 297 | open | Off-dispatch merges take two owner decisions; a new presentation voids an approval | Owner round trips | |
| 116, 159, 580 | open | Quota five-hour window; by-hand start refused; waiting-to-merge items offered as ready | Gates that stall dispatch | |
| 428, 734 | open/closed | Quiet-machine holds | Waits for machine load | |

[Certain for the list; the issue-to-item mapping comes from grep for issue numbers in item bodies and is Likely]

### Existing tracker items on the same ground (do not duplicate)

Milestones: HITLD-67 "Consumer live" is the rc.2 gate. HITLD-189 "Fast, reliable CI and a planner that offers the right work", HITLD-405 "The chief of staff tells the owner what is true, briefly and on time", HITLD-404 "A dispatched item reaches main without a hand fix" and HITLD-567 "Work is paced to the plan" are proposed, later milestones. Releases are only recorded for rc.1; rc.2 membership is read from HITLD-67. [Certain]

| Item | Title | State | Milestone |
|---|---|---|---|
| HITLD-1045 | The ledger records how long each dispatch took and how long the owner took to answer, and the ready queue's wall-time path uses them | planned | HITLD-67 Consumer live (rc.2) |
| HITLD-995 | The ready queue ranks work by the nearest release it serves, weighs paths by estimated tokens... | done | HITLD-67 |
| HITLD-1068 | A merged item does not send every other waiting branch back for another round of checks, or the cost is measured and bounded | proposed | HITLD-405 (rc.3 per its notes) |
| HITLD-1069 | One merge run does one clone, install and build, shared by the fast checks and the batch test suite | proposed | HITLD-405 |
| HITLD-1160 | Design the merge practice for busy projects...: replayed trains, item-keyed approvals, merge on green, a docs-only lane | proposed | HITLD-404 |
| HITLD-1011 | Merge gates run ahead of executors' heavy jobs and hold new ones while a gate run is in progress | planned | HITLD-405 |
| HITLD-559 | Heavy steps hold weighted machine capacity; a performance run takes the machine; executor count follows measured headroom | proposed | HITLD-567 |
| HITLD-509 | Explore a target burn rate for the quota gate: appetite, shape and floor, with concurrency set from measured per-executor burn | proposed | HITLD-567 |
| HITLD-1046 | When the owner's awaiting-merge queue is full, the ready queue offers work that does not route to the owner first | done | |
| HITLD-1086 | Executors run fast and affected checks while working and the full suite at most once per round | done | |
| HITLD-1087 | Every test run records its wall clock, and the digest shows full runs per merged change and the suite's trend | proposed | HITLD-189 |
| HITLD-1088 | hitld tests select names the tests a diff affects, or says it cannot | proposed | HITLD-189 |
| HITLD-1089 | An owner-mode rehearsal runs once per full batch, not once per completion | proposed | HITLD-189 |
| HITLD-1090 | With a test report, flake reruns and the base comparison run only the failing tests | proposed | HITLD-189 |
| HITLD-1093 | A periodic full run on main records selection misses and proposes map entries | proposed | HITLD-189 |
| HITLD-315 | Executors run the right tests at the right times: a test cadence that stops wasting wall clock, and a learning loop that tunes... | proposed | HITLD-189 |
| HITLD-131 | Faster checks, in CI and for executors | done | |
| HITLD-981 | A fix round that keeps finding new Important problems in code the last round added stops and escalates to a structural analysis | planned | HITLD-408 |
| HITLD-1076 | A dispatch that reaches its token budget sends its report and frees its slot, and the dispatch budget grows when a review sends the branch back | planned | HITLD-67 |
| HITLD-1203 | The committed allow rules for the merge commands did not stop the permission denial... and a go sent by another session is denied | proposed | HITLD-67 c2 |
| HITLD-254 | Design: the owner's answer in the chief of staff session reaches the orchestrator's permission prompts... | proposed | HITLD-67 |
| HITLD-804 | An orchestrator session is started with permission rules for its owner-authorized commands... | planned | HITLD-67 |
| HITLD-805 | The design says how an owner decision reaches the orchestrator's permission checks | planned | HITLD-67 |
| HITLD-1153 | A pre-approved rule is tied to an owner decision that covers that command... | planned | HITLD-67 |
| HITLD-872 | The chief of staff's merge delegation is scoped, expires, is recorded as delegated, and needs an independent reviewer | done | |
| HITLD-871 | Delegated tracker-only merges serve only item-less publish branches... | done | |
| HITLD-291 | Committing to work is a trust system: a goal under a budget, with rungs the system earns | proposed | HITLD-407 |
| HITLD-543 | A question to the owner is filed as a pending decision before it is asked, and re-asked on resume | proposed | HITLD-405 |
| HITLD-596 | A friction controller: a sensor, a second-sighting rule and a rate rule per class start a scoped curator retrospective | proposed | HITLD-403 |
| HITLD-594 | The retrospective is triggered by friction signals, with a slow safety net | done | |
| HITLD-337 | Flow view measure pairs on the dashboard, from HITLD-152 | done | |
| HITLD-795 | This repository's policy hands an orchestrator over at 30 percent of its context or 8 completions | done | |
| HITLD-1002 | This repository's policy lets up to 8 executors run at once | done | |

I searched for these and found **no item**: review depth by risk, the system continuing through the owner's quiet hours (scheduled wake or standing batch), a ledger event for a refill skip or empty slot, a review or verdict event, and issue 752 (missed executor report). [Likely: grep across work/items for review depth, risk-tiered review, overnight, owner is away, scheduled wake, slot utilisation, and the issue number]

## 6. Recommendations, ranked by expected saving

1. **Keep work moving while the owner is away.** Evidence: 78% of the window and 82% of lead time had nothing running; 17 of 39 PRs crossed a gap; median lead 139 min against median active lead 57; mean 500 against 88. [Certain] Change: before the owner leaves, the CoS proposes a standing batch for the quiet hours (items, a token budget, an end time; HITLD-877's run scope already exists). Executors and independent reviews then keep running, and send-back rounds proceed without the owner. Merges stay owner-held, or are delegated per HITLD-872 for low-risk paths, and are presented as one batch in the morning. A scheduled wake should restart the orchestrator after a handover for "asked" (the 5.3 h gap). Estimated saving: most of the overnight wait for PRs that still need rounds, about a third to a half of mean lead time [Guessing]. Surfaces: dispatch and run scope (policy, owner-held when it widens), merge delegation (merge path, owner-held). Filed: partly (HITLD-291, HITLD-872 done, HITLD-877 done); the quiet-hours standing batch and scheduled wake are **not filed**.

2. **Cut send-back rounds before the PR goes to review.** Evidence: 49% of PRs needed two or more rounds. Those had a median active time of 106 min, against 48 for one round. Each round costs about 11 min of executor work and a median 27 min gap (p90 490). Content and fix commits drove 52% of CI minutes. Up to 2.05 M tokens went into one 6-round PR. [Certain] Change: run the independent review's checklist inside the executor round (a self-review against the review's last ten findings classes), set review depth by risk (a docs or skill-text change gets a light pass; core, guard or merge-path changes get the full review), and escalate patch chains (HITLD-981). Saving: if rounds fall from a mean of 2.0 to 1.4, about 25 to 35 active minutes per PR and about a quarter of CI minutes [Likely]. Surfaces: execute and review skills (not owner-held). Review depth on owner paths is owner-held. Filed: HITLD-981 (planned), HITLD-1076 (planned); review depth by risk is **not filed**.

3. **Make the owner's go reach the merge pass without a typed message in the orchestrator.** Evidence: the 759/760 batch waited 27 min through three denied passes (HITLD-1203). Approval to merge has p90 28 min; last report to go has median 20 min. [Certain] Saving: 10 to 30 min per merge batch, and the owner stops switching sessions [Likely]. Surfaces: permission and guard, owner-held. Filed: HITLD-1203, HITLD-254, HITLD-804, HITLD-805, HITLD-1153, all in rc.2.

4. **Stop re-checking branches when main moved outside a check's inputs, and batch the merge passes.** Evidence: GitHub does not require up-to-date branches (strict=false). The queue still made 26 up-to-date merges on 39 PRs, and these plus executor main merges are 22% of CI runtime. Each pass sits on the critical path between go and merge (median 5 to 7 min, p90 28 to 54). [Certain] Change: per HITLD-1068's widened note, reuse a passing result when main moved only outside the check's declared inputs (`work/` moves rerun only `tracker`). Present and merge approved branches as one train (HITLD-1160), and share one clone and install per merge run (HITLD-1069). Saving: about 2.5 CI minutes per PR, and 5 to 20 min of merge-pass latency per PR in busy batches [Likely]. Surfaces: the merge path, owner-held. Filed: HITLD-1068, HITLD-1160, HITLD-1069 (all proposed, outside rc.2).

5. **Fill the executor slots that are already allowed, and find out why they sit empty.** Evidence: cap 8, mean 1.74 when busy, 13% of capacity used in the hours the system ran. [Certain] Change: log a `refill-skipped` ledger event with its reason (no ready item, owner queue full, overlap hold, budget, orchestrator not polling), then act on the main cause. Saving: unknown until it is measured. If the cause is the orchestrator and not the ready queue, throughput could double or more [Guessing]. Surfaces: dispatch and ledger (not owner-held; changing the cap is policy, owner-held). Filed: partly (HITLD-559, HITLD-509, HITLD-1046 done); the skip event is **not filed**.

6. **Fix the instrumentation so velocity can be measured at all.** Evidence: `duration_ms` is null on 220 of 220 reports, `tokens` is present on 47 of 220, there is no review event and no "ready for owner" event, and decision asked/answered times are 0 min apart. [Certain] Change: HITLD-1045 (planned, rc.2) for dispatch spans and owner latency; HITLD-543 (proposed) so a question is filed when it is asked; add `review-started`/`review-verdict` and `ready-for-owner` events. Saving: indirect, it is the prerequisite for item 8. Surfaces: ledger schema (an interface change, so probably owner-held). Filed: HITLD-1045, HITLD-543; the review and ready events are **not filed**.

7. **Reduce orchestrator churn.** Evidence: 13 handovers in 6 days, usually 3 to 10 min of dispatch stall each, sometimes 35 to 46 min. [Certain] Change: hand over on measured context (the context-measured event exists) rather than the 8-completion count, or keep the 8 but pre-warm the successor. Saving: about an hour a week [Likely]. Surfaces: policy (HITLD-795 is a policy value, owner-held). Filed: HITLD-795/796 (done; the knob exists).

8. **Small test-cadence gains.** Evidence: a full local check takes 135 to 193 s once per round, and a second run followed in 4 of 14 reports; CI tests take 3 min on the critical path. [Certain] Change: HITLD-1088 (affected-test selection) and HITLD-1087 (record wall clock). Saving: 1 to 3 min per round [Likely]. This is the least valuable lever. Filed: yes (HITLD-189 milestone).

9. **Avoid budget pauses with no usage reading.** Evidence: 45 min lost on 11-25 because no snapshot existed. [Certain] Change: read the snapshot automatically, or carry the last reading forward with a bound. Filed: partly (HITLD-164 done; issue 116).

## 7. Design sketch: a velocity feedback loop inside hitld

**Signals.** All of these are ledger events, append-only and derived per item and per run:

- Phase spans: dispatched, started, reported, review-started, review-verdict (pass or send-back, plus finding classes), ready-for-owner, owner-go (with source: typed, relayed or delegated), merge-pass-started/ended (with CI run ids and cause: first, fix, up-to-date), merged.
- System state: slot occupancy samples, or better, start and stop events plus `refill-skipped{reason}`; `paused`/`resumed`; lease handovers; permission-denied{command}.
- Test cost: each check's wall clock and whether it was full, fast or affected (HITLD-1087), and CI runs per merged PR.
- Owner availability: quiet hours from the person file (HITLD-84), so idle time can be labelled "owner away" and kept apart from "system stuck".

**Derived measures** (`hitld ledger velocity`, shown in the digest and dashboard flow view, HITLD-337):

- Median and p90 lead time, and active lead time.
- Share of time per phase.
- Send-back rate and mean rounds, by risk class and by area.
- Owner latency (ready to go), during and outside quiet hours.
- Slot utilisation in active hours.
- CI runs per PR, and the share of re-runs avoidable under each merge flow.
- Throughput: merged code PRs per active hour.

**Knobs, and who may turn them.**

- *hitld may change these by itself*, inside bounds the owner set once in policy: the executor count between a floor and the policy cap, from measured slot use and usage headroom (HITLD-559, HITLD-509); test cadence for executors (fast, affected or full by the measured selection-miss rate); merge-pass batching inside the queue (wait up to N minutes to group approved branches); handover timing within the context bounds; reminders and the order of the owner's queue. Each change is a ledger event with its evidence and is reversible by `hitld rights reverse` (as with "calls made without asking" in the digest).
- *hitld must propose these to the owner* as a decision item, with the numbers: the policy cap itself; review depth by risk class (whether a class gets a lighter review); merge delegation scope; skipping re-checks on main moves (merge path); quiet-hours standing batches; any guard, permission or CI-required-check change. These are owner-held surfaces.

**How it avoids tuning on noise.**

- Act only on a minimum sample: at least 15 merged PRs in the class, and at least two separate runs or days (the second-sighting rule of HITLD-596).
- Compare medians and p90s, never means; leave out the system-idle stretches; and use a change threshold (for example 20% and outside the bootstrap interval of the last two windows) before moving a knob.
- Change one knob per window and record it with a hold-out period, so its effect can be attributed. Keep each change in a bounded step (for example ±2 executors) and roll it back automatically if lead time or send-back rate gets worse in the next window.
- A friction class (HITLD-595/596) that recurs starts a scoped curator retrospective rather than a direct knob change.
- Every adjustment, and every proposal not taken, is shown in the digest with its evidence. The owner sees what the loop did and why, and can reverse it.

## Method notes

- System idle means no event of any kind (ledger, commit, PR open or merge, workflow run) for more than 90 minutes. An agent thinking for over 90 minutes without writing anything would be counted as idle. Executor spans have a median of 10 min, so this is rare [Likely].
- "Owner's go" is the owner-message time in the merge-approved notes (23 PRs), otherwise the approval time.
- Scripts and raw data: /tmp/claude-0/-home-user/8fe92694-bd69-59aa-8eeb-50859645b02d/scratchpad/analyze.py, analyze2.py, analyze3.py and the data/ folder in the same scratchpad.
