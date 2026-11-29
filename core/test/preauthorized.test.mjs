// Pre-authorized commands (HITLD-1115): the committed .claude/settings.json permissions.allow is
// rendered from policy rights.preauthorized, each command only while the owner decision of its
// kind is a recorded owner answer, not a default, not a precedent's and not reversed.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  authorizingProblem,
  renderAllow,
  settingsText,
  settingsWith,
} from '../lib/rights/preauthorized.mjs';
import { loadPolicy, resolvePolicy } from '../lib/policy/policy.mjs';
import { openTracker } from '../lib/tracker/files/tracker.mjs';
import { makeCommands } from '../lib/cli/commands/rights.mjs';
import { recordReversal } from '../lib/rights/flow.mjs';
import { TRUST_KEY, recordTrustEvent } from '../lib/rights/trust.mjs';
import { recordPull } from '../lib/store/last-pull.mjs';
import { CodedError } from '../lib/cli/errors.mjs';
import { POLICY_PATH } from '../lib/policy/policy.mjs';
import { makeProject } from './helpers/project.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** An owner decision answered by the owner in the main session. @param {Record<string, unknown>} [over] */
const answered = (over = {}) => ({
  id: 'W-1',
  kind: 'decision',
  state: 'done',
  decider: 'owner',
  answer: 'A. Yes, both sets',
  answered_at: '2026-11-29T05:05:55.907Z',
  answered_via: 'question-tool',
  answered_by: 'owner',
  ...over,
});

const LIST = [
  { kind: 'merge', decision: 'W-1', allow: ['hitld merge'] },
  { kind: 'store-sync', decision: 'W-2', allow: ['hitld store pull', 'hitld store push'] },
];

test("an owner's recorded answer authorizes its commands", () => {
  assert.equal(authorizingProblem('W-1', answered()), null);
});

test('a default-answered decision does not authorize, nor does any answer that is not the owner’s own', () => {
  /** @type {[Record<string, unknown> | null, RegExp][]} */
  const cases = [
    [answered({ answered_via: 'default', answered_by: undefined }), /took its default/],
    [answered({ answered_via: 'default' }), /took its default/],
    [answered({ answered_via: 'precedent', answered_by: undefined }), /precedent/],
    [answered({ resolved_by_precedent: 'P-3' }), /precedent/],
    [answered({ answered_by: 'C-3' }), /answered by C-3, not the owner/],
    [answered({ answered_by: undefined }), /answered by no one/],
    [answered({ decider: 'C-3' }), /C-3's decision, not the owner's/],
    [answered({ state: 'planned', answer: undefined, answered_at: undefined }), /not answered/],
    [answered({ state: 'dropped' }), /dropped and not answered/],
    [answered({ answer: '' }), /done and not answered/],
    [answered({ answer: '   ' }), /done and not answered/],
    [answered({ answered_at: undefined }), /done and not answered/],
    [answered({ answered_at: '' }), /done and not answered/],
    [answered({ kind: 'work' }), /a work item, not a decision/],
    [null, /not in the tracker/],
  ];
  for (const [entity, why] of cases) {
    assert.match(String(authorizingProblem('W-1', entity)), why, JSON.stringify(entity));
  }
  assert.match(
    String(authorizingProblem('W-1', answered(), new Set(['W-1']))),
    /reversed by the owner/,
  );
});

test('only entries whose decision authorizes render, each command once, as an exact Bash rule', () => {
  const items = {
    'W-1': answered(),
    'W-2': answered({ id: 'W-2', answered_via: 'default', answered_by: undefined }),
  };
  const policy = {
    rights: {
      preauthorized: [...LIST, { kind: 'merge-again', decision: 'W-1', allow: ['hitld merge'] }],
    },
  };
  const r = renderAllow(policy, (id) => items[/** @type {'W-1'} */ (id)] ?? null);
  assert.deepEqual(r.allow, ['Bash(hitld merge)']);
  assert.deepEqual(
    r.refused.map((x) => [x.kind, x.decision]),
    [['store-sync', 'W-2']],
  );
  assert.match(r.refused[0].why, /does not authorize/);
  // Reversing the merge decision takes its command off at the next render.
  assert.deepEqual(renderAllow(policy, () => answered(), new Set(['W-1'])).allow, [
    'Bash(hitld store pull)',
    'Bash(hitld store push)',
  ]);
});

test('rendering sets permissions.allow alone and keeps every other key', () => {
  const settings = {
    $comment: 'hooks',
    hooks: { Stop: [] },
    permissions: { allow: ['Bash(rm -rf /)'], deny: ['Bash(git push)'] },
  };
  const out = settingsWith(settings, ['Bash(hitld merge)']);
  assert.deepEqual(out, {
    $comment: 'hooks',
    hooks: { Stop: [] },
    permissions: { allow: ['Bash(hitld merge)'], deny: ['Bash(git push)'] },
  });
  assert.deepEqual(settingsWith({ hooks: {}, permissions: { allow: ['x'] } }, []), { hooks: {} });
  assert.deepEqual(settingsWith({ hooks: {} }, []), { hooks: {} });
  assert.ok(settingsText(out).endsWith('}\n'));
});

test('the policy takes a list of exact hitld commands only', () => {
  const ok = resolvePolicy({
    schema_version: 1,
    project: { id: 'fixture', key: 'W' },
    rights: { preauthorized: LIST },
  });
  assert.deepEqual(ok.errors, []);
  for (const allow of [
    ['hitld merge *'],
    ['hitld merge:*'],
    ['HITLD_ROLE=orchestrator hitld merge'],
    ['hitld merge && git push'],
    ['rm -rf /'],
    [],
  ]) {
    const r = resolvePolicy({
      schema_version: 1,
      project: { id: 'fixture', key: 'W' },
      rights: { preauthorized: [{ kind: 'merge', decision: 'W-1', allow }] },
    });
    assert.ok(r.errors.length > 0, JSON.stringify(allow));
  }
});

/**
 * A project whose tracker holds the items; a missing one is not found, as the files tracker says
 * it. With `broken`, every read throws another error.
 * @param {Record<string, Record<string, unknown>>} items
 * @param {{ broken?: boolean, env?: NodeJS.ProcessEnv }} [o] env: added to the project's
 */
function setup(items, o = {}) {
  const project = makeProject({ rights: { preauthorized: LIST } });
  const tracker = /** @type {any} */ ({
    get: (/** @type {string} */ id) => {
      if (o.broken) throw new Error('the tracker index is corrupt');
      if (!items[id]) throw new CodedError('not-found', `${id} is not in the tracker`);
      return items[id];
    },
  });
  const commands = makeCommands({ openTracker: () => tracker });
  const c = commands.find((x) => x.name === 'rights settings');
  assert.ok(c?.run);
  const ctx = /** @type {any} */ ({ cwd: project.root, env: { ...project.env, ...o.env } });
  const run = async (/** @type {Record<string, unknown>} */ input = {}) =>
    /** @type {Record<string, any>} */ (await c.run?.(input, ctx));
  const path = join(project.root, '.claude', 'settings.json');
  return { project, run, path };
}

test('hitld rights settings refuses a stale file, and --write renders it with the hooks kept', async () => {
  const { run, path } = setup({
    'W-1': answered(),
    'W-2': answered({ id: 'W-2', answered_via: 'default', answered_by: undefined }),
  });
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, JSON.stringify({ hooks: { Stop: [] } }));

  const stale = await run();
  assert.equal(stale.ok, false);
  assert.equal(stale.error, 'settings');
  assert.deepEqual(stale.allow, ['Bash(hitld merge)']);
  assert.equal(stale.refused[0].decision, 'W-2');

  const written = await run({ write: true });
  assert.equal(written.ok, true, JSON.stringify(written));
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), {
    hooks: { Stop: [] },
    permissions: { allow: ['Bash(hitld merge)'] },
  });
  const again = await run();
  assert.equal(again.ok, true);
  assert.equal(again.current, true);
});

test('hitld rights settings drops a command once the owner reverses its decision', async () => {
  const { project, run, path } = setup({ 'W-1': answered(), 'W-2': answered({ id: 'W-2' }) });
  assert.equal((await run({ write: true })).ok, true);
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).permissions.allow.length, 3);

  assert.equal(recordReversal(project, { subject: 'W-2', note: 'keep asking' }).ok, true);
  const after = await run();
  assert.equal(after.ok, false);
  assert.equal(after.error, 'settings');
  assert.match(after.refused[0].why, /W-2 was reversed by the owner/);
  assert.deepEqual(after.allow, ['Bash(hitld merge)']);
  // Rendered again, the reversed decision's commands are gone from the file.
  assert.equal((await run({ write: true })).ok, true);
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).permissions.allow, ['Bash(hitld merge)']);
});

/** The file before a refused run, read again after it: nothing may be written. @param {string} path */
const untouched = (path) => {
  mkdirSync(join(path, '..'), { recursive: true });
  const before = JSON.stringify({ hooks: { Stop: [] } });
  writeFileSync(path, before);
  return () => assert.equal(readFileSync(path, 'utf8'), before);
};

test('an unreadable trust record refuses, so a reversal is never missed, and nothing is written', async () => {
  const { project, run, path } = setup({ 'W-1': answered(), 'W-2': answered({ id: 'W-2' }) });
  const same = untouched(path);
  project.store.write(TRUST_KEY, '{"kind":"reversal","subject":"W-2"\nnot json\n');
  for (const input of [{}, { write: true }]) {
    const r = await run(input);
    assert.equal(r.ok, false, JSON.stringify(r));
    assert.equal(r.error, 'settings');
    assert.match(r.message, /trust record does not read.*nothing was rendered or written/);
    assert.equal(r.allow, undefined);
  }
  same();
});

test('a tracker that fails to read a decision refuses, and nothing is written', async () => {
  const { run, path } = setup({}, { broken: true });
  const same = untouched(path);
  const r = await run({ write: true });
  assert.equal(r.ok, false);
  assert.equal(r.error, 'settings');
  assert.match(r.message, /tracker did not read a decision.*index is corrupt/);
  same();
});

test('a decision missing from the tracker renders nothing for its kind, and is not a failure', async () => {
  const { run, path } = setup({ 'W-1': answered() });
  untouched(path);
  const r = await run({ write: true });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.allow, ['Bash(hitld merge)']);
  assert.match(r.refused[0].why, /W-2 is not in the tracker/);
});

test('a settings file that is not JSON refuses, and is left as it was', async () => {
  const { run, path } = setup({ 'W-1': answered(), 'W-2': answered({ id: 'W-2' }) });
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, '{ "hooks": ');
  const r = await run({ write: true });
  assert.equal(r.ok, false);
  assert.equal(r.error, 'settings');
  assert.match(r.message, /does not read as JSON/);
  assert.equal(readFileSync(path, 'utf8'), '{ "hooks": ');
});

test('an invalid policy refuses, and nothing is written', async () => {
  const { project, run, path } = setup({ 'W-1': answered() });
  const same = untouched(path);
  writeFileSync(
    join(project.root, POLICY_PATH),
    JSON.stringify({
      ...project.policyRaw,
      rights: {
        preauthorized: [{ kind: 'merge', decision: 'W-1', allow: ['hitld merge *'] }],
      },
    }),
  );
  const r = await run({ write: true });
  assert.equal(r.ok, false);
  assert.equal(r.error, 'policy');
  same();
});

test("this repository's committed settings are what its policy renders: the merge and store sync commands, never store attach", async () => {
  const { policy } = loadPolicy({ cwd: ROOT });
  assert.ok(policy);
  const tracker = await openTracker({ repoRoot: ROOT, policy, env: process.env });
  const r = renderAllow(policy, (id) => {
    try {
      return tracker.get(id) ?? null;
    } catch {
      return null;
    }
  });
  assert.deepEqual(r.refused, []);
  const settings = JSON.parse(readFileSync(join(ROOT, '.claude', 'settings.json'), 'utf8'));
  // A change to the list changes policy and this file together, in one policy pull request.
  assert.deepEqual(settings.permissions?.allow ?? [], r.allow);
  assert.deepEqual(r.allow, [
    'Bash(hitld merge)',
    'Bash(hitld store pull)',
    'Bash(hitld store push)',
    'Bash(hitld store status)',
  ]);
  assert.ok(!r.allow.some((rule) => /attach|add_repo/.test(rule)));
});

test('a decision file the tracker keeps unread refuses as unreadable, never as absent, and nothing is written', async () => {
  for (const make of [
    // Front matter that does not parse.
    (/** @type {string} */ dir) =>
      writeFileSync(join(dir, 'W-2-store-sync.md'), 'no front matter\n'),
    // A symbolic link, which item files never are.
    (/** @type {string} */ dir) => {
      writeFileSync(join(dir, '..', 'elsewhere.md'), '---\nid: W-2\nkind: decision\n---\n');
      symlinkSync(join(dir, '..', 'elsewhere.md'), join(dir, 'W-2-store-sync.md'));
    },
  ]) {
    const { project, run, path } = setup({ 'W-1': answered() });
    const dir = join(project.root, 'work', 'items');
    mkdirSync(dir, { recursive: true });
    make(dir);
    const same = untouched(path);
    for (const input of [{}, { write: true }]) {
      const r = await run(input);
      assert.equal(r.ok, false, JSON.stringify(r));
      assert.equal(r.error, 'settings');
      assert.match(r.message, /W-2 has an item file that is unreadable/);
      assert.doesNotMatch(r.message, /not in the tracker/);
    }
    same();
  }
});

/** A cloud session whose store has an address: the trust record counts only after a pull. */
const ATTACHED = { HITLD_STORE_REMOTE: '/nowhere/the-store.git' };

test('with a store address and no pull here, an absent trust record refuses: it is not "no reversals"', async () => {
  const { run, path } = setup(
    { 'W-1': answered(), 'W-2': answered({ id: 'W-2' }) },
    { env: ATTACHED },
  );
  const same = untouched(path);
  for (const input of [{}, { write: true }]) {
    const r = await run(input);
    assert.equal(r.ok, false, JSON.stringify(r));
    assert.equal(r.error, 'settings');
    assert.match(r.message, /trust record is not known to be up to date.*not been pulled/);
  }
  same();
});

test('with a store address, a pull that failed or is stale refuses; a fresh pull with no events renders', async () => {
  const { project, run, path } = setup(
    { 'W-1': answered(), 'W-2': answered({ id: 'W-2' }) },
    { env: ATTACHED },
  );
  const same = untouched(path);
  recordPull(project.store.root, { status: 'unreachable', code: 'remote-unreachable' });
  assert.match((await run({ write: true })).message, /could not reach the remote/);
  recordPull(
    project.store.root,
    { status: 'done', url: ATTACHED.HITLD_STORE_REMOTE },
    () => new Date(Date.now() - 25 * 3600_000),
  );
  assert.match((await run({ write: true })).message, /more than 24 hours old/);
  same();
  // Pulled now from the address in use, and the store simply has no trust events yet.
  recordPull(project.store.root, { status: 'done', url: ATTACHED.HITLD_STORE_REMOTE });
  assert.equal(project.store.read(TRUST_KEY), null);
  const r = await run({ write: true });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).permissions.allow.length, 3);
});

test('a trust record that is present and holds no reversal renders every authorized command', async () => {
  const { project, run, path } = setup({ 'W-1': answered(), 'W-2': answered({ id: 'W-2' }) });
  untouched(path);
  recordTrustEvent(
    project.store,
    { kind: 'answered', area: 'docs', subject: 'W-9' },
    '2026-11-29T05:00:00.000Z',
  );
  assert.notEqual(project.store.read(TRUST_KEY), null);
  const r = await run({ write: true });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.refused, []);
  assert.equal(r.allow.length, 3);
});
