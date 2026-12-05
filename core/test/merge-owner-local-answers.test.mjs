// The local owner-mode queue holds for the owner a branch that adds or changes any decision, or
// changes the tracker beyond its own item's claim and close (HITLD-1127, decision HITLD-1302). It
// judges the commit it would fast-forward, against the tip it is rebased onto, and nothing read
// before; no answer is checked against a record on this path. A branch that promotes an item out
// of proposed is sent back. A judgment that cannot be completed holds the branch. An ordinary code
// branch, and a branch's own claim and close, still merge without the owner.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { changedOnBranch, ownerCheck, presentToOwner, waitsForOwner } from '../lib/merge/owner.mjs';
import { runMergeQueue } from '../lib/merge/queue.mjs';
import { resolvePolicy } from '../lib/policy/policy.mjs';
import { tempDir } from './helpers/tmp.mjs';

const ID = {
  GIT_AUTHOR_NAME: 'Agent',
  GIT_AUTHOR_EMAIL: 'agent@example.com',
  GIT_COMMITTER_NAME: 'Agent',
  GIT_COMMITTER_EMAIL: 'agent@example.com',
};
const AT = '2026-01-01T00:00:00.000Z';
const D1 = 'work/items/D-1.md';
const W1 = 'work/items/W-1.md';

/** @param {string} cwd @param {...string} args */
const git = (cwd, ...args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...ID },
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  }).trim();

/** @param {string} root @param {Record<string, string>} files */
function put(root, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

/** @param {string} id @param {string} state @param {string} [extra] front matter lines */
const work = (id, state, extra = '') =>
  `---\nid: ${id}\ntitle: Item ${id}\nkind: work\nstate: ${state}\n${extra}---\n\n## Done when\n\n- ${id} works.\n`;

/** @param {string} id @param {string} [answer] */
const decision = (id, answer = '') =>
  `---\nid: ${id}\ntitle: Decision ${id}\nkind: decision\nstate: ${answer ? 'done' : 'planned'}\ndecider: owner\n${answer}---\n\n## Question\n\nWhich?\n`;

/** An answer as the rights flow's answer writer puts it in the file. @param {string} text */
const answered = (text) =>
  `answer: "${text}"\nanswered_at: ${AT}\nanswered_via: main-session\nanswered_by: owner\n`;

/** Owner mode with these owner_paths. @param {string[]} paths */
const policyWith = (paths) => {
  const { policy } = resolvePolicy({
    schema_version: 1,
    project: { id: 'fixture', key: 'W' },
    merge: { mode: 'owner', owner_paths: paths },
  });
  if (!policy) throw new Error('the policy is invalid');
  return policy;
};
/** Only the tracker merges without the owner, by its paths. */
const TRACKER = policyWith(['**', '!work/**']);
/** Only core/ waits for the owner by its paths. */
const CORE = policyWith(['core/**']);

/** @type {import('../lib/merge/queue.mjs').Settings} */
const SETTINGS = {
  mainBranch: 'main',
  batchMax: 4,
  fastChecks: [],
  fullSuite: ['true'],
  generated: [],
  workDir: 'work',
  flakeReruns: 0,
};

const ENTRIES = [{ item: 'W-1', branch: 'w1', dispatch: 'D-100' }];

/** Commit everything on the branch checked out. @param {string} root @param {string} m */
const commit = (root, m) => {
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '--allow-empty', '-m', m, '-m', 'Agent-Role: executor');
};

/**
 * A repository whose main holds W-1 planned, P-1 proposed and an open decision D-1, and a branch
 * `w1` for W-1 with these files.
 * @param {Record<string, string>} files
 */
function setup(files) {
  const root = tempDir('hitld-owner-local-');
  git(root, 'init', '-q', '-b', 'main');
  // The queue's own rebase commits in this repository: an isolated home has no identity for it.
  git(root, 'config', 'user.name', 'Orchestrator');
  git(root, 'config', 'user.email', 'orchestrator@example.com');
  put(root, {
    'src/app.txt': 'one\n',
    [W1]: work('W-1', 'planned'),
    'work/items/P-1.md': work('P-1', 'proposed'),
    [D1]: decision('D-1'),
  });
  commit(root, 'start');
  git(root, 'checkout', '-q', '-b', 'w1');
  put(root, files);
  commit(root, 'the branch');
  git(root, 'checkout', '-q', 'main');
  return { root, main: git(root, 'rev-parse', 'main') };
}

/**
 * presentToOwner over the branch: what merged, why each presented branch was held, what was sent
 * back.
 * @param {string} root @param {Record<string, any>} policy
 */
async function present(root, policy) {
  const shown = await presentToOwner({
    repoRoot: root,
    entries: ENTRIES,
    settings: SETTINGS,
    policy,
  });
  return {
    merged: (shown.queued?.merged ?? []).map((m) => m.item),
    held: shown.presentation?.branches.map((b) => b.held ?? null) ?? [],
    rejected: (shown.queued?.rejected ?? []).map((x) => [x.item, x.reason]),
  };
}

test('a branch that answers a decision waits for the owner, whatever the answer', async () => {
  const { root, main } = setup({ [D1]: decision('D-1', answered('A. Yes')) });
  const r = await present(root, TRACKER);
  assert.deepEqual(r.merged, []);
  assert.deepEqual(r.held, [['it changes decision D-1']]);
  assert.equal(git(root, 'rev-parse', 'main'), main, 'nothing merged without the owner');
});

test("an ordinary code branch, and the branch's own claim and close, merge without the owner", async () => {
  const code = setup({ 'src/app.txt': 'two\n' });
  assert.deepEqual((await present(code.root, CORE)).merged, ['W-1']);
  assert.equal(git(code.root, 'show', 'main:src/app.txt'), 'two');

  const closed = setup({
    [W1]: work('W-1', 'done', 'claimed_by: D-100\nrelease_note: It works.\n'),
  });
  assert.deepEqual((await present(closed.root, TRACKER)).merged, ['W-1']);
  assert.match(git(closed.root, 'show', `main:${W1}`), /state: done/);
});

test('a branch that changes another item, or its own beyond its claim and close, waits', async () => {
  const other = setup({ 'work/items/W-2.md': work('W-2', 'planned') });
  assert.deepEqual((await present(other.root, TRACKER)).held, [['it adds W-2']]);
  const own = setup({ [W1]: work('W-1', 'done', 'claimed_by: D-100\npriority: high\n') });
  assert.deepEqual((await present(own.root, TRACKER)).held, [
    ['W-1 changes beyond its claim and close: its priority changes'],
  ]);
});

test('a branch that promotes an item out of proposed is sent back', async () => {
  const { root, main } = setup({ 'work/items/P-1.md': work('P-1', 'planned') });
  const r = await present(root, TRACKER);
  assert.deepEqual(r.merged, []);
  assert.deepEqual(r.rejected, [['W-1', 'owner_state']]);
  assert.equal(git(root, 'rev-parse', 'main'), main);
});

test('a branch with no history in common with main is judged on what its rebase would merge', async () => {
  const { root, main } = setup({});
  git(root, 'checkout', '-q', '--orphan', 'forged');
  git(root, 'rm', '-rq', '--cached', '.');
  git(root, 'clean', '-fdq');
  put(root, { 'work/items/D-9.md': decision('D-9', answered('A. Yes')) });
  commit(root, 'forged');
  git(root, 'checkout', '-q', '-f', 'main');
  const shown = await presentToOwner({
    repoRoot: root,
    entries: [{ item: 'W-1', branch: 'forged', dispatch: 'D-100' }],
    settings: SETTINGS,
    policy: TRACKER,
  });
  assert.deepEqual(shown.queued?.merged, []);
  assert.deepEqual(
    shown.queued?.held.map((h) => h.why),
    [['it adds decision D-9']],
  );
  assert.equal(git(root, 'rev-parse', 'main'), main);
});

test('a decision renamed out of the tracker, or moved inside it, counts where it came from', async () => {
  const out = setup({});
  git(out.root, 'checkout', '-q', 'w1');
  mkdirSync(join(out.root, 'docs'));
  git(out.root, 'mv', D1, 'docs/notes.md');
  commit(out.root, 'move it out');
  git(out.root, 'checkout', '-q', 'main');
  assert.deepEqual((await present(out.root, CORE)).held, [['it removes decision D-1']]);

  const inside = setup({});
  git(inside.root, 'checkout', '-q', 'w1');
  mkdirSync(join(inside.root, 'work/items/old'));
  git(inside.root, 'mv', D1, 'work/items/old/D-1.md');
  commit(inside.root, 'move it');
  git(inside.root, 'checkout', '-q', 'main');
  assert.deepEqual((await present(inside.root, TRACKER)).held, [
    ['it removes decision D-1', 'it adds decision D-1'],
  ]);
});

test('a listing of more than a megabyte is read in full, and one that cannot be read holds the branch', () => {
  // Hundreds of files with long names under core/: more than a megabyte of names.
  const deep = ['core', ...Array.from({ length: 14 }, (_, i) => `${'d'.repeat(190)}${i}`)].join(
    '/',
  );
  /** @type {Record<string, string>} */
  const files = {};
  for (let i = 0; i < 400; i++) files[`${deep}/${'f'.repeat(200)}${i}.txt`] = `${i}\n`;
  const { root, main } = setup(files);
  const head = git(root, 'rev-parse', 'w1');
  const check = ownerCheck({ policy: CORE, workDir: 'work' });
  const entry = ENTRIES[0];
  assert.deepEqual(check({ dir: root, tip: main, head, entry, closed: [] }).waits, [
    'it changes a file under merge.owner_paths or merge.owner_areas',
  ]);
  assert.deepEqual(check({ dir: root, tip: main, head: '0'.repeat(40), entry, closed: [] }).waits, [
    'the files it changes cannot be read in full',
  ]);
});

test('a branch that gains a commit after its paths were read is judged on what the queue merges', async () => {
  const { root, main } = setup({ 'src/app.txt': 'two\n' });
  // Routed by its paths, it would go through the queue without the owner.
  assert.equal(waitsForOwner(changedOnBranch(root, 'main', 'w1'), CORE), false);
  git(root, 'checkout', '-q', 'w1');
  put(root, {
    'core/evil.js': 'export const evil = true;\n',
    'work/items/D-9.md': decision('D-9', answered('A. Yes')),
  });
  commit(root, 'after the paths were read');
  git(root, 'checkout', '-q', 'main');
  const result = await runMergeQueue({
    repoRoot: root,
    entries: ENTRIES,
    settings: SETTINGS,
    ownerCheck: ownerCheck({ policy: CORE, workDir: 'work' }),
  });
  assert.deepEqual(result.merged, []);
  assert.deepEqual(
    result.held.map((h) => h.why),
    [['it changes a file under merge.owner_paths or merge.owner_areas', 'it adds decision D-9']],
  );
  assert.equal(git(root, 'rev-parse', 'main'), main);
});
