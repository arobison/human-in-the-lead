# Contributing

The project is not ready for outside code contributions until the milestone "One signal end to end" is done (see the [README](README.md#contributing)). This file is for the sessions and people building it.

## Setup

Node.js 22.13 or later (for the built-in `node:sqlite`). No build step: the core is plain JavaScript (ES modules) with JSDoc types.

```bash
npm ci                 # dev dependencies only: TypeScript (type checking), Prettier, Node types
npm test               # node:test, no test framework
npm run typecheck      # tsc --noEmit over core/
npm run format         # Prettier; npm run format:check to check only
npm run spelling       # lists British spellings in tracked text files
npm run check          # typecheck, format check and tests: the gate before a merge, which CI runs
npm run check:fast     # while you work: typecheck, format check of changed files, tests of touched areas
node core/bin/hitld.mjs --help
```

`npm test` gives each test file a fresh home and an isolated environment (`core/test/helpers/isolated-home.mjs`): a person file, a machine file, a git config or an `HITLD_*` variable on your machine cannot change a result, and a test that reaches your real home fails. It ends with the slowest test files. `npm run check:fast -- --list` prints which tests it would run and why, and `all` when it cannot narrow them.

`npm run check` is the gate before a merge, not before every push or report: CI runs it on each pull request and the merge queue runs the merge checks again. The cadence, as the brief, the executor contract and the execute skill give it: While you work, run the fast checks and the tests your diff touches. Run the full check at most once per dispatch round, after your last code change, and only when the fast check's selection says all or unknown or a Done-when line names the full check; CI and the merge run it again. A passing fast check whose selection is all already ran every test: with the whole format check, it is that one full run, and you do not run the full check on top. Item writers never name the full check in a Done when; a Done-when line that names it is met by your one full run at the end, and it is not a reason to run it more often. Under evidence, give each check you ran and its wall clock. Here the fast check is `npm run check:fast`, whose `--list` prints the selection and `all`, and the full check is `npm run check`. An item's Done when names the merge checks (for example "the merge checks pass"), not `npm run check`; `hitld work check` warns on an item filed from 2026-11-30 whose Done when names it (rule `full-check-done-when`).

## CI

`.github/workflows/ci.yml` runs the typecheck, format check, tests and offline evals as parallel jobs, the tracker check, and `check`, which passes only when all of them did; `dco` and `public` beside them. A pull request that changes only `work/` skips the code checks inside their jobs, which still report success, so required checks never wait on a job that did not run. `.github/workflows/codeql.yml` analyzes every pull request that changes code or a workflow and every push to main, and skips the analysis the same way for a pull request that changes only `work/`, `docs/` or other text (`scripts/ci-changes.mjs` decides both from the diff).

The CodeQL workflow is the advanced setup, which GitHub accepts only while the default setup is off: Repository → Settings → Code security → Code scanning → CodeQL analysis → the "…" menu → Switch to advanced, then close the generated workflow without committing it (this one is already there). Required checks are set in Settings → Rules (or Branches): name the jobs (`check`, `dco`, `public`, `Analyze (actions)`, `Analyze (javascript-typescript)`), not the code scanning result `CodeQL`, which a text-only pull request never gets.

## The merge scanner

This repository's merge queue runs CodeQL ([design 10.5](docs/design/0001-human-in-the-lead/10-security.md#105-security-in-done-when)), declared in `.human-in-the-lead/policy.json` under `merge.scanners`. The queue runs `scripts/codeql-scan.mjs` from the primary checkout (`$HITLD_PRIMARY_ROOT`), never a branch's copy. The script refuses to run until the pinned CLI is installed. On the merge machine:

```bash
curl -fLO https://github.com/github/codeql-action/releases/download/codeql-bundle-v2.27.4/codeql-bundle-linux64.tar.gz
echo '89ed56c8ec6bfccef6a0d2e7fe86da0469ca24b4db08b88016ec134b942c17a4  codeql-bundle-linux64.tar.gz' | sha256sum -c
mkdir -p ~/.cache/hitld-codeql/v2.27.4
tar -xzf codeql-bundle-linux64.tar.gz -C ~/.cache/hitld-codeql/v2.27.4
export HITLD_CODEQL_PATH=~/.cache/hitld-codeql/v2.27.4/codeql/codeql   # in the shell that runs hitld merge
```

The checksum is the one the release publishes (`codeql-bundle-linux64.tar.gz.checksum.txt`). The bundle holds its own query packs and needs no network to scan. Raising the version changes `scripts/codeql-scan.mjs`, this section and the baseline: the new version's first run on main extends it. The CodeQL license allows this use because the repository is open source on GitHub.com; it does not cover private code.

## Rules

- **No third-party runtime dependencies** ([design part 16.1](docs/design/0001-human-in-the-lead/16-packaging.md#161-this-repositorys-layout)). Only Node built-ins in `core/`. Dev dependencies are allowed and pinned to exact versions.
- **The core never calls a harness** ([part 15](docs/design/0001-human-in-the-lead/15-architecture.md)). Harness code lives under `core/harness/<id>/`; core tests use the fake adapter.
- **Data never runs code.** Schemas reject unknown keys and refuse keys that name code to run. A new schema goes in `schemas/`; a new `policy.json` section goes in `schemas/policy/`, with a `default` and a `description` for every setting.
- **Every data file carries `schema_version`.** Raising a version follows [part 16.5](docs/design/0001-human-in-the-lead/16-packaging.md#165-releases-and-compatibility).
- **One command table.** A new `hitld` command is an entry in the piece's file under `core/lib/cli/commands/`, with its arguments declared, so the MCP server can be generated from the same table.
- **Writing.** American English in prose, messages and names: enroll, judgment, license, behavior, labeled, -ize. `npm run spelling` (`core/bin/spelling-check.mjs`) lists British forms. It is not a gate: run it before a pull request that adds prose; the curator's pass (HITLD-132) runs it too. Plain, precise wording. No time estimates. Nothing about a consuming project's confidential details.
- **Push your own branch only.** Agents push their branch, never main, and never force-push. Agents open no pull request to main; the owner opens it or merges the branch.

## Giving feedback

You do not need a problem to file feedback; something that worked well is useful too.

- **Issue forms.** Open an issue and pick a form: bug, friction, idea or design comment, worked well, or experience report. Blank issues are off. Leave out anything confidential.
- **`hitld feedback`** records feedback about HITLd from inside a consuming project's session, with its context, in that project's private store (`hitld feedback list`, `drop` and `render` work on the records). `hitld feedback publish` files a generalized version, with the same fields as the forms, only after the person approves it; the record itself never leaves the machine.

Details: [design 18.4](docs/design/0001-human-in-the-lead/18-self-improvement.md#184-giving-feedback).

## Sign-off

Contributions carry a `Signed-off-by` line under the [Developer Certificate of Origin](https://developercertificate.org/) (design [part 22, Q20](docs/design/0001-human-in-the-lead/22-open-questions.md#q20-dco-or-cla-for-inbound-contributions-blocks-outside-contributors-also-applies-to-this-repository)).

**How to sign off.** Add the line with `git commit -s`, which appends `Signed-off-by: Your Name <you@example.com>` using your git name and email. Sign off every commit in a pull request. To fix commits already made, run `git commit --amend -s` for the last one, or `git rebase --signoff <base>` for several, and push the branch again.

**Squash merges only.** The repository allows squash merges and nothing else, so each pull request lands on main as one commit, and that commit needs a person's `Signed-off-by` (the main check below).

**Outside contributors** keep their own sign-offs: each of their commits carries its author's line, and the person who merges signs off the squash commit by putting their `Signed-off-by:` line in its message on GitHub.

**Agent pull requests.** A commit an agent made carries `Agent-Role:` or `Dispatch:` trailers and no sign-off: an agent never adds a `Signed-off-by`. The squash commit carries the owner's `Signed-off-by`. On an agent squash, and on every squash made by delegation, that line is the owner's standing certification that the output of their sessions is submitted under the project license (decision HITLD-1095). It certifies origin; it does not say the owner reviewed the change. Approval is recorded apart from it, in its own trailers. When the owner approved the merge themselves, their approval is the merge. A squash made by delegation adds `Delegated-by:` naming the owner's decision that delegated it (HITLD-159 for tracker-only pull requests, HITLD-855 for code the chief of staff approves) and, when an agent approved it in the owner's place, `Approved-by:` naming the acting role and `Reviewed-by:` naming the independent reviewer whose verdict it rests on. What the line meant on earlier squashes: [the history note under Q20](docs/design/0001-human-in-the-lead/22-open-questions.md#q20-dco-or-cla-for-inbound-contributions-blocks-outside-contributors-also-applies-to-this-repository).

**The CI check** (`core/bin/dco-check.mjs`):

- On a pull request, a commit by a person must carry a `Signed-off-by` that matches its author's email. An agent commit is accepted without one. Merge commits on the branch (main merged in) are exempt. A failure names the commit and the fix.
- On a push to main, each pushed commit must carry a `Signed-off-by` from a person, not an agent address such as `noreply@anthropic.com`. A merge commit made by the merge button is exempt.

The owner signs off the first public commit.

Credit for adapted patches uses `Co-Authored-By:` with the contributor's forge noreply address, unless they ask for another.

## Releases

A release goes through a release pull request ([design 16.5, Release mechanics](docs/design/0001-human-in-the-lead/16-packaging.md#release-mechanics)). Making one is the owner's decision.

This repository releases one package, `main`, declared in `policy.json` `release.packages` with the tag template `v{version}` (HITLD-752), so its tags stay `v0.1.0-rc.1` and onward. Until it is declared, `release propose` refuses with `no-packages`: once, in the owner's own turn, run `npm run surface` (it writes `release/surface.txt`, the interface `release propose` diffs between releases), commit it, then `hitld release migrate --surface release/surface.txt` to see the plan and the same with `--apply` to make it. The migration declares `main` and moves `work/releases/v0.1.0-rc.1.md` to `work/releases/main/0.1.0-rc.1.md`; no tag changes. From then on, every change to the public interface runs `npm run surface` again in the same commit (a test refuses a stale file).

1. In the owner's own turn, in the main session: `hitld release propose` to see the version, then `hitld release make --branch release/<tag>` (add `--pre rc` for a release candidate). It writes `work/releases/main/<version>.md` on that new branch and tags nothing.
2. The orchestrator pushes the branch and opens a pull request to main, with the title and body `release make` returned.
3. The owner reviews it and squash-merges it with their `Signed-off-by:` line in the commit message. That merge is the release decision.
4. The release workflow starts on that push to main, checks the record (`core/bin/release-check.mjs`), checks that the `release` environment has a required reviewer, that administrators cannot bypass it, and that it takes deployments from `main` only (`scripts/release-environment.mjs`), and waits: approve it from the run's page (Actions → Release → the run → Review deployments → check `release` → Approve and deploy). It then tags the squash commit, builds, attests provenance and drafts the GitHub release.
5. The owner publishes the draft (Releases → the draft → Edit → Publish release).

The release item for a version is the work item whose `release` key is that version (`release: 0.1.0-rc.1`); it needs every item and milestone the release waits for. `release make` and the check refuse while any of them is not done or dropped. The check also refuses a record whose tag exists, whose version is not the one `release propose` gives at the merged commit's parent, or that did not arrive through a pull request. A release at a version above the proposal (`--version`) is tagged by hand: `hitld release make` on main at a terminal, then `git push origin main <tag>`; the same workflow drafts it on the tag push.

### Repository settings for releases

The owner applies these on github.com; each works from a phone browser. On a phone, the Settings tab may be behind the `…` at the end of the repository's tab bar.

**1. A tag ruleset on `v*`.** Repository → Settings → Rules → Rulesets → New ruleset → New tag ruleset.

- Ruleset name: `release tags`. Enforcement status: Active.
- Target tags: Add target → Include by pattern → `v*` → Add inclusion pattern.
- Bypass list: Add bypass. If the list offers **GitHub Actions** (under apps), check it, choose Add selected, and leave it on Always allow. Add no role: the Actions token is not a user, so a role such as Repository admin does not let it through.
- Rules: check **Restrict updates** and **Restrict deletions**, and keep Block force pushes. Check **Restrict creations** only if GitHub Actions is on the bypass list. Without that bypass, Restrict creations also refuses the workflow's own tag push, at the step "Tag the commit and push the tag", and nothing is drafted; without Restrict creations, only people with write access (the owner) can create a `v*` tag, and no one can move or delete one.
- Create.

With Restrict creations on, a tag pushed by hand is refused too, so the by-hand path needs the person on the bypass list as well.

**2. Immutable releases.** Repository → Settings → General → Releases → check **Enable release immutability**. A draft stays editable, so the workflow can draft the release and attach its files; once the owner publishes it, its files and its tag can no longer change or be deleted, and the tag name cannot be reused. It applies to releases published after it is turned on.

**3. The `release` environment.** Repository → Settings → Environments → New environment → Name `release` → Configure environment.

- Deployment protection rules: check **Required reviewers**, add the owner, leave **Prevent self-review** unchecked (one maintainer approves their own release), uncheck **Allow administrators to bypass configured protection rules**, then Save protection rules.
- Deployment branches and tags: choose **Selected branches and tags** → Add deployment branch or tag rule → Ref type Branch, name pattern `main` → Add rule. Add no other rule.

The run refuses without these settings: before the `release` job starts, the `record` job reads the environment and its deployment branch rules through the GitHub API and fails the run when `release` is missing, has no required reviewer, lets administrators bypass its rules, takes deployments from anything but the branch `main` (no rule, protected branches, a pattern such as `ma*`, a tag rule, or a second rule), or cannot be read, naming each problem and how to fix it. GitHub creates a missing environment with no rules the first time a job uses it, and such a job runs at once, so this check is what makes the approval a gate. To fix a refused run, change the settings as above, then re-run the failed jobs from the run's page.

Only the workflow's `release` job uses the environment. The by-hand `tagged` job runs on a tag push and does not, so the `main`-only rule does not stop it.
