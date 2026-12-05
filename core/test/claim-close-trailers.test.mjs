// An executor's claim and close commits carry the Work-Item, Dispatch and Agent-Role trailers
// (HITLD-1037), so a pull request opened from them passes the dco check with no amend; a close
// refuses while another commit of the branch lacks them, and the brief says so (HITLD-1001).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkCommits, readCommits } from '../lib/dco/check.mjs';
import { renderBrief } from '../lib/dispatch/brief.mjs';
import { item, makeConsumer } from './orchestrator-fixture.mjs';

const DISPATCH = 'D-01M88NWF6AKKD2D4';
const EXECUTOR = { HITLD_DISPATCH: DISPATCH, HITLD_ROLE: 'executor' };

/** @param {string} root @param {...string} args */
const git = (root, ...args) =>
  spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' }).stdout.trim();

/** A consumer repository with W-9 planned, on the executor's branch. */
function setup() {
  const c = makeConsumer({
    files: {
      'work/items/W-9-change.md': item({
        id: 'W-9',
        title: 'change W-9',
        kind: 'work',
        state: 'planned',
      }),
    },
  });
  git(c.root, 'checkout', '-q', '-b', 'hitld/W-9-change');
  return c;
}

/** The trailer lines of a commit's message. @param {string} root @param {string} rev */
const trailersOf = (root, rev) =>
  git(root, 'log', '-1', '--format=%(trailers:only,unfold)', rev).split('\n').filter(Boolean);

test("work claim under an executor's environment writes Work-Item, Dispatch and Agent-Role", async () => {
  const c = setup();
  const claim = await c.hitld(['work', 'claim', 'W-9', '--dispatch', DISPATCH], { env: EXECUTOR });
  assert.equal(claim.exit, 0, JSON.stringify(claim.result));
  assert.deepEqual(trailersOf(c.root, 'HEAD'), [
    'Work-Item: W-9',
    `Dispatch: ${DISPATCH}`,
    'Agent-Role: executor',
  ]);
});

test("work close under an executor's environment writes them too, after the report", async () => {
  const c = setup();
  const base = git(c.root, 'rev-parse', 'HEAD');
  assert.equal(
    (await c.hitld(['work', 'claim', 'W-9', '--dispatch', DISPATCH], { env: EXECUTOR })).exit,
    0,
  );
  const report = join(c.base, 'report.txt');
  writeFileSync(report, 'item: W-9\nresult: done\n');
  const close = await c.hitld(['work', 'close', 'W-9', '--report-file', report], { env: EXECUTOR });
  assert.equal(close.exit, 0, JSON.stringify(close.result));
  assert.deepEqual(trailersOf(c.root, 'HEAD'), [
    'Work-Item: W-9',
    `Dispatch: ${DISPATCH}`,
    'Agent-Role: executor',
  ]);
  assert.match(git(c.root, 'log', '-1', '--format=%B'), /^close: W-9\n\nitem: W-9\nresult: done\n/);
  // The pull request's commits, the claim and the close, pass the dco check without a sign-off.
  const commits = readCommits(c.root, base, 'HEAD');
  assert.equal(commits.length, 2);
  assert.deepEqual(checkCommits(commits, 'pr').findings, []);
});

test('only the executor role is written: another role, none, or a forged value writes no Agent-Role', async () => {
  for (const env of [
    { HITLD_ROLE: 'orchestrator' },
    { HITLD_ROLE: 'chief-of-staff' },
    { HITLD_ROLE: '' },
    { HITLD_ROLE: 'executor\nSigned-off-by: x <x@x>' },
  ]) {
    const c = setup();
    const claim = await c.hitld(['work', 'claim', 'W-9', '--dispatch', DISPATCH], { env });
    assert.equal(claim.exit, 0, JSON.stringify(claim.result));
    assert.deepEqual(trailersOf(c.root, 'HEAD'), ['Work-Item: W-9', `Dispatch: ${DISPATCH}`]);
  }
});

test('the brief says, in one line, that every commit carries the trailers and a pushed one stays (HITLD-1001)', () => {
  const brief = renderBrief({
    item: { id: 'W-1', title: 'x', path: 'work/items/W-1-x.md' },
    sizing: /** @type {any} */ ({ areas: [], estimate_tokens: 10_000, owner_review: null }),
    dispatch: 'D-1',
    branch: 'hitld/W-1-x',
    policy: { project: { id: 'p' } },
    isolation: 'none',
  });
  const line = brief.split('\n').find((l) => l.startsWith('Every commit you make carries'));
  assert.ok(line, brief);
  assert.match(line, /Work-Item, Dispatch and Agent-Role trailers/);
  assert.match(line, /a pushed commit cannot be fixed by a later one/);
  assert.match(line, /a model trailer is not a model name in prose/);
  assert.ok(
    brief.split('\n').some((l) => /trailers_unchecked.*under deviations/.test(l)),
    brief,
  );
});

test('work close refuses while a branch commit has no Dispatch or Agent-Role trailer, and names it (HITLD-1001)', async () => {
  const c = setup();
  const base = git(c.root, 'rev-parse', 'HEAD');
  assert.equal(
    (await c.hitld(['work', 'claim', 'W-9', '--dispatch', DISPATCH], { env: EXECUTOR })).exit,
    0,
  );
  writeFileSync(join(c.root, 'change.txt'), 'one\n');
  git(c.root, 'add', 'change.txt');
  git(c.root, 'commit', '-q', '--no-verify', '-m', 'Change one thing', '-m', 'Work-Item: W-9');
  const bare = git(c.root, 'rev-parse', 'HEAD');
  const report = join(c.base, 'report.txt');
  writeFileSync(report, 'item: W-9\nresult: done\n');
  const refused = await c.hitld(['work', 'close', 'W-9', '--report-file', report], {
    env: EXECUTOR,
  });
  assert.notEqual(refused.exit, 0);
  const said = JSON.stringify(refused.result);
  assert.match(said, new RegExp(`${bare.slice(0, 12)} Change one thing`));
  assert.match(said, /cannot be fixed by a later commit/);
  // Nothing was closed: the branch head and the item file are as they were.
  assert.equal(git(c.root, 'rev-parse', 'HEAD'), bare);
  assert.equal(git(c.root, 'status', '--porcelain'), '');
  // With the trailers added before the push, the close goes through and the dco check passes.
  git(
    c.root,
    'commit',
    '-q',
    '--amend',
    '--no-edit',
    '--no-verify',
    '--trailer',
    `Dispatch: ${DISPATCH}`,
    '--trailer',
    'Agent-Role: executor',
  );
  const close = await c.hitld(['work', 'close', 'W-9', '--report-file', report], { env: EXECUTOR });
  assert.equal(close.exit, 0, JSON.stringify(close.result));
  assert.deepEqual(checkCommits(readCommits(c.root, base, 'HEAD'), 'pr').findings, []);
});

/**
 * Claim W-9 as the executor, then commit one file with the extra commit arguments given.
 * @param {ReturnType<typeof setup>} c @param {string} name @param {...string} args
 */
async function claimAndCommit(c, name, ...args) {
  assert.equal(
    (await c.hitld(['work', 'claim', 'W-9', '--dispatch', DISPATCH], { env: EXECUTOR })).exit,
    0,
  );
  writeFileSync(join(c.root, `${name}.txt`), `${name}\n`);
  git(c.root, 'add', `${name}.txt`);
  git(c.root, 'commit', '-q', '--no-verify', '-m', `Change ${name}`, ...args);
}

test('the refusal names a sign-off as the other way a commit passes (HITLD-1001)', async () => {
  const c = setup();
  await claimAndCommit(c, 'one');
  const refused = await c.hitld(['work', 'close', 'W-9'], { env: EXECUTOR });
  assert.notEqual(refused.exit, 0);
  assert.match(JSON.stringify(refused.result), /Signed-off-by matching its author/);
});

test('a close under another role is not refused over an untrailered commit (HITLD-1001)', async () => {
  for (const role of ['orchestrator', 'chief-of-staff']) {
    const c = setup();
    await claimAndCommit(c, 'one');
    const close = await c.hitld(['work', 'close', 'W-9'], { env: { HITLD_ROLE: role } });
    assert.equal(close.exit, 0, `${role}: ${JSON.stringify(close.result)}`);
  }
});

test("a person's signed-off commit on the branch passes the executor's close (HITLD-1001)", async () => {
  const c = setup();
  await claimAndCommit(c, 'one', '--signoff');
  const close = await c.hitld(['work', 'close', 'W-9'], { env: EXECUTOR });
  assert.equal(close.exit, 0, JSON.stringify(close.result));
});

test("main merged into the branch passes: the merge commit is exempt and main's commits are not the branch's (HITLD-1001)", async () => {
  const c = setup();
  await claimAndCommit(c, 'one', '--trailer', `Dispatch: ${DISPATCH}`);
  git(c.root, 'checkout', '-q', 'main');
  writeFileSync(join(c.root, 'main.txt'), 'on main\n');
  git(c.root, 'add', 'main.txt');
  git(c.root, 'commit', '-q', '--no-verify', '-m', 'An untrailered commit on main');
  git(c.root, 'checkout', '-q', 'hitld/W-9-change');
  git(c.root, 'merge', '-q', '--no-ff', '--no-edit', 'main');
  assert.equal(git(c.root, 'rev-list', '--count', '--merges', 'main..HEAD'), '1');
  const close = await c.hitld(['work', 'close', 'W-9'], { env: EXECUTOR });
  assert.equal(close.exit, 0, JSON.stringify(close.result));
});

test('with no main ref there is nothing to read the branch against: the close passes, silently (HITLD-1001)', async () => {
  const c = setup();
  await claimAndCommit(c, 'one');
  git(c.root, 'branch', '-q', '-m', 'main', 'trunk');
  const close = await c.hitld(['work', 'close', 'W-9'], { env: EXECUTOR });
  assert.equal(close.exit, 0, JSON.stringify(close.result));
  assert.equal(/** @type {any} */ (close.result).trailers_unchecked, undefined);
});

test('only a remote ref named exactly <remote>/main counts as main, not one like x/main (HITLD-1001)', async () => {
  const c = setup();
  await claimAndCommit(c, 'one');
  // A remote-tracking ref under another branch's path: with no main of its own, the close has
  // nothing to read the branch against, and a ref that only ends in /main must not stand in for it.
  git(c.root, 'remote', 'add', 'origin', c.root);
  git(c.root, 'update-ref', 'refs/remotes/origin/x/main', 'HEAD~1');
  // And one under a name that is no remote here: a glob such as refs/remotes/*/main matches it,
  // and would refuse the untrailered commit above it (HITLD-1148).
  git(c.root, 'update-ref', 'refs/remotes/stale/main', 'HEAD~1');
  git(c.root, 'branch', '-q', '-m', 'main', 'trunk');
  const close = await c.hitld(['work', 'close', 'W-9'], { env: EXECUTOR });
  assert.equal(close.exit, 0, JSON.stringify(close.result));
});

test("a shallow clone whose fork point is not fetched: main's commits are not refused, and the output says the trailers were not checked (HITLD-1001)", async () => {
  const c = setup();
  await claimAndCommit(c, 'one', '--trailer', `Dispatch: ${DISPATCH}`);
  // main moves on by more than the clone's depth, so neither history reaches the fork point.
  git(c.root, 'checkout', '-q', 'main');
  for (const n of [1, 2, 3, 4]) {
    writeFileSync(join(c.root, `main-${n}.txt`), `${n}\n`);
    git(c.root, 'add', `main-${n}.txt`);
    git(c.root, 'commit', '-q', '--no-verify', '-m', `Main ${n}`);
  }
  git(c.root, 'checkout', '-q', 'hitld/W-9-change');
  const shallow = join(c.base, 'shallow');
  git(
    c.base,
    'clone',
    '-q',
    '--depth',
    '3',
    '--no-single-branch',
    '--branch',
    'hitld/W-9-change',
    `file://${c.root}`,
    shallow,
  );
  assert.equal(git(shallow, 'rev-parse', '--is-shallow-repository'), 'true');
  git(shallow, 'config', 'user.name', 'Fixture');
  git(shallow, 'config', 'user.email', 'fixture@example.invalid');
  assert.equal(git(shallow, 'merge-base', 'HEAD', 'origin/main'), '');
  const close = await c.hitld(['work', 'close', 'W-9'], { cwd: shallow, env: EXECUTOR });
  assert.equal(close.exit, 0, JSON.stringify(close.result));
  assert.match(
    String(/** @type {any} */ (close.result).trailers_unchecked),
    /not checked for the Dispatch and Agent-Role trailers/,
  );
  assert.match(String(/** @type {any} */ (close.result).message), /under deviations/);
});

/**
 * Commit one file on the branch checked out, with no trailers.
 * @param {string} root @param {string} name
 */
function commitBare(root, name) {
  writeFileSync(join(root, `${name}.txt`), `${name}\n`);
  git(root, 'add', `${name}.txt`);
  git(root, 'commit', '-q', '--no-verify', '-m', name);
}

test("a shallow clone of a branch that merged main from several commits back: the walk reaches the shallow boundary, so main's commits are not refused and the output says so (HITLD-1148)", async () => {
  const c = setup();
  assert.equal(
    (await c.hitld(['work', 'claim', 'W-9', '--dispatch', DISPATCH], { env: EXECUTOR })).exit,
    0,
  );
  // main takes four untrailered commits; the branch merges the fourth; main moves on by three.
  git(c.root, 'checkout', '-q', 'main');
  for (const n of [1, 2, 3, 4]) commitBare(c.root, `Main ${n}`);
  git(c.root, 'checkout', '-q', 'hitld/W-9-change');
  git(c.root, 'merge', '-q', '--no-ff', '--no-edit', 'main');
  writeFileSync(join(c.root, 'one.txt'), 'one\n');
  git(c.root, 'add', 'one.txt');
  git(
    c.root,
    'commit',
    '-q',
    '--no-verify',
    '-m',
    'Change one',
    '--trailer',
    `Dispatch: ${DISPATCH}`,
  );
  git(c.root, 'checkout', '-q', 'main');
  for (const n of [5, 6, 7]) commitBare(c.root, `Main ${n}`);
  git(c.root, 'checkout', '-q', 'hitld/W-9-change');
  const shallow = join(c.base, 'shallow');
  git(
    c.base,
    'clone',
    '-q',
    '--depth',
    '5',
    '--no-single-branch',
    '--branch',
    'hitld/W-9-change',
    `file://${c.root}`,
    shallow,
  );
  assert.equal(git(shallow, 'rev-parse', '--is-shallow-repository'), 'true');
  git(shallow, 'config', 'user.name', 'Fixture');
  git(shallow, 'config', 'user.email', 'fixture@example.invalid');
  // The branch still shares a commit with main, yet its walk lists main's own first commit.
  assert.notEqual(git(shallow, 'merge-base', 'HEAD', 'origin/main'), '');
  assert.match(git(shallow, 'log', '--format=%s', 'HEAD', '--not', 'origin/main'), /^fixture$/m);
  const close = await c.hitld(['work', 'close', 'W-9'], { cwd: shallow, env: EXECUTOR });
  assert.equal(close.exit, 0, JSON.stringify(close.result));
  const result = /** @type {any} */ (close.result);
  assert.match(String(result.trailers_unchecked), /has no parent in this shallow clone/);
  assert.match(String(result.message), /W-9 is closed, but .* under deviations in your report/);
  // The full history checks the same branch, and passes with nothing unchecked.
  const full = await c.hitld(['work', 'close', 'W-9'], { env: EXECUTOR });
  assert.equal(full.exit, 0, JSON.stringify(full.result));
  assert.equal(/** @type {any} */ (full.result).trailers_unchecked, undefined);
  assert.equal(/** @type {any} */ (full.result).message, undefined);
});
