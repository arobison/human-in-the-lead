// The chief of staff's delegated merge approvals (HITLD-872): scoped to the areas and end date the
// owner set in merge.pull_request.delegated_approvals, never a guard, policy, rights, skill or
// design-rule file, only with an independent reviewer's verdict; the squash keeps the owner's
// sign-off as their standing certification of origin and adds Approved-by, Delegated-by and
// Reviewed-by; and the owner's clean run and latency count only the owner's own approvals.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ownerStamps } from '../lib/digest/parts.mjs';
import { delegationRefusal, NEVER_DELEGATED } from '../lib/merge/delegation.mjs';
import { fakeGitHub } from '../lib/merge/github.mjs';
import { approvalSummary } from '../lib/merge/owner.mjs';
import { PULL_STATE_KEY, pullTrustEvents, readPullState } from '../lib/merge/pull-request.mjs';

const POLICY = {
  rights: {
    areas: [
      { name: 'src', paths: ['src/**'] },
      { name: 'tracker', paths: ['work/**'] },
      { name: 'skills', paths: ['skills/**'] },
    ],
  },
  merge: {
    pull_request: {
      delegated_approvals: [
        { decision: 'HITLD-855', areas: ['src', 'tracker'], until: '2026-12-31' },
      ],
    },
  },
};

/** @param {Record<string, any>} [o] */
const refusal = (o = {}) =>
  delegationRefusal({
    policy: POLICY,
    decision: 'HITLD-855',
    changed: ['src/calc.js', 'work/items/W-1.md'],
    builtBy: 'D-1',
    approvedBy: 'cos-session',
    reviewedBy: 'reviewer-1',
    verdict: 'approve',
    now: new Date('2026-12-01T12:00:00Z'),
    ...o,
  });

test('a delegated approval holds only inside the scope the owner set, with an independent approving review', () => {
  assert.equal(refusal(), null, 'inside its areas, before its end date, reviewed');
  assert.equal(refusal({ now: new Date('2026-12-31T23:59:00Z') })?.code, undefined, 'its last day');
  assert.equal(refusal({ now: new Date('2027-01-01T00:00:00Z') })?.code, 'delegation-expired');
  assert.equal(refusal({ decision: 'HITLD-9' })?.code, 'no-delegation');
  assert.equal(refusal({ reviewedBy: '' })?.code, 'needs-review');
  assert.equal(refusal({ reviewedBy: 'D-1' })?.code, 'review-not-independent', 'the builder');
  assert.equal(refusal({ reviewedBy: 'cos-session' })?.code, 'review-not-independent');
  assert.equal(refusal({ verdict: 'changes' })?.code, 'review-not-approved');
  const outside = refusal({ changed: ['src/calc.js', 'scripts/x.mjs'] });
  assert.equal(outside?.code, 'waits-for-owner');
  assert.deepEqual(outside?.files, ['scripts/x.mjs']);
  assert.equal(refusal({ changed: [] })?.code, 'waits-for-owner');
});

test('no delegation covers guard, policy, rights, skill or design-rule files, whatever its areas', () => {
  const everywhere = {
    ...POLICY,
    merge: {
      pull_request: {
        delegated_approvals: [
          {
            decision: 'HITLD-855',
            areas: ['src', 'skills', 'tracker', 'unassigned'],
            until: '2026-12-31',
          },
        ],
      },
    },
  };
  for (const f of [
    'core/lib/guard/classification.mjs',
    'plugins/human-in-the-lead/core/lib/guard/private-terms.mjs',
    'plugins/human-in-the-lead/hooks/hooks.json',
    '.human-in-the-lead/policy.json',
    'schemas/policy/merge.schema.json',
    'core/lib/policy/policy.mjs',
    'core/lib/rights/flow.mjs',
    'skills/chief-of-staff/SKILL.md',
    'plugins/human-in-the-lead/skills/execute/SKILL.md',
    'agents/reviewer.md',
    'templates/AGENTS.contract.md',
    'docs/design/0001-human-in-the-lead/14-integration.md',
    // Public schemas, the command line and the agent contract.
    'schemas/item.schema.json',
    'core/lib/cli/commands/orchestrator.mjs',
    'core/lib/contract/report.mjs',
    // The merge path, this check included, and CI.
    'core/lib/merge/delegation.mjs',
    'plugins/human-in-the-lead/core/lib/merge/pull-request.mjs',
    'core/lib/dco/check.mjs',
    'core/lib/security/scan.mjs',
    '.github/workflows/ci.yml',
    'scripts/codeql-scan.mjs',
    // The release path.
    'core/lib/release/make.mjs',
    'core/bin/release-check.mjs',
    'packaging/npm/package.json',
    // Credentials, secrets and the store.
    'core/lib/env/secrets.mjs',
    'core/lib/env/keychain.mjs',
    'core/lib/forge/check.mjs',
    'core/lib/store/sealed.mjs',
    'plugins/human-in-the-lead/core/lib/store/store.mjs',
    // The settings that install the guard hook.
    '.claude/settings.json',
    '.claude/settings.local.json',
    // The package scripts CI runs, and the dependencies they install.
    'package.json',
    'package-lock.json',
    'plugins/human-in-the-lead/package.json',
    // The plugin build, its manifests and its launcher.
    'core/lib/packaging/build.mjs',
    'plugins/human-in-the-lead/core/lib/packaging/build.mjs',
    '.claude-plugin/marketplace.json',
    'plugins/human-in-the-lead/.claude-plugin/plugin.json',
    'plugins/human-in-the-lead/bin/hitld',
    // The harness adapter, which holds the harness credential and launches sessions.
    'core/harness/claude-code/credential.mjs',
    'core/harness/claude-code/launch.mjs',
    'plugins/human-in-the-lead/core/harness/claude-code/credential.mjs',
    // The send gate, the only code that sends anything off the machine.
    'core/lib/sendgate/gate.mjs',
    'plugins/human-in-the-lead/core/lib/sendgate/gate.mjs',
  ]) {
    const r = refusal({ policy: everywhere, changed: ['src/calc.js', f] });
    assert.equal(r?.code, 'waits-for-owner', f);
    assert.deepEqual(r?.files, [f]);
  }
  assert.ok(NEVER_DELEGATED.includes('.human-in-the-lead/**'));
  // The project's own public interface is never delegated either, even inside the areas.
  const api = { ...everywhere, merge: { ...everywhere.merge, public_globs: ['src/api/**'] } };
  const r = refusal({ policy: api, changed: ['src/calc.js', 'src/api/index.js'] });
  assert.equal(r?.code, 'waits-for-owner');
  assert.deepEqual(r?.files, ['src/api/index.js']);
  assert.equal(refusal({ policy: api }), null, 'the rest of src still is');
  // A built plugin's copy of a public file counts too.
  const copy = refusal({
    policy: api,
    changed: ['src/calc.js', 'plugins/human-in-the-lead/src/api/index.js'],
  });
  assert.equal(copy?.code, 'waits-for-owner');
  assert.deepEqual(copy?.files, ['plugins/human-in-the-lead/src/api/index.js']);
});

test('no delegation covers what decides whether the checks pass, or the installer', () => {
  const everywhere = {
    ...POLICY,
    rights: { areas: [...POLICY.rights.areas, { name: 'all', paths: ['**'] }] },
    merge: {
      pull_request: {
        delegated_approvals: [
          { decision: 'HITLD-855', areas: ['src', 'tracker', 'all'], until: '2026-12-31' },
        ],
      },
    },
  };
  /** @type {Record<string, string[]>} */
  const categories = {
    'the test runner, its helpers and the skips CI expects': [
      'core/test/run.mjs',
      'core/test/expected-skips.json',
      'plugins/human-in-the-lead/core/test/run.mjs',
      'core/test/helpers/isolated-home.mjs',
      'core/test/helpers/skips-reporter.mjs',
      'plugins/human-in-the-lead/core/test/helpers/isolated-home.mjs',
    ],
    'the typecheck and format settings': [
      'tsconfig.json',
      'plugins/human-in-the-lead/tsconfig.build.json',
      '.prettierrc.json',
      '.prettierignore',
      'prettier.config.mjs',
      'src/nested/prettier.config.mjs',
      'plugins/human-in-the-lead/prettier.config.cjs',
      '.editorconfig',
      'src/nested/.editorconfig',
      'plugins/human-in-the-lead/.editorconfig',
    ],
    'the eval gate and its baselines': [
      'evals/baselines/offline-0123abcd.json',
      'plugins/human-in-the-lead/evals/baselines/offline-0123abcd.json',
      'core/lib/eval/gate.mjs',
      'plugins/human-in-the-lead/core/lib/eval/gate.mjs',
    ],
    'the installer, which writes git hooks and .claude/settings.json': [
      'core/lib/install/install.mjs',
      'core/lib/install/drift.mjs',
      'plugins/human-in-the-lead/core/lib/install/upgrade.mjs',
    ],
  };
  for (const [category, files] of Object.entries(categories)) {
    for (const f of files) {
      const r = refusal({ policy: everywhere, changed: ['src/calc.js', f] });
      assert.equal(r?.code, 'waits-for-owner', `${category}: ${f}`);
      assert.deepEqual(r?.files, [f], `${category}: ${f}`);
    }
  }
  // The rest of the eval code and the tests themselves stay delegable inside the areas.
  for (const f of [
    'core/lib/eval/offline.mjs',
    'core/test/merge-delegation.test.mjs',
    'core/test/fixtures/sample.json',
  ]) {
    assert.equal(refusal({ policy: everywhere, changed: ['src/calc.js', f] }), null, f);
  }
});

test("the owner's approval figures count only the owner's own approvals (HITLD-1096)", () => {
  const policy = { rights: POLICY.rights };
  /** @param {string} item @param {Record<string, any>} [d] */
  const merged = (item, d = {}) => ({
    item,
    branch: `hitld/${item}`,
    number: 1,
    url: '',
    commit: `c-${item}`,
    signed_off: true,
    changed: ['src/calc.js'],
    approval: {
      at: '2026-12-01T00:01:00Z',
      presented_at: '2026-12-01T00:00:00Z',
      as_presented: true,
      ...d,
    },
    delegated_by: null,
  });
  const delegated = {
    approved_by: 'chief-of-staff',
    delegated_by: 'HITLD-855',
    reviewed_by: 'r-1',
  };
  const trust = pullTrustEvents([merged('W-1'), merged('W-2', delegated), merged('W-3')], policy);
  const w2 = trust.find((e) => e.subject === 'W-2');
  assert.equal(w2?.decider, 'chief-of-staff');
  assert.match(String(w2?.note), /approved under HITLD-855, reviewed by r-1/);
  const s = approvalSummary(trust).src;
  assert.equal(s.approvals, 2, 'only the owner approved W-1 and W-3');
  assert.equal(s.clean_run, 2);
  assert.equal(s.delegated_approvals, 1);
  assert.equal(s.median_latency_ms, 60000);
  // A revert of the delegated one starts the run again.
  const back = [...trust, { kind: 'merge-reverted', area: 'src', subject: 'W-2' }];
  assert.equal(approvalSummary(back).src.clean_run, 0);
});

test("the digest's share: the owner's answers that took the recommendation within a minute", () => {
  /** @param {Record<string, any>} e */
  const answered = (e) => ({
    kind: 'answered',
    area: 'x',
    decider: 'owner',
    at: '2026-12-01T00:00:00Z',
    ...e,
  });
  const events = [
    answered({ took_recommendation: true, latency_ms: 30_000 }),
    answered({ took_recommendation: true, latency_ms: 90_000 }),
    answered({ took_recommendation: false, latency_ms: 10_000 }),
    answered({ took_recommendation: true, latency_ms: 5_000, decider: 'chief-of-staff' }),
    answered({ took_recommendation: true }),
    answered({ took_recommendation: true, latency_ms: 1, at: '2026-11-01T00:00:00Z' }),
  ];
  assert.deepEqual(ownerStamps(events, '2026-11-15T00:00:00Z', undefined), {
    answers: 3,
    quick_and_agreeing: 1,
    quick_seconds: 60,
  });
});

const ID = {
  GIT_AUTHOR_NAME: 'Agent',
  GIT_AUTHOR_EMAIL: 'agent@example.com',
  GIT_COMMITTER_NAME: 'Agent',
  GIT_COMMITTER_EMAIL: 'agent@example.com',
};
/** @param {string} cwd @param {...string} args */
const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, ...ID } }).trim();
/** @param {string} root @param {Record<string, string>} files */
function put(root, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

test('the chief of staff approves a presented pull request under the delegation; the squash carries the trailers and the record names the acting role', async () => {
  const { main } = await import('../lib/cli/main.mjs');
  const { makeConsumer, item, report, STATUS_INPUT } = await import('./orchestrator-fixture.mjs');
  const { recordStatusLine } = await import('../harness/claude-code/statusline.mjs');
  const { openStore } = await import('../lib/store/store.mjs');
  const { readLedger } = await import('../lib/ledger/ledger.mjs');
  const { readTrustEvents } = await import('../lib/rights/trust.mjs');
  const c = makeConsumer({
    policy: {
      rights: { areas: POLICY.rights.areas },
      merge: {
        mode: 'owner',
        via: 'pull-request',
        pull_request: {
          checks: ['test'],
          delegated_approvals: [
            { decision: 'HITLD-855', areas: ['src', 'tracker'], until: '2999-12-31' },
          ],
        },
        full_suite: ['node --test "test/*.test.js"'],
      },
    },
  });
  try {
    const remote = join(c.base, 'remote.git');
    git(c.base, 'init', '-q', '--bare', '-b', 'main', remote);
    git(c.root, 'remote', 'add', 'origin', remote);
    git(c.root, 'push', '-q', 'origin', 'main');
    const github = fakeGitHub({ remote, checks: () => [{ name: 'test', state: 'success' }] });
    /** @param {string[]} argv @param {Record<string, string>} [env] */
    const hitld = async (argv, env = {}) => {
      let out = '';
      const exit = await main(argv, {
        out: (t) => (out += t),
        err: () => {},
        cwd: c.root,
        env: { ...c.env, ...env },
        github: () => github,
      });
      return { exit, result: JSON.parse(out) };
    };
    recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
    assert.equal((await hitld(['run', 'start'])).exit, 0);
    const start = await hitld(['dispatch', 'start', 'W-1']);
    assert.equal(start.exit, 0, JSON.stringify(start.result));
    const dispatch = start.result.dispatch;
    await hitld(['dispatch', 'handle', '--dispatch', dispatch, '--harness-ref', 'agent-1']);
    const branch = start.result.branch;
    git(c.root, 'switch', '-q', '-c', branch);
    put(c.root, {
      'work/items/W-1-add-numbers.md': item({
        id: 'W-1',
        title: 'Add numbers',
        kind: 'work',
        state: 'done',
        touches: ['src/calc.js'],
      }),
      'src/calc.js': 'export const add = (a, b) => a + b;\nexport const sub = (a, b) => a - b;\n',
    });
    git(c.root, 'add', '-A');
    git(
      c.root,
      'commit',
      '-q',
      '-m',
      'W-1',
      '-m',
      `Work-Item: W-1\nDispatch: ${dispatch}\nAgent-Role: executor`,
    );
    const sha = git(c.root, 'rev-parse', 'HEAD');
    git(c.root, 'push', '-q', 'origin', branch);
    git(c.root, 'switch', '-q', 'main');
    const note = join(c.base, 'note.txt');
    writeFileSync(note, report({ item: 'W-1', sha, branch }));
    const done = await hitld([
      'dispatch',
      'complete',
      '--dispatch',
      dispatch,
      '--report-file',
      note,
    ]);
    assert.equal(done.result.queued_to_merge, branch);
    const first = await hitld(['merge']);
    assert.equal(first.exit, 0, JSON.stringify(first.result));
    assert.deepEqual(first.result.merged, []);

    const cos = { HITLD_ROLE: 'chief-of-staff' };
    const OWNER = 'Owner Person <owner@example.com>';
    const sign = ['--signoff', OWNER];
    const approve = (/** @type {string[]} */ ...args) =>
      hitld(['merge', 'approve', '--only', branch, ...args], cos);
    const review = ['--reviewed-by', 'reviewer-1', '--review-verdict', 'approve'];
    // Another role, no review, the builder as reviewer, a delegation policy does not hold: refused.
    const executor = await hitld(
      ['merge', 'approve', '--only', branch, ...sign, '--delegated-by', 'HITLD-855', ...review],
      { HITLD_ROLE: 'orchestrator' },
    );
    assert.equal(executor.result.error, 'not-permitted', JSON.stringify(executor.result));
    assert.equal(
      (await approve(...sign, '--delegated-by', 'HITLD-855')).result.error,
      'needs-review',
    );
    // No sign-off of the owner's recorded yet: a delegated approval has none to carry.
    const unsigned = await approve(...sign, '--delegated-by', 'HITLD-855', ...review);
    assert.equal(unsigned.result.error, 'no-signoff', JSON.stringify(unsigned.result));
    // The owner's own earlier approval recorded their sign-off.
    const store = openStore(join(c.data, 'human-in-the-lead', 'orch-fixture'));
    store.write(PULL_STATE_KEY, JSON.stringify({ ...readPullState(store), owner_signoff: OWNER }));
    const other = await approve(
      '--signoff',
      'Someone Else <else@example.com>',
      '--delegated-by',
      'HITLD-855',
      ...review,
    );
    assert.equal(other.result.error, 'signoff-mismatch', JSON.stringify(other.result));
    const own = await approve(
      '--delegated-by',
      'HITLD-855',
      '--reviewed-by',
      dispatch,
      '--review-verdict',
      'approve',
    );
    assert.equal(own.result.error, 'review-not-independent', JSON.stringify(own.result));
    assert.equal(
      (await approve(...sign, '--delegated-by', 'HITLD-9', ...review)).result.error,
      'no-delegation',
    );
    assert.equal((await approve(...sign, '--reviewed-by', 'reviewer-1')).result.error, 'usage');

    // With no --signoff, it carries the owner's recorded one.
    const ok = await approve('--delegated-by', 'HITLD-855', ...review);
    assert.equal(ok.exit, 0, JSON.stringify(ok.result));
    assert.deepEqual(ok.result.approved, [branch]);

    const merged = await hitld(['merge']);
    assert.equal(merged.exit, 0, JSON.stringify(merged.result));
    assert.deepEqual(merged.result.merged, ['W-1']);
    const message = git(remote, 'log', '-1', '--format=%B', 'main');
    for (const line of [
      'Signed-off-by: Owner Person <owner@example.com>',
      'Approved-by: chief-of-staff',
      'Delegated-by: HITLD-855',
      'Reviewed-by: reviewer-1',
    ]) {
      assert.match(message, new RegExp(`^${line}$`, 'm'), `${line} in ${message}`);
    }
    const approvals = readLedger(store).events.filter((e) => e.event === 'merge-approved');
    assert.equal(approvals.length, 1);
    assert.equal(approvals[0].role, 'chief-of-staff');
    assert.equal(approvals[0].decision, 'HITLD-855');
    assert.match(String(approvals[0].notes), /not by the owner.*reviewed by reviewer-1/);
    const trust = readTrustEvents(store).filter((e) => e.kind === 'merge-approval');
    assert.ok(trust.length > 0);
    assert.ok(trust.every((e) => e.decider === 'chief-of-staff'));
    assert.deepEqual(
      Object.values(approvalSummary(trust)).map((a) => [
        a.approvals,
        a.clean_run,
        a.delegated_approvals,
      ]),
      trust.map(() => [0, 0, 1]),
    );
  } finally {
    rmSync(c.base, { recursive: true, force: true });
  }
});
