// HITLD-1077: every writer of the pull-request queue's state file (merge/pull-requests.json) takes
// a short lock, reads the file again, applies only its own change and writes it back. The queue
// pass applies its result per branch at write time, so an approval recorded while it ran is kept;
// the lock is not the long-held merge-queue lock; and a pass never drops an approval for a branch
// it does not own. HITLD-1142: a pass whose write times out after a merge records the merge and
// presents nothing.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquireLock } from '../lib/env/locks.mjs';
import { fakeGitHub } from '../lib/merge/github.mjs';
import {
  PULL_STATE_KEY,
  PULL_STATE_LOCK,
  applyPassResult,
  approveAhead,
  approvePulls,
  emptyPullState,
  readPullState,
  updatePullState,
} from '../lib/merge/pull-request.mjs';
import { readLedger } from '../lib/ledger/ledger.mjs';
import { MACHINE_LOCAL } from '../lib/store/git.mjs';
import { openStore, privateStorePath } from '../lib/store/store.mjs';
import { main } from '../lib/cli/main.mjs';
import { recordStatusLine } from '../harness/claude-code/statusline.mjs';
import { STATUS_INPUT, item, makeConsumer, report } from './orchestrator-fixture.mjs';
import { tempDir } from './helpers/tmp.mjs';

const LIB = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib');
const OWNER = 'Owner Person <owner@example.com>';
const AT = '2026-11-29T08:00:00.000Z';
/** @param {string} c */
const SHA = (c) => c.repeat(40);

/** @param {string} cwd @param {...string} args */
const git = (cwd, ...args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  }).trim();

/** @param {string} root @param {Record<string, string>} files */
function put(root, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

/** An approval recorded ahead, as approveAhead records it. @param {number} number */
const ahead = (number, head = SHA('e')) => ({
  number,
  head,
  signed_off_by: OWNER,
  at: AT,
  by: 'chief-of-staff',
  as_presented: true,
});

/** @param {string} dir @returns {Generator<string>} */
function* sources(dir) {
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, d.name);
    if (d.isDirectory()) yield* sources(path);
    else if (d.name.endsWith('.mjs')) yield path;
  }
}

test('the state file is written in one place: updatePullState, under the short lock', () => {
  const writes = [];
  for (const path of sources(LIB)) {
    const text = readFileSync(path, 'utf8');
    for (const m of text.matchAll(/\.write\(\s*PULL_STATE_KEY/g)) {
      const before = text.slice(0, m.index);
      const fn = [...before.matchAll(/export function (\w+)/g)].pop()?.[1];
      writes.push(`${relative(LIB, path)}:${fn}`);
    }
    if (!path.endsWith('pull-request.mjs')) {
      assert.doesNotMatch(text, /merge\/pull-requests\.json/, relative(LIB, path));
    }
  }
  assert.deepEqual(writes, [join('merge', 'pull-request.mjs') + ':updatePullState']);
  // The lock sits on a machine-local path of the store, never beside the synced state file.
  assert.ok(MACHINE_LOCAL.some((p) => p.endsWith('/') && PULL_STATE_LOCK.startsWith(p)));
});

test('updatePullState reads the state again and applies one change; a refusal or false writes nothing', () => {
  const root = tempDir('hitld-pull-state-');
  try {
    const store = openStore(root);
    // A writer that read the state earlier still keeps a change made since.
    const stale = readPullState(store);
    updatePullState(store, (s) => {
      s.approved_ahead = { ...s.approved_ahead, 'hitld/W-1': ahead(1) };
    });
    assert.equal(stale.approved_ahead, undefined);
    updatePullState(store, (s) => {
      s.owner_signoff = OWNER;
    });
    const both = readPullState(store);
    assert.ok(both.approved_ahead?.['hitld/W-1']);
    assert.equal(both.owner_signoff, OWNER);
    const text = store.read(PULL_STATE_KEY);
    assert.equal(
      updatePullState(store, (s) => {
        s.owner_signoff = 'Someone Else <x@example.com>';
        return false;
      }),
      false,
    );
    assert.throws(
      () =>
        updatePullState(store, (s) => {
          s.owner_signoff = 'Someone Else <x@example.com>';
          throw new Error('refused');
        }),
      /refused/,
    );
    assert.equal(store.read(PULL_STATE_KEY), text);
    // The lock went with the refusal: the next writer takes it at once.
    updatePullState(store, () => {}, { timeoutMs: 200 });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the short lock is its own: the merge-queue lock never stands in front of it; a live holder of it is waited for, a dead one taken over', async () => {
  const base = tempDir('hitld-pull-lock-');
  const store = openStore(join(base, 'store'));
  const ctx = { machineRoot: join(base, 'machine'), repoRoot: join(base, 'repo') };
  const queue = await acquireLock(ctx, {
    resource: 'merge-queue',
    holder: 'merge-queue.test',
    wait: false,
    autoRenew: false,
  });
  assert.equal(queue.acquired, true);
  /** @type {import('node:child_process').ChildProcess | null} */
  let child = null;
  try {
    // While a pass holds the merge-queue lock, an approval is written without waiting for it.
    const started = Date.now();
    updatePullState(
      store,
      (s) => {
        s.approved_ahead = { 'hitld/W-1': ahead(1) };
      },
      { timeoutMs: 500 },
    );
    assert.ok(Date.now() - started < 500);
    // Another live process holding the short lock is waited for: the write is never made around it.
    child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' });
    const dir = join(store.root, PULL_STATE_LOCK);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'owner'), `${child.pid}\n`);
    assert.throws(
      () =>
        updatePullState(
          store,
          (s) => {
            s.owner_signoff = OWNER;
          },
          { timeoutMs: 300 },
        ),
      /timed out waiting for the lock/,
    );
    assert.equal(readPullState(store).owner_signoff, null);
    // Once that holder is gone, its lock is taken over.
    const gone = new Promise((r) => child?.once('exit', r));
    child.kill('SIGKILL');
    await gone;
    child = null;
    updatePullState(
      store,
      (s) => {
        s.owner_signoff = OWNER;
      },
      { timeoutMs: 2000 },
    );
    assert.equal(readPullState(store).owner_signoff, OWNER);
  } finally {
    child?.kill('SIGKILL');
    if (queue.acquired) queue.handle.release();
    rmSync(base, { recursive: true, force: true });
  }
});

/** @param {string} branch @param {number} number @param {string} head */
const branchState = (branch, number, head, more = {}) => ({
  item: branch.replace('hitld/', ''),
  number,
  url: `u${number}`,
  head,
  since: 's',
  updates: [],
  ...more,
});
/** @param {string} branch @param {number} number @param {string} head */
const shownAs = (branch, number, head) => ({
  item: branch.replace('hitld/', ''),
  branch,
  number,
  url: `u${number}`,
  head,
  changed: ['src/a.js'],
  checks: ['test'],
});

test('applyPassResult: an approval recorded while the pass ran survives it; the pass changes only what it changed', () => {
  const approval = {
    number: 1,
    head: SHA('a'),
    signed_off_by: OWNER,
    at: AT,
    by: 'chief-of-staff',
    presented_at: 'then',
    as_presented: true,
  };
  /** @type {import('../lib/merge/pull-request.mjs').PullQueueState} */
  const prior = {
    ...emptyPullState(),
    branches: {
      'hitld/W-1': branchState('hitld/W-1', 1, SHA('a')),
      'hitld/W-2': branchState('hitld/W-2', 2, SHA('b')),
    },
    presented: { at: 'then', branches: [shownAs('hitld/W-1', 1, SHA('a'))] },
  };
  // While the pass ran: the owner approved W-1 as presented, and W-3 ahead; a sign-off is known.
  const fresh = structuredClone(prior);
  fresh.branches['hitld/W-1'].approval = approval;
  fresh.approved_ahead = { 'hitld/W-3': ahead(3) };
  fresh.owner_signoff = OWNER;
  // The pass did not see them: it presented W-1 again, with its checks restarted, and W-2 is new.
  const next = structuredClone(prior);
  next.branches['hitld/W-1'].since = 'now';
  next.branches['hitld/W-2'].head = SHA('c');
  next.presented = {
    at: 'now',
    branches: [shownAs('hitld/W-1', 1, SHA('a')), shownAs('hitld/W-2', 2, SHA('c'))],
  };
  next.approved_ahead = {};
  const out = applyPassResult(fresh, prior, next, {
    worked: new Set(['hitld/W-1', 'hitld/W-2']),
    done: new Set(),
  });
  assert.deepEqual(out.branches['hitld/W-1'], { ...next.branches['hitld/W-1'], approval });
  assert.equal(out.branches['hitld/W-2'].head, SHA('c'));
  assert.deepEqual(out.approved_ahead, { 'hitld/W-3': ahead(3) });
  assert.equal(out.owner_signoff, OWNER);
  assert.equal(out.presented?.at, 'now');

  // The pass used the approval (merged W-1) or sent the branch back: its approvals go with it,
  // one recorded ahead meanwhile too.
  const fresh2 = structuredClone(fresh);
  fresh2.approved_ahead = { 'hitld/W-1': ahead(1), 'hitld/W-3': ahead(3) };
  const merged = structuredClone(prior);
  delete merged.branches['hitld/W-1'];
  merged.presented = null;
  const out2 = applyPassResult(fresh2, prior, merged, {
    worked: new Set(['hitld/W-1']),
    done: new Set(['hitld/W-1']),
  });
  assert.equal(out2.branches['hitld/W-1'], undefined);
  assert.deepEqual(Object.keys(out2.approved_ahead ?? {}), ['hitld/W-3']);
  assert.equal(out2.presented, null);
});

test('applyPassResult: a pass never drops an approval ahead for a branch it does not own, and one --tracker-only used meanwhile stays used', () => {
  /** @type {import('../lib/merge/pull-request.mjs').PullQueueState} */
  const prior = {
    ...emptyPullState(),
    approved_ahead: { 'tracker/notes': ahead(7), 'hitld/W-4': ahead(4), 'tracker/used': ahead(8) },
  };
  // A pass with nothing waiting that dropped every approval ahead it read.
  const next = { ...emptyPullState(), approved_ahead: {} };
  const fresh = structuredClone(prior);
  // --tracker-only merged tracker/used meanwhile, with the owner's yes it found there.
  delete fresh.approved_ahead?.['tracker/used'];
  const out = applyPassResult(fresh, prior, next, {
    worked: new Set(),
    done: new Set(),
    owns: (b) => b.startsWith('hitld/'),
  });
  assert.deepEqual(Object.keys(out.approved_ahead ?? {}), ['tracker/notes']);
});

/**
 * A consumer in owner mode with merge.via pull-request, one dispatch's branch queued to merge, and
 * a GitHub whose lookups and checks run `during` first: another session's write while a command or
 * a pass runs.
 */
async function queued() {
  const c = makeConsumer({
    policy: {
      merge: {
        mode: 'owner',
        via: 'pull-request',
        pull_request: { checks: ['test'] },
        full_suite: ['node --test "test/*.test.js"'],
      },
    },
  });
  const remote = join(c.base, 'remote.git');
  git(c.base, 'init', '-q', '--bare', '-b', 'main', remote);
  git(c.root, 'remote', 'add', 'origin', remote);
  git(c.root, 'push', '-q', 'origin', 'main');
  const github = fakeGitHub({ remote, checks: () => [{ name: 'test', state: 'success' }] });
  /** @type {{ findPull: () => void, checks: () => void }} */
  const during = { findPull: () => {}, checks: () => {} };
  const gh = {
    ...github,
    /** @type {typeof github.findPull} */
    findPull: (branch, base) => {
      during.findPull();
      return github.findPull(branch, base);
    },
    /** @type {typeof github.checks} */
    checks: (sha) => {
      during.checks();
      return github.checks(sha);
    },
  };
  /** @param {string[]} argv */
  const hitld = async (argv) => {
    let out = '';
    const exit = await main(argv, {
      out: (t) => (out += t),
      err: () => {},
      cwd: c.root,
      env: c.env,
      github: () => gh,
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
  const done = await hitld(['dispatch', 'complete', '--dispatch', dispatch, '--report-file', note]);
  assert.equal(done.result.queued_to_merge, branch);
  // An item-less publish branch with its own open pull request: not the queue's.
  git(c.root, 'switch', '-q', '-c', 'tracker/notes');
  put(c.root, { 'work/notes.md': 'notes\n' });
  git(c.root, 'add', '-A');
  git(c.root, 'commit', '-q', '-m', 'notes');
  git(c.root, 'push', '-q', 'origin', 'tracker/notes');
  git(c.root, 'switch', '-q', 'main');
  const notes = github.createPull({ head: 'tracker/notes', base: 'main', title: 'n', body: '' });
  const store = openStore(privateStorePath('orch-fixture', { env: c.env, repoRoot: c.root }));
  return { c, remote, github, during, hitld, branch, sha, notes, store };
}

/**
 * Once, on the next call: another session's write of the queue's state, through the short lock.
 * It may not wait: a writer that held the lock across a GitHub call or a pass would make it time
 * out.
 * @param {import('../lib/store/store.mjs').PrivateStore} store
 * @param {(s: import('../lib/merge/pull-request.mjs').PullQueueState) => void} change
 */
const onceWrite = (store, change) => {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    updatePullState(store, change, { timeoutMs: 1000 });
  };
};

test('the queue pass: an approval recorded while it runs survives it and merges on the next pass; an approval ahead for a publish branch is never dropped', async () => {
  const q = await queued();
  try {
    const shown = await q.hitld(['merge']);
    assert.equal(shown.exit, 0, JSON.stringify(shown.result));
    assert.deepEqual(
      shown.result.presented.map((/** @type {any} */ b) => b.branch),
      [q.branch],
    );
    const head = q.github.findPull(q.branch, 'main')?.head ?? '';
    // While the next pass waits on checks: the owner approves what was presented, and the
    // publish branch's pull request ahead.
    q.during.checks = onceWrite(q.store, (s) => {
      const r = approvePulls({
        state: s,
        all: true,
        signedOffBy: OWNER,
        by: 'chief-of-staff',
        at: AT,
        heads: () => head,
      });
      assert.equal(r.refused, null);
      approveAhead({
        state: s,
        branch: 'tracker/notes',
        head: q.github.findPull('tracker/notes', 'main')?.head ?? '',
        pull: q.github.findPull('tracker/notes', 'main'),
        signedOffBy: OWNER,
        by: 'chief-of-staff',
        at: AT,
      });
    });
    const again = await q.hitld(['merge']);
    assert.equal(again.exit, 0, JSON.stringify(again.result));
    // That pass did not see the approval, so it presented the branch again; the approval stands.
    assert.deepEqual(again.result.merged, []);
    const kept = readPullState(q.store);
    assert.equal(kept.branches[q.branch]?.approval?.head, head);
    assert.equal(kept.owner_signoff, OWNER);
    assert.ok(kept.approved_ahead?.['tracker/notes']);

    const merged = await q.hitld(['merge']);
    assert.equal(merged.exit, 0, JSON.stringify(merged.result));
    assert.deepEqual(merged.result.merged, ['W-1']);
    assert.match(git(q.remote, 'log', '-1', '--format=%B', 'main'), /^Signed-off-by: Owner/m);
    // Nothing of the queue's waits; the publish branch's approval is --tracker-only's to use.
    assert.equal((await q.hitld(['merge'])).result.message, 'nothing is waiting to merge');
    const after = readPullState(q.store);
    assert.equal(after.branches[q.branch], undefined);
    assert.ok(after.approved_ahead?.['tracker/notes']);
  } finally {
    rmSync(q.c.base, { recursive: true, force: true });
  }
});

test('HITLD-1142: a pass whose state write times out after a merge records the merge, presents nothing and leaves nothing approvable', async () => {
  const q = await queued();
  /** @type {import('node:child_process').ChildProcess | null} */
  let child = null;
  try {
    assert.equal((await q.hitld(['merge'])).exit, 0);
    const head = q.github.findPull(q.branch, 'main')?.head ?? '';
    // The owner approves W-1; an older presentation also shows another branch.
    updatePullState(q.store, (s) => {
      const r = approvePulls({
        state: s,
        all: true,
        signedOffBy: OWNER,
        by: 'chief-of-staff',
        at: AT,
        heads: () => head,
      });
      assert.equal(r.refused, null);
      const shown = /** @type {any} */ (s.presented).branches[0];
      /** @type {any} */ (s.presented).branches.push({
        ...shown,
        item: 'W-9',
        branch: 'hitld/W-9',
        number: 99,
      });
    });
    // While the pass runs, another live process takes the state's short lock and keeps it past
    // the write's timeout.
    q.during.checks = () => {
      if (child) return;
      child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' });
      const dir = join(q.store.root, PULL_STATE_LOCK);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'owner'), `${child.pid}\n`);
    };
    const pass = await q.hitld(['merge']);
    assert.equal(pass.exit, 0, JSON.stringify(pass.result));
    assert.deepEqual(pass.result.merged, ['W-1']);
    assert.match(pass.result.state_deferred, /timed out waiting for the lock/);
    // No question for the owner from a pass whose presentation was not written.
    assert.deepEqual(pass.result.presented, []);
    assert.equal(pass.result.question, null);
    assert.match(pass.result.next, /run hitld merge again before putting any question/);
    // The merge is recorded, and every read of the state has it merged and nothing presented.
    const events = readLedger(q.store).events;
    assert.ok(events.some((e) => e.event === 'merged' && e.item === 'W-1'));
    const read = readPullState(q.store);
    assert.equal(read.branches[q.branch], undefined);
    assert.equal(read.presented, null);
    /** @type {any} */ (child)?.kill('SIGKILL');
    child = null;
    // The older presentation is not approvable.
    const stale = await q.hitld(['merge', 'approve', '--only', 'hitld/W-9', '--signoff', OWNER]);
    assert.equal(stale.result.error, 'not-presented', JSON.stringify(stale.result));
  } finally {
    /** @type {any} */ (child)?.kill('SIGKILL');
    rmSync(q.c.base, { recursive: true, force: true });
  }
});

test('approvePullRequests: a write made while it asks GitHub for the heads is kept, and it does not wait for the lock', async () => {
  const q = await queued();
  try {
    assert.equal((await q.hitld(['merge'])).exit, 0);
    q.during.findPull = onceWrite(q.store, (s) => {
      s.approved_ahead = { ...s.approved_ahead, 'tracker/meanwhile': ahead(42) };
    });
    const approved = await q.hitld(['merge', 'approve', '--all', '--signoff', OWNER]);
    assert.equal(approved.exit, 0, JSON.stringify(approved.result));
    assert.deepEqual(approved.result.approved, [q.branch]);
    const s = readPullState(q.store);
    assert.ok(s.branches[q.branch]?.approval);
    assert.ok(s.approved_ahead?.['tracker/meanwhile']);
    // A branch whose head moved since it was presented is still refused, and nothing is written.
    const before = q.store.read('merge/pull-requests.json');
    q.during.findPull = onceWrite(q.store, () => false);
    git(q.c.root, 'switch', '-q', q.branch);
    put(q.c.root, { 'src/more.js': 'export {};\n' });
    git(q.c.root, 'add', '-A');
    git(q.c.root, 'commit', '-q', '-m', 'more');
    git(q.c.root, 'push', '-q', 'origin', q.branch);
    git(q.c.root, 'switch', '-q', 'main');
    const moved = await q.hitld(['merge', 'approve', '--all', '--signoff', OWNER]);
    assert.equal(moved.result.error, 'stale', JSON.stringify(moved.result));
    assert.equal(q.store.read('merge/pull-requests.json'), before);
  } finally {
    rmSync(q.c.base, { recursive: true, force: true });
  }
});

test('approveHead: a write made while it asks GitHub for the pull request is kept, and it does not wait for the lock', async () => {
  const q = await queued();
  try {
    assert.equal((await q.hitld(['merge'])).exit, 0);
    const head = q.github.findPull('tracker/notes', 'main')?.head ?? '';
    q.during.findPull = onceWrite(q.store, (s) => {
      s.approved_ahead = { ...s.approved_ahead, 'tracker/meanwhile': ahead(42) };
    });
    const r = await q.hitld([
      'merge',
      'approve',
      '--only',
      'tracker/notes',
      '--head',
      head,
      '--signoff',
      OWNER,
    ]);
    assert.equal(r.exit, 0, JSON.stringify(r.result));
    assert.equal(r.result.presented, false);
    const s = readPullState(q.store);
    assert.equal(s.approved_ahead?.['tracker/notes']?.head, head);
    assert.ok(s.approved_ahead?.['tracker/meanwhile']);
    // The presented branch, at its presented head: approved as presented, through the same helper.
    const shown = s.presented?.branches[0];
    assert.equal(shown?.branch, q.branch);
    const asShown = await q.hitld([
      'merge',
      'approve',
      '--only',
      q.branch,
      '--head',
      shown?.head ?? '',
      '--signoff',
      OWNER,
    ]);
    assert.equal(asShown.exit, 0, JSON.stringify(asShown.result));
    assert.equal(asShown.result.presented, true);
    const after = readPullState(q.store);
    assert.ok(after.branches[q.branch]?.approval);
    assert.ok(after.approved_ahead?.['tracker/notes']);
    assert.ok(after.approved_ahead?.['tracker/meanwhile']);
  } finally {
    rmSync(q.c.base, { recursive: true, force: true });
  }
});
