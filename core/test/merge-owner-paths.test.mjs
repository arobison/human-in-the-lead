// HITLD-1053 (GitHub issue 671): a merge.owner_paths entry that named a folder ("core/" or
// "core") matched no file, so a branch that changed only files in that folder merged in owner
// mode without the owner seeing it, and nothing warned. An entry that names a folder now holds
// everything under it, as "core/**" does, and `hitld check policy` names every entry that matches
// no file in the repository, with what to write instead.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { main } from '../lib/cli/main.mjs';
import {
  ownerPathGlobs,
  queueProposals,
  underOwnerPaths,
  unmatchedOwnerPaths,
  waitsForOwner,
} from '../lib/merge/owner.mjs';
import { tempDir } from './helpers/tmp.mjs';

const SPELLINGS = ['core/', 'core', 'core/**'];

test('an owner_paths entry naming a folder holds everything under it, as core/** does', () => {
  for (const entry of SPELLINGS) {
    for (const file of ['core/lib/x.mjs', 'core/x.mjs', 'core/a/b/c/d.json']) {
      assert.equal(underOwnerPaths(file, [entry]), true, `${entry} holds ${file}`);
    }
    for (const file of ['corex/a.mjs', 'docs/core/a.md', 'core.mjs', 'skills/x.md']) {
      assert.equal(underOwnerPaths(file, [entry]), false, `${entry} does not hold ${file}`);
    }
  }
  // A bare name holds a file of that name too; "dir/" names only a folder.
  assert.equal(underOwnerPaths('LICENSE', ['LICENSE']), true);
  assert.equal(underOwnerPaths('LICENSE', ['LICENSE/']), false);
  // A glob is read as written: "work/*" holds only the files directly in work/.
  assert.equal(underOwnerPaths('work/a.md', ['work/*']), true);
  assert.equal(underOwnerPaths('work/items/a.md', ['work/*']), false);
  // A folder under globbed folders.
  assert.equal(underOwnerPaths('packages/a/src/x.js', ['packages/*/src/']), true);
  assert.deepEqual(ownerPathGlobs('core/'), ['core/**']);
  assert.deepEqual(ownerPathGlobs('core'), ['core', 'core/**']);
  assert.deepEqual(ownerPathGlobs('core/**'), ['core/**']);
});

test('a branch that changes only core/lib/x.mjs waits for the owner under each spelling, and a ! entry still takes files out', () => {
  for (const entry of SPELLINGS) {
    const policy = { merge: { mode: 'owner', owner_paths: [entry] } };
    assert.equal(waitsForOwner(['core/lib/x.mjs'], policy), true, entry);
    assert.equal(waitsForOwner(['docs/a.md'], policy), false, entry);
    for (const out of ['!core/lib/', '!core/lib', '!core/lib/**']) {
      const less = { merge: { mode: 'owner', owner_paths: [entry, out] } };
      assert.equal(waitsForOwner(['core/lib/x.mjs'], less), false, `${entry} then ${out}`);
      assert.equal(waitsForOwner(['core/bin/x.mjs'], less), true, `${entry} then ${out}`);
    }
  }
  // Read in order: a later folder entry puts back what an earlier "!" took out.
  const back = { merge: { mode: 'owner', owner_paths: ['**', '!work/', 'work/releases'] } };
  assert.equal(waitsForOwner(['work/items/a.md'], back), false);
  assert.equal(waitsForOwner(['work/releases/v1.md'], back), true);
  assert.equal(waitsForOwner(['core/x.mjs'], back), true);
});

// The owner's ruling at review: a take-back entry written as a folder name means the whole
// folder, as a positive one does. An existing "!docs" or "!docs/" used to release nothing.
test('a take-back entry written as a folder name releases everything under it, and a file elsewhere still waits', () => {
  for (const out of ['!docs', '!docs/']) {
    const policy = { merge: { mode: 'owner', owner_paths: ['**', out] } };
    assert.equal(waitsForOwner(['docs/a.md'], policy), false, out);
    assert.equal(waitsForOwner(['docs/a/b.md'], policy), false, out);
    assert.equal(waitsForOwner(['core/lib/x.mjs'], policy), true, out);
    assert.equal(waitsForOwner(['docs/a.md', 'core/lib/x.mjs'], policy), true, out);
  }
});

test('a queue proposal reads a folder entry as the glob it stands for', () => {
  const summary = {
    core: {
      approvals: 3,
      as_presented: 3,
      reverted: 0,
      median_latency_ms: 1,
      clean_run: 3,
      delegated: 0,
      delegated_reverted: 0,
    },
  };
  const areas = [
    { name: 'core', paths: ['core/**'] },
    { name: 'docs', paths: ['docs/**'] },
  ];
  /** @type {Record<string, string[]>} */
  const next = {
    'core/': ['docs/'],
    'core/**': ['docs/'],
    // A bare name also holds a file of that name, which is outside core/**: it stays, and only
    // the area stops waiting.
    core: ['core', 'docs/', '!core/**'],
  };
  for (const entry of SPELLINGS) {
    const [p] = queueProposals(summary, {
      merge: { mode: 'owner', owner_paths: [entry, 'docs/'], propose_queue_after: 3 },
      rights: { areas },
    });
    assert.ok(p, entry);
    assert.deepEqual(
      p.change,
      { 'merge.owner_areas': [], 'merge.owner_paths': next[entry] },
      entry,
    );
  }
});

test('unmatchedOwnerPaths names each entry that matches no file, with what to write instead', () => {
  const files = ['core/lib/x.mjs', 'Docs/guide.md', 'work/items/a.md', 'README.md'];
  const entries = ['core/', 'cor/', 'docs/', 'work/*', '!work/items/', '!build/**', 'README.md'];
  const found = unmatchedOwnerPaths(entries, files);
  assert.deepEqual(
    found.map((u) => u.entry),
    ['cor/', 'docs/', 'work/*', '!build/**'],
  );
  const by = Object.fromEntries(found.map((u) => [u.entry, u.message]));
  assert.match(by['cor/'], /matches no file in the repository, so it holds nothing for the owner/);
  assert.match(by['cor/'], /a folder as "dir\/"/);
  assert.match(by['docs/'], /case-sensitive: the repository spells it "Docs"/);
  assert.match(by['work/*'], /write "work\/" to hold everything under it/);
  assert.match(by['!build/**'], /takes nothing out/);
});

/** @param {string} cwd @param {...string} args */
const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
    cwd,
    encoding: 'utf8',
  }).trim();

/** A repository with a policy.json and a few files. @param {Record<string, unknown>} merge */
function repo(merge) {
  const root = realpathSync(tempDir('hitld-owner-paths-'));
  git(root, 'init', '-q', '-b', 'main');
  const all = {
    '.human-in-the-lead/policy.json': JSON.stringify({
      schema_version: 1,
      project: { id: 'owner-paths', key: 'W' },
      merge,
    }),
    'core/lib/x.mjs': 'export {};\n',
    'work/items/a.md': '# a\n',
  };
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'start');
  return root;
}

/** @param {string} cwd */
async function checkPolicy(cwd) {
  let out = '';
  const code = await main(['check', 'policy'], {
    out: (t) => (out += t),
    err: () => {},
    cwd,
    env: { PATH: process.env.PATH ?? '', XDG_DATA_HOME: join(cwd, '..', 'data') },
  });
  return { code, result: /** @type {Record<string, any>} */ (JSON.parse(out)) };
}

test('hitld check policy warns about each owner_paths entry that matches no file, and not about the rest', async () => {
  const r = await checkPolicy(
    repo({ mode: 'owner', owner_paths: ['core/', 'core', 'src/', '!work/', '!build/**'] }),
  );
  assert.equal(r.code, 0, 'a warning, not an error');
  assert.equal(r.result.ok, true);
  const named = (r.result.warnings ?? []).filter((/** @type {string} */ w) =>
    w.includes('merge.owner_paths entry'),
  );
  assert.equal(named.length, 2, JSON.stringify(r.result.warnings));
  assert.match(named[0], /"src\/" matches no file/);
  assert.match(named[1], /"!build\/\*\*" matches no file/);

  const clean = await checkPolicy(repo({ mode: 'owner', owner_paths: ['**', '!work/'] }));
  assert.ok(
    !(clean.result.warnings ?? []).some((/** @type {string} */ w) => w.includes('owner_paths')),
    JSON.stringify(clean.result.warnings),
  );
});
