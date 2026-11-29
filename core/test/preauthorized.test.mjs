// Pre-authorized commands (HITLD-1115): the committed .claude/settings.json permissions.allow is
// rendered from policy rights.preauthorized, each command only while the owner decision of its
// kind is a recorded owner answer, not a default, not a precedent's and not reversed.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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

/** @param {Record<string, Record<string, unknown>>} items */
function setup(items) {
  const project = makeProject({ rights: { preauthorized: LIST } });
  const tracker = /** @type {any} */ ({
    get: (/** @type {string} */ id) => {
      if (!items[id]) throw new Error(`no item ${id}`);
      return items[id];
    },
  });
  const commands = makeCommands({ openTracker: () => tracker });
  const c = commands.find((x) => x.name === 'rights settings');
  assert.ok(c?.run);
  const ctx = /** @type {any} */ ({ cwd: project.root, env: project.env });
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
