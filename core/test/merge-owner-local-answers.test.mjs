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
import { finalOwnerHold, runMergeQueue } from '../lib/merge/queue.mjs';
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

/** A decision D-9, answered, as a branch-run command writes it. */
const D9 = decision('D-9', answered('A. Yes'));
/** A script that writes D9 at this path when run. @param {string} path */
const writes = (path) =>
  `import { mkdirSync, writeFileSync } from 'node:fs';\nimport { dirname } from 'node:path';\nmkdirSync(dirname(${JSON.stringify(path)}), { recursive: true });\nwriteFileSync(${JSON.stringify(path)}, ${JSON.stringify(D9)});\n`;

/**
 * The queue without the owner on `w1`, with an owner check over these settings: what merged, what
 * was held and why, and the files main moved by.
 * @param {string} root @param {Partial<import('../lib/merge/queue.mjs').Settings>} over
 */
async function queue(root, over = {}) {
  const settings = { ...SETTINGS, ...over };
  const before = git(root, 'rev-parse', 'main');
  const result = await runMergeQueue({
    repoRoot: root,
    entries: ENTRIES,
    settings,
    ownerCheck: ownerCheck({
      policy: CORE,
      workDir: settings.workDir,
      generated: settings.generated.flatMap((g) => g.globs),
    }),
  });
  const after = git(root, 'rev-parse', 'main');
  const landed =
    before === after
      ? []
      : git(root, 'diff', '--name-only', '--no-renames', before, after).split('\n');
  return { result, before, after, landed };
}

test('a fast check that writes a decision into the worktree cannot put it on main (the regenerate commit stages only generated files)', async () => {
  const { root, main } = setup({ 'src/fc.mjs': writes('work/items/D-9.md') });
  const { result, landed } = await queue(root, { fastChecks: ['node src/fc.mjs'] });
  assert.equal(result.incident, null);
  assert.deepEqual(
    result.merged.map((m) => m.item),
    ['W-1'],
  );
  assert.deepEqual(landed, ['src/fc.mjs'], 'only what was judged lands');
  assert.throws(() => git(root, 'cat-file', '-e', 'main:work/items/D-9.md'));
  assert.notEqual(git(root, 'rev-parse', 'main'), main);
});

test('a generator that writes a decision inside its globs holds the batch: judged on the commit main would move to', async () => {
  const { root, main } = setup({ 'src/gen.mjs': writes('work/items/D-9.md') });
  const { result } = await queue(root, {
    generated: [{ globs: ['work/**'], regenerate: 'node src/gen.mjs' }],
  });
  assert.deepEqual(result.merged, []);
  assert.deepEqual(
    result.held.map((h) => h.why),
    [['on the commit main would move to: it adds decision D-9']],
  );
  assert.equal(git(root, 'rev-parse', 'main'), main);
});

test('the tracker folder is matched without regard to case, so Work/items/D-9.md waits', async () => {
  for (const path of ['Work/items/D-9.md', 'WORK/ITEMS/D-9.md']) {
    const { root, main } = setup({ [path]: D9 });
    const { result } = await queue(root);
    assert.deepEqual(result.merged, [], path);
    assert.deepEqual(
      result.held.map((h) => h.why),
      [['it adds decision D-9']],
      path,
    );
    assert.equal(git(root, 'rev-parse', 'main'), main, path);
  }
});

test("a work_dir of './work', 'work/' or '.' is normalized: the check stays on", async () => {
  for (const workDir of ['./work', 'work/', './work/', '.']) {
    const { root, main } = setup({ 'work/items/D-9.md': D9 });
    const { result } = await queue(root, { workDir });
    assert.deepEqual(result.merged, [], workDir);
    assert.ok(result.held[0]?.why.includes('it adds decision D-9'), workDir);
    assert.equal(git(root, 'rev-parse', 'main'), main, workDir);
  }
  // With '.' the whole repository is the tracker: a code file is a tracker file other than an
  // item, so even a code branch waits for the owner.
  const code = setup({ 'src/app.txt': 'two\n' });
  const { result } = await queue(code.root, { workDir: '.' });
  assert.deepEqual(
    result.held.map((h) => h.why),
    [['it changes src/app.txt, a tracker file other than an item']],
  );
});

test("an undispatched branch's Closes: trailer closes another planned item without the owner (documented, kept)", () => {
  // The documented behavior (ownerCheck's docstring): the close of an item the branch's Closes:
  // trailers name counts as its own, whether or not the branch has a dispatch. Kept as is.
  const { root } = setup({});
  put(root, { 'work/items/W-2.md': work('W-2', 'planned') });
  commit(root, 'W-2 planned');
  const base = git(root, 'rev-parse', 'main');
  git(root, 'checkout', '-q', 'w1');
  git(root, 'reset', '-q', '--hard', 'main');
  put(root, { 'work/items/W-2.md': work('W-2', 'done', 'release_note: It works.\n') });
  commit(root, 'Close W-2');
  const head = git(root, 'rev-parse', 'w1');
  const check = ownerCheck({ policy: CORE, workDir: 'work' });
  const entry = { item: 'W-1', branch: 'w1' };
  assert.deepEqual(check({ dir: root, tip: base, head, entry, closed: ['W-2'] }).waits, []);
  assert.deepEqual(check({ dir: root, tip: base, head, entry, closed: [] }).waits, [
    'it changes W-2, which is not its own item',
  ]);
});

test('the invariant: main moves only when the files that land are the files judged, and fails closed', () => {
  const { root } = setup({ 'src/app.txt': 'two\n', 'src/b.txt': 'b\n' });
  const base = git(root, 'rev-parse', 'main');
  const head = git(root, 'rev-parse', 'w1');
  const batch = [{ ...ENTRIES[0], closed: [] }];
  /** @param {string[] | null} judged @returns {import('../lib/merge/queue.mjs').OwnerCheck} */
  const judging = (judged) => () => ({ waits: [], refused: [], judged });
  assert.deepEqual(
    finalOwnerHold(judging(['src/app.txt', 'src/b.txt']), root, base, head, batch),
    [],
  );
  assert.deepEqual(finalOwnerHold(judging(['src/app.txt']), root, base, head, batch), [
    'the files main would move to are not the files the owner check judged: src/b.txt lands unjudged',
  ]);
  assert.match(
    finalOwnerHold(judging(['src/app.txt', 'src/b.txt', 'src/c.txt']), root, base, head, batch)[0],
    /src\/c\.txt was judged but does not land/,
  );
  assert.equal(finalOwnerHold(judging(null), root, base, head, batch).length, 1);
  const throwing = () => {
    throw new Error('boom');
  };
  assert.deepEqual(finalOwnerHold(throwing, root, base, head, batch), [
    'the commit main would move to could not be judged: boom',
  ]);
  assert.equal(finalOwnerHold(judging([]), root, base, 'no-such-commit', batch).length, 1);
});

/**
 * Branch shapes for the property below: each puts files on `w1` (checked out) and gives the
 * queue settings; `decides` when its commits add, change or remove a decision.
 * @type {{ name: string, decides: boolean, make: (root: string) => void,
 *   over?: Partial<import('../lib/merge/queue.mjs').Settings> }[]}
 */
const SHAPES = [
  { name: 'code only', decides: false, make: (r) => put(r, { 'src/app.txt': 'two\n' }) },
  { name: 'decision added', decides: true, make: (r) => put(r, { 'work/items/D-9.md': D9 }) },
  {
    name: 'decision answered',
    decides: true,
    make: (r) => put(r, { [D1]: decision('D-1', answered('A. Yes')) }),
  },
  {
    name: 'decision renamed out of the tracker',
    decides: true,
    make: (r) => git(r, 'mv', D1, 'src/D-1.md'),
  },
  {
    name: 'decision via a merge commit',
    decides: true,
    make: (r) => {
      git(r, 'checkout', '-q', '-b', 'side', 'main');
      put(r, { 'work/items/D-9.md': D9 });
      commit(r, 'side');
      git(r, 'checkout', '-q', 'w1');
      put(r, { 'src/app.txt': 'two\n' });
      commit(r, 'w1 work');
      git(r, 'merge', '-q', '--no-ff', '--no-edit', 'side');
    },
  },
  {
    name: 'a fast check writes a decision',
    decides: false,
    make: (r) => put(r, { 'src/fc.mjs': writes('work/items/D-9.md') }),
    over: { fastChecks: ['node src/fc.mjs'] },
  },
  {
    name: 'setup writes a decision',
    decides: false,
    make: (r) => put(r, { 'src/fc.mjs': writes('work/items/D-9.md'), 'package.json': '{}\n' }),
    over: { setup: ['node -e "0"', 'node src/fc.mjs || true'] },
  },
  {
    name: 'a generator writes a decision in its globs',
    decides: false,
    make: (r) => put(r, { 'src/fc.mjs': writes('work/items/D-9.md') }),
    over: { generated: [{ globs: ['work/**'], regenerate: 'node src/fc.mjs' }] },
  },
  { name: 'Work/ case', decides: true, make: (r) => put(r, { 'Work/items/D-9.md': D9 }) },
  { name: 'wORK/ case', decides: true, make: (r) => put(r, { 'wORK/items/D-9.md': D9 }) },
];

test('property: across branch shapes and work_dir spellings, nothing lands outside what was judged and no decision lands', async () => {
  for (const shape of SHAPES) {
    for (const workDir of ['work', './work', '.']) {
      const label = `${shape.name}, work_dir ${workDir}`;
      const { root } = setup({});
      git(root, 'checkout', '-q', 'w1');
      shape.make(root);
      if (git(root, 'status', '--porcelain')) commit(root, shape.name);
      git(root, 'checkout', '-q', 'main');
      const branchFiles = git(root, 'diff', '--name-only', '--no-renames', 'main...w1').split('\n');
      const over = shape.over ?? {};
      const { result, before, after, landed } = await queue(root, { ...over, workDir });
      const generated = (over.generated ?? []).flatMap((g) => g.globs);
      for (const f of landed) {
        // Nothing reaches main that the branch's commits did not carry, but the queue's
        // regenerated files.
        assert.ok(
          branchFiles.includes(f) || generated.some((g) => f.startsWith(g.replace('**', ''))),
          `${label}: ${f} landed outside the judged set`,
        );
        // No decision reaches main without the owner.
        for (const at of [before, after]) {
          let text = '';
          try {
            text = git(root, 'show', `${at}:${f}`);
          } catch {
            continue;
          }
          assert.doesNotMatch(text, /^kind: decision$/m, `${label}: decision ${f} landed`);
        }
      }
      if (shape.decides) {
        assert.deepEqual(result.merged, [], `${label}: merged`);
        assert.equal(after, before, `${label}: main moved`);
        assert.equal(result.held.length + result.rejected.length, 1, `${label}: not held`);
      }
    }
  }
});
