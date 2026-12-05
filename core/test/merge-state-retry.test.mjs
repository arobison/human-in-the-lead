// HITLD-1142: a merge GitHub has made whose state write cannot take the short lock is not lost. It
// goes to the retry list; every read of the state reads the pull request as merged, and the next
// pass's write writes it and clears the retry list. The pass's own change to the state compares
// entries whatever order their keys were written in, and keeps a top-level field it changed.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PULL_RETRY_PREFIX,
  PULL_STATE_KEY,
  PULL_STATE_LOCK,
  applyPassResult,
  emptyPullState,
  readPullState,
  unreadablePullRetries,
  updatePullState,
  updatePullStateAfterMerge,
} from '../lib/merge/pull-request.mjs';
import { openStore } from '../lib/store/store.mjs';
import { tempDir } from './helpers/tmp.mjs';

const AT = '2026-11-29T08:00:00.000Z';
/** @param {string} c */
const SHA = (c) => c.repeat(40);
const BRANCH = 'hitld/W-1';

/** @param {number} number @param {string} head */
const branchState = (number, head) => ({
  item: 'W-1',
  number,
  url: `u${number}`,
  head,
  since: 's',
  updates: [],
});
/** @param {number} number */
const ahead = (number) => ({
  number,
  head: SHA('e'),
  signed_off_by: 'Owner Person <owner@example.com>',
  at: AT,
  by: 'chief-of-staff',
  as_presented: true,
});

/** A pass's change: the branch it merged is gone from what it leaves. */
const passMerged = () => {
  /** @type {import('../lib/merge/pull-request.mjs').PullQueueState} */
  const prior = {
    ...emptyPullState(),
    branches: { [BRANCH]: branchState(7, SHA('a')) },
    approved_ahead: { [BRANCH]: ahead(7) },
    presented: {
      at: AT,
      branches: [
        {
          item: 'W-1',
          branch: BRANCH,
          number: 7,
          url: 'u7',
          head: SHA('a'),
          changed: ['src/a.js'],
          checks: ['test'],
        },
      ],
    },
  };
  const next = { ...structuredClone(prior), branches: {}, approved_ahead: {}, presented: null };
  return { prior, next };
};

test('a lock timeout after a merge does not lose it: the next pass reads it as merged and clears the entry', async () => {
  const root = tempDir('hitld-pull-retry-');
  /** @type {import('node:child_process').ChildProcess | null} */
  let child = null;
  try {
    const store = openStore(root);
    const { prior, next } = passMerged();
    updatePullState(store, (s) => Object.assign(s, structuredClone(prior)));
    const before = store.read(PULL_STATE_KEY);

    // Another live process holds the state's short lock past the timeout, after GitHub merged #7.
    child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' });
    const dir = join(store.root, PULL_STATE_LOCK);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'owner'), `${child.pid}\n`);
    const merged = [{ branch: BRANCH, number: 7, commit: SHA('c') }];
    const w = updatePullStateAfterMerge(
      store,
      merged,
      (s) => {
        applyPassResult(s, prior, next, { worked: new Set([BRANCH]), done: new Set([BRANCH]) });
      },
      { timeoutMs: 300 },
    );
    assert.equal(w.deferred, true);
    assert.match(w.deferred ? w.message : '', /timed out waiting for the lock/);
    // The state file is as it was; the merge waits in the retry list.
    assert.equal(store.read(PULL_STATE_KEY), before);
    assert.deepEqual(store.list(PULL_RETRY_PREFIX), [`${PULL_RETRY_PREFIX}7.json`]);
    // Every read already reads #7 as merged: not waiting, not presented, its approval used.
    const read = readPullState(store);
    assert.equal(read.branches[BRANCH], undefined);
    assert.equal(read.presented, null);
    assert.equal(read.approved_ahead?.[BRANCH], undefined);

    // A failure after the lock was taken still throws, and nothing goes to the retry list for it.
    const gone = new Promise((r) => child?.once('exit', r));
    child.kill('SIGKILL');
    await gone;
    child = null;
    assert.throws(
      () =>
        updatePullStateAfterMerge(store, [{ branch: 'hitld/W-2', number: 8 }], () => {
          throw new Error('refused');
        }),
      /refused/,
    );
    assert.deepEqual(store.list(PULL_RETRY_PREFIX), [`${PULL_RETRY_PREFIX}7.json`]);

    // The next pass reads the state (the merge folded in) and writes its own result: the entry is
    // cleared in the file and the retry list is empty.
    const nextPrior = readPullState(store);
    assert.equal(nextPrior.branches[BRANCH], undefined);
    const w2 = updatePullStateAfterMerge(store, [], (s) => {
      applyPassResult(s, nextPrior, structuredClone(nextPrior), {
        worked: new Set(),
        done: new Set(),
      });
    });
    assert.equal(w2.deferred, false);
    const written = JSON.parse(store.read(PULL_STATE_KEY) ?? 'null');
    assert.equal(written.branches[BRANCH], undefined);
    assert.equal(written.presented, null);
    assert.equal(written.approved_ahead[BRANCH], undefined);
    assert.deepEqual(store.list(PULL_RETRY_PREFIX), []);
  } finally {
    child?.kill('SIGKILL');
    rmSync(root, { recursive: true, force: true });
  }
});

test('the retry list keeps a new pull request from the same branch, and a write that changes nothing still writes it', () => {
  const root = tempDir('hitld-pull-retry-');
  try {
    const store = openStore(root);
    updatePullState(store, (s) => {
      s.branches = { [BRANCH]: branchState(9, SHA('b')) };
      s.approved_ahead = { [BRANCH]: ahead(9), 'hitld/W-3': ahead(3) };
    });
    store.write(`${PULL_RETRY_PREFIX}7.json`, JSON.stringify({ branch: BRANCH, number: 7 }));
    store.write(`${PULL_RETRY_PREFIX}3.json`, JSON.stringify({ branch: 'hitld/W-3', number: 3 }));
    const read = readPullState(store);
    // #9 is a new pull request from the branch #7 was merged from: it stays.
    assert.equal(read.branches[BRANCH]?.number, 9);
    assert.equal(read.approved_ahead?.[BRANCH]?.number, 9);
    assert.equal(read.approved_ahead?.['hitld/W-3'], undefined);
    // A change that writes nothing (false) still writes the merges waiting, and not its own edit.
    updatePullState(store, (s) => {
      s.owner_signoff = 'Someone Else <x@example.com>';
      return false;
    });
    const written = JSON.parse(store.read(PULL_STATE_KEY) ?? 'null');
    assert.equal(written.approved_ahead['hitld/W-3'], undefined);
    assert.equal(written.branches[BRANCH].number, 9);
    assert.equal(written.owner_signoff, null);
    assert.deepEqual(store.list(PULL_RETRY_PREFIX), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyPassResult: equal entries in another key order are no change, and a top-level field the pass changed is kept', () => {
  const approval = {
    number: 7,
    head: SHA('a'),
    signed_off_by: 'Owner Person <owner@example.com>',
    at: AT,
    by: 'chief-of-staff',
  };
  const reordered = Object.fromEntries(Object.entries(approval).reverse());
  /** @type {any} */
  const prior = {
    ...emptyPullState(),
    branches: { [BRANCH]: { ...branchState(7, SHA('a')), approval } },
    kept: 1,
  };
  // The pass meant to drop the approval; the fresh copy holds the same approval, keys reordered.
  /** @type {any} */
  const next = { ...prior, branches: { [BRANCH]: branchState(7, SHA('a')) }, kept: 2, added: 'x' };
  /** @type {any} */
  const fresh = {
    ...prior,
    branches: { [BRANCH]: { ...branchState(7, SHA('a')), approval: reordered } },
  };
  const out = /** @type {any} */ (
    applyPassResult(fresh, prior, next, { worked: new Set([BRANCH]), done: new Set() })
  );
  // Not read as an approval recorded while the pass ran: the pass's drop of it applies.
  assert.equal(out.branches[BRANCH].approval, undefined);
  assert.equal(out.kept, 2);
  assert.equal(out.added, 'x');
});

/**
 * A live process holding the state's short lock, as another writer would past the timeout.
 * @param {import('../lib/store/store.mjs').PrivateStore} store
 */
const holdLock = (store) => {
  const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' });
  const dir = join(store.root, PULL_STATE_LOCK);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'owner'), `${child.pid}\n`);
  return child;
};

test('a deferred queue pass clears the presentation in the state: nothing is approvable until a pass presents again', () => {
  const root = tempDir('pull-retry-');
  const store = openStore(root);
  /** @type {import('node:child_process').ChildProcess | null} */
  let child = null;
  try {
    // #7 and another branch presented, written before the lock is held.
    const { prior } = passMerged();
    const shown = /** @type {any} */ (prior.presented).branches[0];
    updatePullState(store, (s) => {
      Object.assign(s, structuredClone(prior));
      s.presented = {
        at: AT,
        branches: [shown, { ...shown, branch: 'hitld/W-9', number: 9, item: 'W-9' }],
      };
    });
    child = holdLock(store);
    const w = updatePullStateAfterMerge(
      store,
      [{ branch: BRANCH, number: 7, commit: SHA('c') }],
      () => {},
      { timeoutMs: 300, presentedStale: true },
    );
    assert.equal(w.deferred, true);
    // The state file still presents W-9, but no read of the state does: that presentation is not
    // the one the deferred pass worked out, and it may hold a branch the pass sent back.
    assert.equal(JSON.parse(store.read(PULL_STATE_KEY) ?? 'null').presented.branches.length, 2);
    assert.equal(readPullState(store).presented, null);
    assert.equal(readPullState(store).branches[BRANCH], undefined);
  } finally {
    child?.kill('SIGKILL');
    rmSync(root, { recursive: true, force: true });
  }
});

test('a retry key that cannot be written does not throw: the caller still records the merge, and the message names it', () => {
  const root = tempDir('pull-retry-');
  const store = openStore(root);
  const child = holdLock(store);
  try {
    /** @type {import('../lib/store/store.mjs').PrivateStore} */
    const full = {
      ...store,
      write(key, text) {
        if (key.startsWith(PULL_RETRY_PREFIX)) throw new Error('ENOSPC: no space left on device');
        store.write(key, text);
      },
    };
    const w = updatePullStateAfterMerge(full, [{ branch: BRANCH, number: 7 }], () => {}, {
      timeoutMs: 300,
    });
    assert.equal(w.deferred, true);
    const message = w.deferred ? w.message : '';
    assert.match(message, /timed out waiting for the lock/);
    assert.match(message, /retry list could not be written either for #7 \(ENOSPC/);
    assert.deepEqual(store.list(PULL_RETRY_PREFIX), []);
  } finally {
    child.kill('SIGKILL');
    rmSync(root, { recursive: true, force: true });
  }
});

test('an unreadable retry key is named and kept, and a presentation without its list does not stop a fold', () => {
  const root = tempDir('pull-retry-');
  try {
    const store = openStore(root);
    updatePullState(store, (s) => {
      s.branches = { [BRANCH]: branchState(7, SHA('a')) };
      s.presented = /** @type {any} */ ({ at: AT });
    });
    store.write(`${PULL_RETRY_PREFIX}7.json`, JSON.stringify({ branch: BRANCH, number: 7 }));
    store.write(`${PULL_RETRY_PREFIX}8.json`, '{"branch":');
    store.write(`${PULL_RETRY_PREFIX}9.json`, JSON.stringify({ number: 9 }));
    const read = readPullState(store);
    assert.equal(read.branches[BRANCH], undefined);
    assert.equal(read.presented, null);
    const bad = [`${PULL_RETRY_PREFIX}8.json`, `${PULL_RETRY_PREFIX}9.json`];
    assert.deepEqual(unreadablePullRetries(store), bad);
    updatePullState(store, () => {});
    assert.deepEqual(store.list(PULL_RETRY_PREFIX), bad);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('applyPassResult: an approval ahead equal in another key order is no change, so the pass drops it', () => {
  const a = ahead(7);
  const reordered = Object.fromEntries(Object.entries(a).reverse());
  /** @type {any} */
  const prior = { ...emptyPullState(), approved_ahead: { [BRANCH]: a } };
  /** @type {any} */
  const next = { ...emptyPullState(), approved_ahead: {} };
  /** @type {any} */
  const fresh = { ...emptyPullState(), approved_ahead: { [BRANCH]: reordered } };
  const out = applyPassResult(fresh, prior, next, { worked: new Set([BRANCH]), done: new Set() });
  // Not read as one recorded (or used) while the pass ran: the pass's drop of it applies.
  assert.equal(out.approved_ahead?.[BRANCH], undefined);
});
