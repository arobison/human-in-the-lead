# Audit of the first run's done items against their evidence (2026-11-22)

One line per done item: `item|letter|evidence`. E = a test or a run found, P = partial, N = none (text only), C = mixed. The letters were inferred from the rows when this file was kept. The follow-up is the item that files the 13 rows that are not E.

```
741|E|core/test/install-hooks.test.mjs:99-228; core/lib/install/install.mjs:71-89
743|E|core/test/env.test.mjs:2180,2214,2255; core/lib/env/include.mjs:273
148|P|core/test/settings-store.test.mjs:101-257; item's own "As built" limit
258|E|commit a2fce63: core/test/settings.test.mjs (+111), core/lib/settings/files.mjs
142|E|core/test/store-reach.test.mjs:45-146; skills/orchestrate/SKILL.md:74
149|E|core/test/quota.test.mjs:776-871
795|E|.human-in-the-lead/policy.json:145-146; `config explain` run in the copy
798|E|.human-in-the-lead/policy.json:152-153; `config explain` shows "over project 5"
799|E|schemas/policy/quota.schema.json:12; skills/orchestrate/SKILL.md:64
151|E|core/test/quota.test.mjs:342; core/lib/quota/quota.mjs:38 (guide text not read line by line)
60|C|core/lib/cli/commands/store.mjs:12-30; core/test/store-sync.test.mjs:82-627
763|E|core/test/store-sync.test.mjs:530,548,569
74|E|core/test/ledger-writers.test.mjs:99,304
742|N|README.md:198-204; docs/guide/README.md:18-25 (no test of the text)
758|N|docs/design/0001-human-in-the-lead/03-data-model.md, 16-packaging.md (grep only)
759|E|core/test/release-packages.test.mjs:209-527
133|E|core/test/merge-pull-request.test.mjs:167-353
150|E|core/test/merge-pull-request.test.mjs:664-1112; .human-in-the-lead/policy.json:7-45
777|E|core/test/merge-pull-request.test.mjs:512,560,589
766|N|skills/chief-of-staff/SKILL.md:94-96 (text only)
153|E|core/test/orchestrator.test.mjs:260,901-996
147|E|core/test/report-chain.test.mjs:79,110,172
746|E|core/test/durable-executor.test.mjs:56,144,178
780|E|core/test/reconcile.test.mjs:127-188,236
737|E|core/test/watchdog.test.mjs:1073,1181
739|E|core/test/interactive-follow-up.test.mjs:92,199
748|E|core/test/orchestrator.test.mjs:846
280|E|core/test/contract.test.mjs:174; commit 47e39b6
141|E|core/test/executor-permissions.test.mjs:54-179
130|E|core/test/disk.test.mjs:56-241; core/test/cleanup.test.mjs:38
136|E|core/test/touches.test.mjs:37-222
778|N|templates/AGENTS.contract.md:29; core/lib/dispatch/brief.mjs:146 (sentence is in the generated brief, not in the skill file)
764|E|templates/AGENTS.contract.md:35; core/lib/dispatch/brief.mjs:144; core/test/orchestrator.test.mjs:83
765|N|skills/execute/SKILL.md:28; skills/orchestrate/SKILL.md:107 (text only)
740|E|core/test/orchestrator.test.mjs:601-617
781|P|core/test/executor-checkout.test.mjs:66-129; item's own section "Do the hooks run in a cloud executor session?"
793|E|core/test/executor-checkout.test.mjs:203,303
62|C|core/test/tracker-milestones.test.mjs:711-853; core/lib/tracker/files/tracker.mjs:1006; work/views/ (no milestones.md)
152|C|core/test/dashboard.test.mjs:107-518; core/lib/quota/report.mjs:990-994
691|E|core/test/dashboard.test.mjs:565-649
692|E|core/test/views.test.mjs:168-441
729|E|core/test/ui.test.mjs:174-400; .github/workflows/ci.yml:95-114
732|E|commit 85fd7ee (tracker-only by scope)
46|E|core/test/feedback.test.mjs:72-347; evals/scenarios/feedback/
47|P|core/test/feedback-publish.test.mjs:269,415; skills/orchestrate/SKILL.md:212
144|E|core/test/watchdog.test.mjs:759,812; evals/scenarios/rights/operational-call-is-logged-not-asked.scenario.json
738|P|front matter `answer: B`; body "## Answer / Open."
124|E|core/test/orchestrator.test.mjs:1061-1084; core/lib/run/lease.mjs:46-66
125|E|core/test/work-publish.test.mjs:58,382,419,482
131|P|.github/workflows/ci.yml:17-187; item Notes (CI "after" is an estimate)
132|E|core/test/tracker-sweep.test.mjs:41; evals/scenarios/tracker/stale-item-sweep.scenario.json; skills/curate/SKILL.md
255|E|commit b786144: core/test/tracker-files.test.mjs (+40)
256|E|commit 2708148: core/test/contract.test.mjs (three HITLD-256 tests)
261|E|commit e77be29: core/test/tracker-files.test.mjs, tracker-git.test.mjs
767|E|core/test/tracker-constraint-links.test.mjs:111-260
789|E|`npm run spelling` in the copy: no hits
796|E|core/test/handover.test.mjs:285,302,345; skills/chief-of-staff/SKILL.md:65
134|E|core/test/rights-record.test.mjs:58-259
135|E|core/test/design-walk.test.mjs:132; evals/scenarios/design/
160|E|core/test/rights-record.test.mjs:320-383
```
