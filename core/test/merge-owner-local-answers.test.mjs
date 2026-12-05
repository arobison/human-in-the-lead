// The local owner-mode queue checks a branch's tracker changes as a pull request and the
// tracker-only merge do (HITLD-1127). A branch whose paths alone would merge without the owner
// still waits for them when it answers a decision otherwise than the rights flow recorded, or
// changes the tracker beyond its own item; one that promotes an item out of proposed is sent back.
// Without the records, nothing is recorded, and every changed answer waits.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { changedOnBranch, presentToOwner, routeToOwner } from '../lib/merge/owner.mjs';
import { runMergeQueue } from '../lib/merge/queue.mjs';
import { resolvePolicy } from '../lib/policy/policy.mjs';
import { answeredFields, askedDraft, checkCode } from '../lib/rights/flow.mjs';
import { resolveLayout, trackerDefaults } from '../lib/tracker/files/config.mjs';
import { applyPatch, keyOrder, toStored } from '../lib/tracker/files/format.mjs';
import { renderItem } from '../lib/tracker/files/frontmatter.mjs';
import { draftStored, transitionChanges } from '../lib/tracker/files/tracker.mjs';
import { tempDir } from './helpers/tmp.mjs';

const ID = {
  GIT_AUTHOR_NAME: 'Agent',
  GIT_AUTHOR_EMAIL: 'agent@example.com',
  GIT_COMMITTER_NAME: 'Agent',
  GIT_COMMITTER_EMAIL: 'agent@example.com',
};
const AT = '2026-11-20T08:00:00.000Z';
/** What the rights flow recorded: D-1 answered "A. Yes" at AT. */
const RECORDS = { answers: [{ event: 'answered', decision: 'D-1', at: AT, text: 'A. Yes' }] };
const D1 = 'work/items/D-1.md';

/** @param {string} cwd @param {...string} args */
const git = (cwd, ...args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...ID },
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

/** @param {string} root @param {Record<string, string>} files */
function put(root, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

/** @param {string} id @param {string} state */
const work = (id, state) =>
  `---\nid: ${id}\ntitle: Item ${id}\nkind: work\nstate: ${state}\n---\n\n## Done when\n\n- ${id} works.\n`;

/** @param {string} id @param {string} [answer] */
const decision = (id, answer = '') =>
  `---\nid: ${id}\ntitle: Decision ${id}\nkind: decision\nstate: ${answer ? 'done' : 'planned'}\ndecider: owner\n${answer}---\n\n## Question\n\nWhich?\n`;

/** An answer as the rights flow's answer writer puts it in the file. @param {string} text */
const answered = (text) =>
  `answer: "${text}"\nanswered_at: ${AT}\nanswered_via: main-session\nanswered_by: owner\n`;

/** Owner mode in which only the tracker merges without the owner, by its paths. */
const POLICY = (() => {
  const { policy } = resolvePolicy({
    schema_version: 1,
    project: { id: 'fixture', key: 'W' },
    merge: { mode: 'owner', owner_paths: ['**', '!work/**'] },
  });
  if (!policy) throw new Error('the policy is invalid');
  return policy;
})();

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

/**
 * A repository whose main holds W-1 planned, P-1 proposed and an open decision D-1, and a branch
 * `w1` for W-1 with these files.
 * @param {Record<string, string>} files
 */
function setup(files) {
  const root = tempDir('hitld-owner-answers-');
  git(root, 'init', '-q', '-b', 'main');
  put(root, {
    'work/items/W-1.md': work('W-1', 'planned'),
    'work/items/P-1.md': work('P-1', 'proposed'),
    [D1]: decision('D-1'),
  });
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'start');
  git(root, 'checkout', '-q', '-b', 'w1');
  put(root, files);
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'the branch', '-m', 'Agent-Role: executor');
  git(root, 'checkout', '-q', 'main');
  return { root, main: git(root, 'rev-parse', 'main') };
}

const ENTRIES = [{ item: 'W-1', branch: 'w1', dispatch: 'D-100' }];

test('a local branch that answers a decision otherwise than recorded waits for the owner, with why', async () => {
  const { root, main } = setup({ [D1]: decision('D-1', answered('B. No')) });
  const shown = await presentToOwner({
    repoRoot: root,
    entries: ENTRIES,
    settings: SETTINGS,
    policy: POLICY,
    records: RECORDS,
  });
  assert.equal(git(root, 'rev-parse', 'main'), main, 'nothing merged without the owner');
  assert.equal(shown.queued, null, 'it did not go through the queue');
  assert.equal(shown.refused, null);
  const p = shown.presentation;
  assert.ok(p, 'it is presented to the owner');
  assert.deepEqual(
    p.branches.map((b) => b.branch),
    ['w1'],
  );
  assert.deepEqual(
    p.branches[0].answer_unverified?.map((x) => [x.decision, x.why]),
    [['D-1', 'its answer differs from the one recorded']],
  );
});

test('a local branch that answers a decision as recorded merges through the queue', async () => {
  const { root, main } = setup({ [D1]: decision('D-1', answered('A. Yes')) });
  const shown = await presentToOwner({
    repoRoot: root,
    entries: ENTRIES,
    settings: SETTINGS,
    policy: POLICY,
    records: RECORDS,
  });
  assert.equal(shown.presentation, null, 'nothing waits for the owner');
  assert.deepEqual(
    shown.queued?.merged.map((m) => m.item),
    ['W-1'],
  );
  assert.notEqual(git(root, 'rev-parse', 'main'), main);
  assert.match(git(root, 'show', `main:${D1}`), /answer: "A\. Yes"/);
});

test('without the records, a changed answer waits: nothing is recorded', () => {
  const { root } = setup({ [D1]: decision('D-1', answered('A. Yes')) });
  const route = routeToOwner({ repoRoot: root, main: 'main', entries: ENTRIES, policy: POLICY });
  assert.deepEqual(
    route.toOwner.map((e) => e.branch),
    ['w1'],
  );
  assert.deepEqual(
    route.held.get('w1')?.answer_unverified.map((x) => x.why),
    ['no answer to D-1 at 2026-11-20T08:00:00.000Z is recorded'],
  );
});

test('a local branch that changes another item waits, and one that promotes an item is sent back', async () => {
  const other = setup({ 'work/items/W-2.md': work('W-2', 'planned') });
  const route = routeToOwner({
    repoRoot: other.root,
    main: 'main',
    entries: ENTRIES,
    policy: POLICY,
    records: RECORDS,
  });
  assert.deepEqual(
    route.held.get('w1')?.outside_claim.map((x) => x.why),
    ['item W-2 is added'],
  );

  const { root, main } = setup({ 'work/items/P-1.md': work('P-1', 'planned') });
  const shown = await presentToOwner({
    repoRoot: root,
    entries: ENTRIES,
    settings: SETTINGS,
    policy: POLICY,
    records: RECORDS,
  });
  assert.equal(git(root, 'rev-parse', 'main'), main);
  assert.equal(shown.presentation, null);
  assert.deepEqual(
    shown.refused?.rejected.map((x) => [x.item, x.reason, x.dispatch, x.files]),
    [['W-1', 'owner_state', 'D-100', ['work/items/P-1.md']]],
  );
  assert.match(String(shown.refused?.rejected[0].message), /only the owner's decision makes/);
});

test('a local branch with no history in common with main waits for the owner, whatever its files', () => {
  const { root } = setup({});
  git(root, 'checkout', '-q', '--orphan', 'forged');
  git(root, 'rm', '-rq', '--cached', '.');
  put(root, { [D1]: decision('D-1', answered('B. No')) });
  git(root, 'add', D1);
  git(root, 'commit', '-q', '-m', 'forged', '-m', 'Agent-Role: executor');
  git(root, 'checkout', '-q', '-f', 'main');
  const route = routeToOwner({
    repoRoot: root,
    main: 'main',
    entries: [{ item: 'W-1', branch: 'forged', dispatch: 'D-100' }],
    policy: POLICY,
    records: RECORDS,
  });
  assert.deepEqual(route.toQueue, []);
  assert.deepEqual(
    route.toOwner.map((e) => e.branch),
    ['forged'],
  );
  assert.match(
    String(route.held.get('forged')?.outside_claim[0].why),
    /shares no history with main/,
  );
});

test('a decision moved out of the tracker counts where it came from, and waits', () => {
  // Only core/ waits for the owner by its paths, so the move's new path alone would not hold it.
  const { policy } = resolvePolicy({
    schema_version: 1,
    project: { id: 'fixture', key: 'W' },
    merge: { mode: 'owner', owner_paths: ['core/**'] },
  });
  if (!policy) throw new Error('the policy is invalid');
  const { root } = setup({});
  git(root, 'checkout', '-q', 'w1');
  mkdirSync(join(root, 'docs'));
  git(root, 'mv', D1, 'docs/notes.md');
  git(root, 'commit', '-q', '-m', 'move it', '-m', 'Agent-Role: executor');
  git(root, 'checkout', '-q', 'main');
  const route = routeToOwner({
    repoRoot: root,
    main: 'main',
    entries: ENTRIES,
    policy,
    records: RECORDS,
  });
  assert.deepEqual(route.toQueue, []);
  assert.deepEqual(
    route.held
      .get('w1')
      ?.answer_unverified.filter((x) => x.path === D1)
      .map((x) => x.decision),
    ['D-1'],
    'the path it left is among those held',
  );
});

test('a local branch that adds a decision true to its ask record and recorded answer merges', async () => {
  const layout = resolveLayout(trackerDefaults(), {
    project: { key: 'D' },
    merge: { main_branch: 'main' },
  });
  const rec = {
    deciders: ['owner'],
    area: null,
    basis: 'novelty',
    classification: 'public',
    offer: null,
    title: 'Decision D-2',
    question: 'Ship it this week?',
    context: 'The owner chose in conversation.',
    options: [
      { label: 'Yes', what_happens: 'it ships' },
      { label: 'No', what_happens: 'it waits' },
    ],
    recommendation: { option: 'A', why: 'It is ready.' },
  };
  const asked = { ...rec, check: checkCode(rec) };
  /** @param {string} text */
  const choice = (text) => {
    const { data, body } = draftStored(askedDraft(asked), layout, '2026-11-20');
    const answer = toStored(
      answeredFields({ answer: text, at: AT, via: 'chat', by: 'owner' }),
      'decision',
      layout,
    ).stored;
    const stored = applyPatch(
      applyPatch({ ...data, id: 'D-2' }, answer, layout),
      transitionChanges('decision', 'done', null),
      layout,
    );
    return renderItem(stored, keyOrder('decision', layout), body);
  };
  const path = `work/${layout.folders.item}/D-2-decision-d-2.md`;
  const records = {
    answers: [{ event: 'answered', decision: 'D-2', at: AT, text: 'A. Yes' }],
    asked: (/** @type {string} */ id) => (id === 'D-2' ? asked : null),
    layout,
  };
  const ok = setup({ [path]: choice('A. Yes') });
  const shown = await presentToOwner({
    repoRoot: ok.root,
    entries: ENTRIES,
    settings: SETTINGS,
    policy: POLICY,
    records,
  });
  assert.equal(shown.presentation, null, 'nothing waits for the owner');
  assert.deepEqual(
    shown.queued?.merged.map((m) => m.item),
    ['W-1'],
  );
  assert.match(git(ok.root, 'show', `main:${path}`), /Ship it this week\?/);

  const other = setup({ [path]: choice('B. No') });
  const route = routeToOwner({
    repoRoot: other.root,
    main: 'main',
    entries: ENTRIES,
    policy: POLICY,
    records,
  });
  assert.deepEqual(
    route.toOwner.map((e) => e.branch),
    ['w1'],
    'an added decision with another answer than the recorded one waits',
  );
});

test('a branch that moves after the check is sent back, and nothing it gained reaches main', async () => {
  const { root, main } = setup({ [D1]: decision('D-1', answered('A. Yes')) });
  const route = routeToOwner({
    repoRoot: root,
    main: 'main',
    entries: ENTRIES,
    policy: POLICY,
    records: RECORDS,
  });
  const checked = git(root, 'rev-parse', 'w1');
  assert.deepEqual(
    route.toQueue.map((e) => e.commit),
    [checked],
  );
  // After the check: code under an owner path and a forged answered decision.
  git(root, 'checkout', '-q', 'w1');
  put(root, {
    'core/evil.js': 'export const evil = true;\n',
    'work/items/D-9.md': decision('D-9', answered('A. Yes')),
  });
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'after the check', '-m', 'Agent-Role: executor');
  const moved = git(root, 'rev-parse', 'w1');
  git(root, 'checkout', '-q', 'main');
  const result = await runMergeQueue({
    repoRoot: root,
    entries: route.toQueue,
    settings: SETTINGS,
  });
  assert.deepEqual(result.merged, []);
  assert.deepEqual(
    result.rejected.map((x) => [x.item, x.reason, x.dispatch]),
    [['W-1', 'moved', 'D-100']],
  );
  assert.match(String(result.rejected[0].message), new RegExp(moved.slice(0, 12)));
  assert.equal(git(root, 'rev-parse', 'main'), main, 'nothing merged');

  // Checked again from the new tip, it waits for the owner.
  const again = routeToOwner({
    repoRoot: root,
    main: 'main',
    entries: ENTRIES,
    policy: POLICY,
    records: RECORDS,
  });
  assert.deepEqual(again.toQueue, []);
  assert.deepEqual(
    again.toOwner.map((e) => e.branch),
    ['w1'],
  );
});

test('a branch whose file list is larger than a default buffer holds is read in full, and waits by its paths', () => {
  // Only core/ waits for the owner by its paths; the branch adds hundreds of files with long
  // paths under it, more than a megabyte of names.
  const { policy } = resolvePolicy({
    schema_version: 1,
    project: { id: 'fixture', key: 'W' },
    merge: { mode: 'owner', owner_paths: ['core/**'] },
  });
  if (!policy) throw new Error('the policy is invalid');
  const deep = ['core', ...Array.from({ length: 14 }, (_, i) => `${'d'.repeat(190)}${i}`)].join(
    '/',
  );
  /** @type {Record<string, string>} */
  const files = {};
  for (let i = 0; i < 400; i++) files[`${deep}/${'f'.repeat(200)}${i}.txt`] = `${i}\n`;
  const { root } = setup(files);
  const listed = changedOnBranch(root, 'main', 'w1');
  assert.equal(listed?.length, 400, 'the whole list is read');
  const route = routeToOwner({
    repoRoot: root,
    main: 'main',
    entries: ENTRIES,
    policy,
    records: RECORDS,
  });
  assert.deepEqual(route.toQueue, []);
  assert.deepEqual(
    route.toOwner.map((e) => e.branch),
    ['w1'],
  );
});

test('a file list that cannot be read is null, never empty', () => {
  const { root } = setup({});
  assert.equal(changedOnBranch(root, 'main', 'no-such-branch'), null);
});
