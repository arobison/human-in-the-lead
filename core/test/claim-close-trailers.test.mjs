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
