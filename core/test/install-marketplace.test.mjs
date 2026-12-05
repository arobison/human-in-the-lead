// hitld install and the committed marketplace source (HITLD-263, GitHub issues 121 and 787): an
// install run without --ref keeps a marketplace source .claude/settings.json already has, and says
// so, instead of replacing a pinned tag with a path on this machine. It writes a directory source
// only when there is none, or when --marketplace asks for one.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MARKETPLACE, install } from '../lib/install/install.mjs';
import { tempDir } from './helpers/tmp.mjs';

const CHECKOUT = fileURLToPath(new URL('../../', import.meta.url));
const PINNED = { source: 'github', repo: 'example/human-in-the-lead', ref: 'v0.1.0-rc.1' };

/** A fresh git repository with no hitld files in it. */
function repo() {
  const root = tempDir('hitld-install-marketplace-');
  execFileSync('git', ['init', '-q', root]);
  return root;
}

/** @param {string} root @param {Record<string, unknown>} input */
const run = (root, input) => install(input, { cwd: root, env: { PATH: process.env.PATH } });

/** @param {string} root */
const settings = (root) => JSON.parse(readFileSync(join(root, '.claude', 'settings.json'), 'utf8'));

/** @param {string} root */
const source = (root) => settings(root).extraKnownMarketplaces[MARKETPLACE].source;

test('an install without --ref keeps the pinned marketplace source, with or without --statusline', () => {
  for (const extra of [{}, { statusline: true }]) {
    const root = repo();
    const first = run(root, { key: 'W', ref: PINNED.ref, repo: PINNED.repo });
    assert.equal(first.ok, true, JSON.stringify(first));
    assert.deepEqual(source(root), PINNED);
    const before = readFileSync(join(root, '.claude', 'settings.json'), 'utf8');

    const again = run(root, extra);
    assert.equal(again.ok, true, JSON.stringify(again));
    assert.deepEqual(source(root), PINNED, `the pin moved (${JSON.stringify(extra)})`);
    assert.equal(
      readFileSync(join(root, '.claude', 'settings.json'), 'utf8'),
      before,
      'settings.json is unchanged',
    );
    const done = /** @type {Record<string, string>} */ (again.done);
    assert.match(done.marketplace, /kept/, 'the result says the source was kept');
    assert.match(done.marketplace, /v0\.1\.0-rc\.1/, 'and names the pin');
    const warnings = /** @type {string[]} */ (again.warnings);
    assert.ok(
      !warnings.some((w) => /a path on this machine/.test(w)),
      'no machine-path warning when nothing was written',
    );
    const next = /** @type {string[]} */ (again.next);
    assert.ok(!next.some((n) => /marketplace add/.test(n)), 'no marketplace add for a github pin');
  }
});

test('an install without --ref writes a directory source when there is none', () => {
  const root = repo();
  const r = run(root, { key: 'W', marketplace: CHECKOUT });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(source(root), { source: 'directory', path: resolve(CHECKOUT) });
  assert.match(/** @type {Record<string, string>} */ (r.done).marketplace, /directory/);
  assert.ok(/** @type {string[]} */ (r.warnings).some((w) => /a path on this machine/.test(w)));
});

test('--marketplace replaces an existing pin on purpose; --ref moves it', () => {
  const root = repo();
  assert.equal(run(root, { key: 'W', ref: PINNED.ref, repo: PINNED.repo }).ok, true);
  const dir = run(root, { marketplace: CHECKOUT });
  assert.equal(dir.ok, true, JSON.stringify(dir));
  assert.deepEqual(source(root), { source: 'directory', path: resolve(CHECKOUT) });

  // A directory source is kept like any other when neither --ref nor --marketplace is given.
  const kept = run(root, {});
  assert.equal(kept.ok, true, JSON.stringify(kept));
  assert.deepEqual(source(root), { source: 'directory', path: resolve(CHECKOUT) });

  const moved = run(root, { ref: 'v0.1.0-rc.2', repo: PINNED.repo });
  assert.equal(moved.ok, true, JSON.stringify(moved));
  assert.deepEqual(source(root), { ...PINNED, ref: 'v0.1.0-rc.2' });
  assert.equal(settings(root).extraKnownMarketplaces[MARKETPLACE].autoUpdate, false);
});

/** @param {string} root @param {unknown} entry a marketplace entry written before install runs */
function seed(root, entry) {
  mkdirSync(join(root, '.claude'), { recursive: true });
  writeFileSync(
    join(root, '.claude', 'settings.json'),
    JSON.stringify({ extraKnownMarketplaces: { [MARKETPLACE]: entry } }, null, 2) + '\n',
  );
}

test('a kept directory source that is not a marketplace checkout is kept with a warning and no add hint', () => {
  const root = repo();
  const stale = { source: 'directory', path: '/nonexistent/old-checkout' };
  seed(root, { source: stale, autoUpdate: false });
  const r = run(root, { key: 'W' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(source(root), stale, 'the source is kept');
  assert.match(/** @type {Record<string, string>} */ (r.done).marketplace, /kept/);
  const warnings = /** @type {string[]} */ (r.warnings);
  assert.ok(
    warnings.some((w) => w.includes('/nonexistent/old-checkout') && /not a marketplace/.test(w)),
    JSON.stringify(warnings),
  );
  const next = /** @type {string[]} */ (r.next);
  assert.ok(!next.some((n) => /marketplace add/.test(n)), 'no add hint for a path that is not one');

  // A kept directory source that is a checkout gets the add hint and no such warning.
  const good = repo();
  seed(good, { source: { source: 'directory', path: resolve(CHECKOUT) }, autoUpdate: false });
  const g = run(good, { key: 'W' });
  assert.equal(g.ok, true, JSON.stringify(g));
  assert.ok(!(/** @type {string[]} */ (g.warnings).some((w) => /not a marketplace/.test(w))));
  assert.ok(/** @type {string[]} */ (g.next).some((n) => /marketplace add/.test(n)));
});

test('a malformed entry is replaced, and a warning names what it held', () => {
  const cases = [
    { name: 'a string source', entry: { source: 'not-an-object', extra: 'kept-by-hand' } },
    { name: 'an array source', entry: { source: ['a', 'b'], extra: 'kept-by-hand' } },
    { name: 'an empty source', entry: { source: {}, extra: 'kept-by-hand' } },
    { name: 'a source with no kind', entry: { source: { repo: 'x/y' }, extra: 'kept-by-hand' } },
  ];
  for (const c of cases) {
    const root = repo();
    seed(root, c.entry);
    const r = run(root, { key: 'W', marketplace: CHECKOUT });
    assert.equal(r.ok, true, `${c.name}: ${JSON.stringify(r)}`);
    assert.deepEqual(source(root), { source: 'directory', path: resolve(CHECKOUT) }, c.name);
    assert.equal(settings(root).extraKnownMarketplaces[MARKETPLACE].extra, undefined, c.name);
    const warnings = /** @type {string[]} */ (r.warnings);
    assert.ok(
      warnings.some((w) => /malformed/.test(w) && w.includes(JSON.stringify(c.entry))),
      `${c.name}: ${JSON.stringify(warnings)}`,
    );
  }
  // A well-formed entry is not called malformed.
  const root = repo();
  const ok = run(root, { key: 'W', ref: PINNED.ref, repo: PINNED.repo });
  assert.ok(!(/** @type {string[]} */ (ok.warnings).some((w) => /malformed/.test(w))));
});
