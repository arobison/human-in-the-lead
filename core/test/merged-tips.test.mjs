// A branch whose work reached main by a squash or a replay is merged however git sees it
// (HITLD-1327): the merge records the branch head it took in (`tip`) on its `merged` event, and
// worktree removal, branch deletion and the claims read that record.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { main } from '../lib/cli/main.mjs';
import { openEnv } from '../lib/env/manager.mjs';
import { tearDown } from '../lib/env/teardown.mjs';
import { branchMerged } from '../lib/env/worktree.mjs';
import { appendEvent, readLedger } from '../lib/ledger/ledger.mjs';
import { mergedTips, tipsFor } from '../lib/ledger/merged-tips.mjs';
import { openStore, privateStorePath } from '../lib/store/store.mjs';
import { commitAll, git, isolatedEnv, makeRepo, policyFor, put } from './tracker-fixture.mjs';
import { tempDir } from './helpers/tmp.mjs';

const W4 = 'work/items/W-4-second-step.md';

/** @param {string} root @param {string} ref */
const sha = (root, ref) => git(root, 'rev-parse', ref).trim();

/** @param {string} root @param {string} a @param {string} b */
const isAncestor = (root, a, b) => {
  try {
    git(root, 'merge-base', '--is-ancestor', a, b);
    return true;
  } catch {
    return false;
  }
};

/**
 * Set an item's state in the working tree. @param {string} root @param {string} path
 * @param {string} state
 */
const setState = (root, path, state) => {
  const file = join(root, path);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/^state: .*$/m, `state: ${state}`));
};

/**
 * Squash a branch onto main as one new commit, as the pull-request path's squash merge does.
 * @param {string} root @param {string} branch @returns {string} the main commit
 */
function squash(root, branch) {
  git(root, 'checkout', '-q', 'main');
  git(root, 'merge', '--squash', '-q', branch);
  return commitAll(root, `squash ${branch}`);
}

/**
 * Replay a branch's commits onto main one by one, as the local queue's rebase does.
 * @param {string} root @param {string} branch @returns {string} the main commit
 */
function replay(root, branch) {
  git(root, 'checkout', '-q', 'main');
  for (const c of git(root, 'rev-list', '--reverse', `main..${branch}`)
    .split('\n')
    .filter(Boolean)) {
    git(root, 'cherry-pick', '--allow-empty', c);
  }
  return sha(root, 'main');
}

/** A commit on main the branch does not have, so neither merge is a fast-forward. @param {string} root */
function moveMain(root) {
  git(root, 'checkout', '-q', 'main');
  put(root, { [`src/main-${Date.now()}-${Math.random()}.txt`]: 'main moves on\n' });
  commitAll(root, 'main moves on');
}

test('mergedTips keeps the recorded tips and drops those a later revert of the item undid; tipsFor prefers the head itself', () => {
  const a = 'a'.repeat(40);
  const b = 'b'.repeat(40);
  const c = 'c'.repeat(40);
  const tips = mergedTips([
    { event: 'merged', item: 'W-1', branch: 'x', tip: a, commit: c },
    { event: 'merged', item: 'W-2', branch: 'y', tip: b, commit: c },
    { event: 'merged', item: 'W-3', commit: c },
    { event: 'merged', item: 'W-4', tip: 'not a commit', commit: c },
    { event: 'reverted', item: 'W-2' },
  ]);
  assert.deepEqual(tips, [{ branch: 'x', tip: a, commit: c, item: 'W-1' }]);
  assert.deepEqual(tipsFor(tips, { branch: 'other', sha: a }).exact?.tip, a);
  assert.deepEqual(tipsFor(tips, { branch: 'x', sha: b }), { exact: null, same: tips });
  assert.deepEqual(tipsFor(tips, { branch: 'other', sha: b }), { exact: null, same: [] });
});

test('branchMerged: a squashed or replayed branch is merged by its recorded tip; one that moved since, a reverted merge or a main commit not in main is not', async () => {
  const root = makeRepo();
  for (const name of ['squashed', 'replayed', 'behind', 'moved']) {
    git(root, 'checkout', '-q', '-b', name, 'main');
    put(root, { [`src/${name}.txt`]: `${name}\n` });
    commitAll(root, `${name}: the change`);
  }
  moveMain(root);
  const squashed = squash(root, 'squashed');
  const replayed = replay(root, 'replayed');
  // The pull-request path squashes the head it brought up to date with main; the local branch is
  // one commit behind that head.
  git(root, 'checkout', '-q', '--detach', 'behind');
  put(root, { 'src/behind-more.txt': 'pushed\n' });
  const ahead = commitAll(root, 'behind: brought up to date');
  const aheadMerge = squash(root, ahead);
  const moved = squash(root, 'moved');
  const movedTip = sha(root, 'moved');
  git(root, 'checkout', '-q', 'moved');
  put(root, { 'src/moved-later.txt': 'later work\n' });
  commitAll(root, 'moved: later work');
  git(root, 'checkout', '-q', 'main');

  const events = [
    {
      event: 'merged',
      item: 'W-10',
      branch: 'squashed',
      tip: sha(root, 'squashed'),
      commit: squashed,
    },
    {
      event: 'merged',
      item: 'W-11',
      branch: 'replayed',
      tip: sha(root, 'replayed'),
      commit: replayed,
    },
    { event: 'merged', item: 'W-12', branch: 'behind', tip: ahead, commit: aheadMerge },
    { event: 'merged', item: 'W-13', branch: 'moved', tip: movedTip, commit: moved },
  ];
  const tips = mergedTips(events);
  for (const b of ['squashed', 'replayed', 'behind', 'moved']) {
    assert.equal(isAncestor(root, b, 'main'), false, `git does not see ${b} in main`);
    assert.equal(await branchMerged(root, b, 'main', []), false, `${b} without a record`);
  }
  assert.equal(await branchMerged(root, 'squashed', 'main', tips), true);
  assert.equal(await branchMerged(root, 'replayed', 'main', tips), true);
  assert.equal(await branchMerged(root, 'behind', 'main', tips), true, 'behind the recorded head');
  assert.equal(await branchMerged(root, 'moved', 'main', tips), false, 'work after the merge');
  // A merge the item's revert undid does not count.
  const reverted = mergedTips([...events, { event: 'reverted', item: 'W-10' }]);
  assert.equal(await branchMerged(root, 'squashed', 'main', reverted), false);
  // A recorded main commit that main does not hold (main was put back) does not count.
  git(root, 'branch', 'elsewhere', `${squashed}~1`);
  assert.equal(await branchMerged(root, 'squashed', 'elsewhere', tips), false);
});

/**
 * A repository with its policy, a private store under an isolated home, and the environment
 * manager on both.
 */
function project() {
  const root = makeRepo();
  const dir = join(root, '.human-in-the-lead');
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'policy.json'),
    JSON.stringify({ schema_version: 1, project: { id: 'fixture', key: 'W' } }),
  );
  chmodSync(join(dir, 'policy.json'), 0o644);
  commitAll(root, 'policy');
  const home = isolatedEnv();
  const store = openStore(privateStorePath('fixture', { env: home, repoRoot: root }));
  const env = openEnv({
    repoRoot: root,
    store,
    policy: /** @type {any} */ (policyFor()),
    env: { ...process.env, ...home },
    machineRoot: tempDir('hitld-machine-'),
  });
  return { root, home, store, env };
}

test('teardown removes the worktree of a squashed and of a replayed branch and deletes both branches, by the tip the merge recorded', async () => {
  const p = project();
  /** @type {Record<string, { path: string, branch: string }>} */
  const made = {};
  for (const [holder, itemId] of [
    ['D-1', 'W-4'],
    ['D-2', 'W-6'],
  ]) {
    const { lease } = await p.env.createWorktree({ holder, itemId });
    put(lease.path, { [`src/${itemId}.txt`]: `${itemId}\n` });
    commitAll(lease.path, `${itemId}: the change`);
    made[holder] = lease;
  }
  moveMain(p.root);
  const kept = await tearDown(p.env, { events: [], primary: p.root });
  assert.deepEqual(kept.removed, [], 'nothing merged yet');

  const squashed = squash(p.root, made['D-1'].branch);
  const replayed = replay(p.root, made['D-2'].branch);
  for (const [l, commit, item] of [
    [made['D-1'], squashed, 'W-4'],
    [made['D-2'], replayed, 'W-6'],
  ]) {
    // Without the branch's name, so only the tip can tell (the name alone also counts in teardown).
    appendEvent(/** @type {any} */ (p.store), {
      event: 'merged',
      item: /** @type {string} */ (item),
      commit: /** @type {string} */ (commit),
      tip: sha(p.root, /** @type {any} */ (l).branch),
    });
  }
  const before = await tearDown(p.env, { events: [], primary: p.root });
  assert.deepEqual(before.removed, [], 'git alone still calls both unmerged');

  const torn = await tearDown(p.env, { events: readLedger(p.store).events, primary: p.root });
  assert.deepEqual(torn.failed, []);
  assert.deepEqual(torn.removed.map((x) => [x.holder, x.result]).sort(), [
    ['D-1', 'merged'],
    ['D-2', 'merged'],
  ]);
  for (const l of Object.values(made)) {
    assert.ok(!existsSync(l.path), `${l.path} is removed`);
    assert.equal(
      git(p.root, 'branch', '--list', l.branch).trim(),
      '',
      `${l.branch} is deleted: its work is on main`,
    );
  }
});

test('a release of a squashed branch that gained work after the merge removes the worktree but keeps the branch', async () => {
  const p = project();
  const { lease } = await p.env.createWorktree({ holder: 'D-3', itemId: 'W-4' });
  put(lease.path, { 'src/W-4.txt': 'W-4\n' });
  commitAll(lease.path, 'W-4: the change');
  moveMain(p.root);
  const commit = squash(p.root, lease.branch);
  appendEvent(/** @type {any} */ (p.store), {
    event: 'merged',
    item: 'W-4',
    branch: lease.branch,
    commit,
    tip: sha(p.root, lease.branch),
  });
  put(lease.path, { 'src/W-4-more.txt': 'not merged\n' });
  commitAll(lease.path, 'W-4: more');
  await p.env.releaseHolder({ holder: 'D-3', result: 'merged' });
  assert.ok(!existsSync(lease.path));
  assert.notEqual(git(p.root, 'branch', '--list', lease.branch).trim(), '', 'the branch stays');
});

test('work claims no longer lists a claim on a branch the merge recorded as squashed or replayed; one with work after the merge stays', async () => {
  const p = project();
  /** @param {string} branch @param {string} id @param {string} file */
  const claimed = (branch, id, file) => {
    git(p.root, 'checkout', '-q', '-b', branch, 'main');
    setState(p.root, file, 'in-progress');
    commitAll(p.root, `claim: ${id}`);
    put(p.root, { [`src/${id}.txt`]: `${id}\n` });
    commitAll(p.root, `${id}: the change`);
    git(p.root, 'checkout', '-q', 'main');
  };
  claimed('exec/w-4', 'W-4', W4);
  claimed('exec/w-5', 'W-5', 'work/items/W-5-third-step.md');
  moveMain(p.root);
  /** @returns {Promise<string[]>} */
  const listed = async () => {
    let out = '';
    const exit = await main(['work', 'claims'], {
      out: (t) => (out += t),
      err: () => {},
      cwd: p.root,
      env: { ...p.home },
    });
    assert.equal(exit, 0);
    return JSON.parse(out)
      .claims.flatMap((/** @type {any} */ c) =>
        c.claims.map((/** @type {any} */ x) => `${c.id} ${x.branch}`),
      )
      .sort();
  };
  assert.deepEqual(await listed(), ['W-4 exec/w-4', 'W-5 exec/w-5']);

  // Each merge lands with the item done on main (the queue's close), so main and the branch differ.
  const w4 = sha(p.root, 'exec/w-4');
  const w5 = sha(p.root, 'exec/w-5');
  git(p.root, 'merge', '--squash', '-q', 'exec/w-4');
  setState(p.root, W4, 'done');
  const squashed = commitAll(p.root, 'squash exec/w-4');
  replay(p.root, 'exec/w-5');
  setState(p.root, 'work/items/W-5-third-step.md', 'done');
  const replayed = commitAll(p.root, 'close: W-5');
  assert.deepEqual(await listed(), ['W-4 exec/w-4', 'W-5 exec/w-5'], 'git alone keeps both');

  appendEvent(/** @type {any} */ (p.store), {
    event: 'merged',
    item: 'W-4',
    branch: 'exec/w-4',
    commit: squashed,
    tip: w4,
  });
  appendEvent(/** @type {any} */ (p.store), {
    event: 'merged',
    item: 'W-5',
    branch: 'exec/w-5',
    commit: replayed,
    tip: w5,
  });
  assert.deepEqual(await listed(), []);

  // Work on the branch after the merge is not merged: its claim shows again.
  git(p.root, 'checkout', '-q', 'exec/w-5');
  put(p.root, { 'src/W-5-more.txt': 'more\n' });
  commitAll(p.root, 'W-5: more');
  git(p.root, 'checkout', '-q', 'main');
  assert.deepEqual(await listed(), ['W-5 exec/w-5']);
});
