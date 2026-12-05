import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { resolvePolicy } from '../lib/policy/policy.mjs';
import { sizeItem } from '../lib/dispatch/sizing.mjs';
import { awaitingMerge, planDispatch, queuedBranches, slotsText } from '../lib/dispatch/plan.mjs';
import { renderBrief } from '../lib/dispatch/brief.mjs';
import { runDispatchLoop } from '../lib/dispatch/loop.mjs';
import { startRun } from '../lib/run/run.mjs';
import { appendEvent, readLedger } from '../lib/ledger/ledger.mjs';
import { catchUp } from '../lib/run/pulled.mjs';
import { openStore } from '../lib/store/store.mjs';
import { createFakeAdapter, FAKE_PROFILES } from '../harness/fake/fake.mjs';
import { checkHarnessAdapter } from '../harness/interface.mjs';
import { ContractCall, createClaudeCodeAdapter } from '../harness/claude-code/adapter.mjs';
import { instructionFor } from '../harness/claude-code/instructions.mjs';
import { LAUNCHER } from '../harness/claude-code/launch.mjs';
import { headlessCompletion, subagentCompletion } from '../harness/claude-code/completion.mjs';
import { recordStatusLine } from '../harness/claude-code/statusline.mjs';
import { staleFiles } from '../lib/packaging/build.mjs';
import { memoryStore } from './helpers/memory-store.mjs';
import { STATUS_INPUT, git, item, makeConsumer, put, report } from './orchestrator-fixture.mjs';

const policy = (/** @type {Record<string, unknown>} */ extra = {}) => {
  const { policy: p, errors } = resolvePolicy({
    schema_version: 1,
    project: { id: 'test', key: 'W' },
    ...extra,
  });
  if (!p) throw new Error(JSON.stringify(errors));
  return p;
};

const BODY1 = '\n## Done when\n\n`npm test` passes.\n\n## Plan\n\nChange `src/a.js`.\n';
const BODY2 =
  '\n## Done when\n\nThe cache is faster.\n\n## Plan\n\nSee [the design](docs/d.md#3).\n';

// --- Sizing --------------------------------------------------------------------------------

test('sizing: tier 1 for mechanical work, 2 inside a plan, 3 without one, 0 for tracker edits', () => {
  const p = policy();
  const base = { kind: 'work', state: 'planned', classification: 'public' };
  assert.equal(sizeItem({ ...base, id: 'W-1', touches: ['src/a.js'], body: BODY1 }, p).tier, 1);
  assert.equal(sizeItem({ ...base, id: 'W-2', touches: ['src/**'], body: BODY2 }, p).tier, 2);
  assert.equal(
    sizeItem({ ...base, id: 'W-3', touches: ['src/a.js'], body: '\nNo plan.\n' }, p).tier,
    3,
  );
  assert.equal(
    sizeItem({ ...base, id: 'W-4', touches: ['work/items/W-9.md'], body: BODY1 }, p).tier,
    0,
  );
  const hinted = sizeItem(
    { ...base, id: 'W-5', tier_override: 3, touches: ['src/a.js'], body: BODY1 },
    p,
  );
  assert.equal(hinted.tier, 3);
  assert.match(hinted.reasons[0], /tier_override/);
});

test('sizing: an owner-review area asks for a review pack and does not force tier 3', () => {
  const p = policy({ dispatch: { owner_review_areas: ['ui'] } });
  const base = { kind: 'work', state: 'planned', classification: 'public', area: 'ui' };
  const s = sizeItem({ ...base, id: 'W-1', touches: ['src/a.js'], body: BODY1 }, p);
  assert.equal(s.tier, 1, 'mechanical work stays tier 1');
  assert.equal(s.owner_review, 'ui');
  assert.match(s.reasons.at(-1) ?? '', /reviewed in person: the brief asks for a review pack/);
  const brief = renderBrief({
    item: { ...base, id: 'W-1', touches: ['src/a.js'], body: BODY1 },
    sizing: s,
    dispatch: 'D-1',
    branch: 'hitld/W-1-x',
    policy: p,
    isolation: 'worktree',
  });
  assert.match(brief, /Owner review: the owner reviews ui in person\. Prepare a review pack/);
  // HITLD-764: inline question JSON holds words the executor guard reads as commands.
  assert.match(
    brief,
    /hitld rights who and hitld precedent match as a JSON file with --file <path>/,
  );
  assert.match(brief, /never as inline JSON/);
  const other = sizeItem(
    { ...base, area: 'api', id: 'W-2', touches: ['src/a.js'], body: BODY1 },
    p,
  );
  assert.equal(other.owner_review, null);
  assert.doesNotMatch(
    renderBrief({
      item: { ...base, id: 'W-2', touches: ['src/a.js'], body: BODY1 },
      sizing: other,
      dispatch: 'D-2',
      branch: 'hitld/W-2-x',
      policy: p,
      isolation: 'worktree',
    }),
    /Owner review/,
  );
});

test('sizing: up one for blast radius, down one for familiar ground, estimates from history', () => {
  const p = policy({
    rights: {
      areas: [
        { name: 'ui', paths: ['src/ui/**'] },
        { name: 'core', paths: ['src/core/**'] },
      ],
    },
  });
  const base = { kind: 'work', state: 'planned', classification: 'public', body: BODY1 };
  const sensitive = sizeItem({ ...base, id: 'W-1', touches: ['package.json'] }, p);
  assert.equal(sensitive.tier, 2);
  assert.match(sensitive.reasons.join(' '), /sensitive path/);
  const cross = sizeItem({ ...base, id: 'W-2', touches: ['src/ui/a.js', 'src/core/b.js'] }, p);
  assert.equal(cross.tier, 2);
  assert.match(cross.reasons.join(' '), /spans areas core, ui/);

  const history = Array.from({ length: 6 }, () => ({
    area: 'ui',
    kind: 'work',
    tier: 1,
    tokens: 40000,
    firstPass: true,
  }));
  const familiar = sizeItem(
    { ...base, id: 'W-3', touches: ['src/ui/**'], body: BODY2 },
    p,
    history,
  );
  assert.equal(familiar.tier, 1);
  assert.match(familiar.reasons.join(' '), /familiar ground/);
  assert.equal(familiar.estimate_tokens, 40000);
  assert.equal(familiar.estimate_source, 'history');
  const fresh = sizeItem({ ...base, id: 'W-4', touches: ['src/core/a.js', 'src/core/b.js'] }, p);
  assert.equal(fresh.estimate_source, 'default');
  assert.equal(fresh.estimate_tokens, 75000);
});

// --- The plan ------------------------------------------------------------------------------

/** @param {string} id @param {Record<string, unknown>} [extra] */
const ready = (id, extra = {}) => ({
  id,
  kind: 'work',
  state: 'planned',
  classification: 'public',
  touches: [`src/${id}.js`],
  body: BODY1,
  ...extra,
});
const always = () => ({ mode: 'normal', allow: true, reason: 'ok' });

test('plan: the cap, serial resources, overlap, the gate and a degraded harness', () => {
  const p = policy();
  const items = [
    ready('W-1', { serial: ['gpu'] }),
    ready('W-2', { serial: ['gpu'] }),
    ready('W-3'),
    ready('W-4', { touches: ['src/run.js'] }),
    ready('W-5'),
  ];
  const sizes = new Map(items.map((i) => [i.id, sizeItem(i, p)]));
  const r = planDispatch({
    queue: items,
    sizes,
    running: [{ dispatch: 'D-9', item: 'W-9', serial_resources: [], touches: ['src/run.js'] }],
    cap: 3,
    capabilities: FAKE_PROFILES.full,
    gate: always,
  });
  assert.deepEqual(
    r.start.map((s) => s.item),
    ['W-1', 'W-3'],
  );
  // W-2 needs the gpu W-1 is only proposed for: it waits behind W-1 and is not held.
  assert.deepEqual(
    r.held.map((h) => [h.item, h.reason]),
    [['W-4', 'overlap']],
  );
  assert.equal(r.waiting, 2);
  assert.equal(r.free, 2, 'the proposals take no slot: cap 3, one running');
  assert.equal(r.slots, 'cap 3, 1 running (D-9 on W-9), 2 free');

  const minimal = planDispatch({
    queue: items.slice(2),
    sizes,
    running: [],
    cap: 3,
    capabilities: FAKE_PROFILES.minimal,
    gate: always,
  });
  assert.equal(minimal.cap, 1);
  assert.equal(minimal.start.length, 1);

  const stopped = planDispatch({
    queue: items,
    sizes,
    running: [],
    cap: 3,
    capabilities: FAKE_PROFILES.full,
    gate: () => ({ mode: 'stop', allow: false, reason: 'at the reserve', notify_owner: true }),
  });
  assert.equal(stopped.start.length, 0);
  assert.equal(stopped.gate.notify_owner, true);
  assert.ok(stopped.held.every((h) => h.reason === 'quota'));
});

test('plan: proposals hold nothing; a running dispatch holds its serial resources and slot (HITLD-153)', () => {
  const p = policy();
  const items = [
    ready('W-1', { touches: ['src/run.js'], serial: ['db'] }),
    ready('W-2', { touches: ['src/run.js'] }),
    ready('W-3', { serial: ['db'] }),
  ];
  const sizes = new Map(items.map((i) => [i.id, sizeItem(i, p)]));
  const base = { sizes, cap: 2, capabilities: FAKE_PROFILES.full, gate: always };
  // Nothing runs: W-1 is proposed; W-2 and W-3 clash only with that proposal, so they wait
  // and are not held, and both slots are free.
  const idle = planDispatch({ ...base, queue: items, running: [] });
  assert.deepEqual(
    idle.start.map((s) => s.item),
    ['W-1'],
  );
  assert.deepEqual(idle.held, []);
  assert.equal(idle.waiting, 2);
  // Two proposals whose touches overlap are not offered together, and the plan says why
  // (HITLD-995); W-3 shares only the serial resource, which waits as before.
  assert.deepEqual(idle.not_together, [
    {
      item: 'W-2',
      with: ['W-1'],
      why: '100% of its touches overlap W-1, proposed in this plan (dispatch.serialize_overlap_share 0.5): it waits for a later plan',
    },
  ]);
  assert.equal(idle.free, 2);
  assert.equal(idle.slots, 'cap 2, 0 running, 2 free');
  // Planned alone, as dispatch start plans it, W-2 starts although W-1 ranks first.
  const alone = planDispatch({ ...base, queue: [items[1]], running: [] });
  assert.deepEqual(
    alone.start.map((s) => s.item),
    ['W-2'],
  );
  // Once W-1 runs, it holds the db and its touches: W-2 and W-3 are held, and say by whom.
  const busy = planDispatch({
    ...base,
    queue: items.slice(1),
    running: [{ dispatch: 'D-1', item: 'W-1', serial_resources: ['db'], touches: ['src/run.js'] }],
  });
  assert.deepEqual(
    busy.held.map((h) => [h.item, h.reason, h.why]),
    [
      ['W-2', 'overlap', '100% of its touches overlap running work'],
      ['W-3', 'serial', 'db is held by a running dispatch (D-1 on W-1)'],
    ],
  );
  // Both slots taken: the words name the holders and what frees one.
  assert.equal(
    slotsText(2, [
      { dispatch: 'D-1', item: 'W-1' },
      { dispatch: 'D-2', item: 'W-5' },
    ]),
    'cap 2, 2 running (D-1 on W-1, D-2 on W-5), 0 free: a slot frees when one of them reports or is abandoned',
  );
});

test('awaiting merge: a verified branch waits until it merges, is reverted or abandoned (HITLD-153)', () => {
  const pass = (/** @type {string} */ d, /** @type {string} */ id) => [
    { id: `reported-${d}`, event: 'reported', dispatch: d, item: id, result: 'done' },
    { id: `verified-${d}`, event: 'verified', item: id, result: 'pass', branch: `hitld/${id}-x` },
  ];
  const events = [...pass('D-1', 'W-1'), ...pass('D-2', 'W-2')];
  assert.deepEqual(
    awaitingMerge(events).map((a) => [a.item, a.dispatch, a.branch, a.sent_back]),
    [
      ['W-1', 'D-1', 'hitld/W-1-x', false],
      ['W-2', 'D-2', 'hitld/W-2-x', false],
    ],
  );
  // Sent back by the merge queue: still awaiting, for the follow-up, not a fresh dispatch.
  const sentBack = [...events, { id: 'v-f', event: 'verified', item: 'W-1', result: 'fail' }];
  assert.equal(awaitingMerge(sentBack)[0].sent_back, true);
  // Merged, reverted or abandoned: no longer awaiting, and the tracker decides again.
  for (const end of [
    { id: 'm', event: 'merged', item: 'W-1' },
    { id: 'r', event: 'reverted', item: 'W-1' },
    { id: 'a', event: 'abandoned', dispatch: 'D-3', item: 'W-1' },
    { id: 'u', event: 'unclaimed', item: 'W-1' },
  ]) {
    assert.deepEqual(
      awaitingMerge([...events, end]).map((a) => a.item),
      ['W-2'],
      end.event,
    );
  }
  // A correction of the pass (the owner dropped the branch) releases the item too.
  const dropped = [
    ...events,
    { id: 'c', event: 'verified', item: 'W-1', result: 'fail', corrects: 'verified-D-1' },
  ];
  assert.deepEqual(
    awaitingMerge(dropped).map((a) => a.item),
    ['W-2'],
  );
  // A partial or blocked report queues nothing: the item is planned as before.
  assert.deepEqual(
    awaitingMerge([
      { id: 'x', event: 'reported', dispatch: 'D-4', item: 'W-4', result: 'partial' },
    ]),
    [],
  );
});

test('queued branches: abandoning a dispatch frees its slot, not its queued branch (HITLD-978)', () => {
  const events = [
    { id: 'reported-D-1', event: 'reported', dispatch: 'D-1', item: 'W-1', result: 'done' },
    { id: 'verified-D-1', event: 'verified', item: 'W-1', result: 'pass', branch: 'hitld/W-1-x' },
  ];
  // The watchdog's pair: the ledger's wait ends, the queued branch does not.
  const abandoned = [
    ...events,
    { id: 'a', event: 'abandoned', dispatch: 'D-2', item: 'W-1' },
    { id: 'u', event: 'unclaimed', item: 'W-1' },
  ];
  assert.deepEqual(awaitingMerge(abandoned), []);
  assert.deepEqual(
    queuedBranches(abandoned).map((a) => [a.item, a.dispatch, a.branch, a.verified]),
    [['W-1', 'D-1', 'hitld/W-1-x', 'verified-D-1']],
  );
  // Sent back, then its follow-up abandoned: still queued, marked sent back.
  const sentBack = [
    ...events,
    { id: 'v-f', event: 'verified', item: 'W-1', result: 'fail' },
    { id: 'a', event: 'abandoned', dispatch: 'D-2', item: 'W-1' },
  ];
  assert.equal(queuedBranches(sentBack)[0].sent_back, true);
  // Merged, reverted, or the pass corrected (the owner dropped the branch): no longer queued.
  for (const end of [
    { id: 'm', event: 'merged', item: 'W-1' },
    { id: 'r', event: 'reverted', item: 'W-1' },
    { id: 'c', event: 'verified', item: 'W-1', result: 'fail', corrects: 'verified-D-1' },
  ]) {
    assert.deepEqual(queuedBranches([...abandoned, end]), [], end.event);
  }
});

test('a fix for a stuck merge takes one slot past the economize cap; a plain item does not (HITLD-978)', () => {
  const p = policy();
  const items = [ready('W-1'), ready('W-2')];
  const sizes = new Map(items.map((i) => [i.id, sizeItem(i, p)]));
  const economize = () => ({
    mode: 'economize',
    allow: true,
    reason: 'economize: low headroom',
    economize: { reduce_concurrency: true },
  });
  // A cap of 2, economized to 1, and the one slot taken by work that is not the fix.
  const running = [
    { dispatch: 'D-1', item: 'W-9', serial_resources: [], touches: ['src/nine.js'] },
  ];
  const at = (/** @type {Record<string, unknown>} */ o) =>
    planDispatch({
      queue: [items[0]],
      sizes,
      running,
      cap: 2,
      capabilities: FAKE_PROFILES.full,
      gate: economize,
      ...o,
    });
  const plain = at({});
  assert.equal(plain.cap, 1);
  assert.deepEqual(plain.start, []);
  assert.equal(plain.waiting, 1);
  const fix = at({ mergeFix: true });
  assert.equal(fix.cap, 1);
  assert.deepEqual(
    fix.start.map((s) => s.item),
    ['W-1'],
  );
  assert.match(
    fix.start[0].notes.join('; '),
    /fixes a stuck merge: it takes a slot past the cap of 1/,
  );
  // One past only: with a fix already past the cap, a second waits.
  const second = at({
    mergeFix: true,
    running: [...running, { dispatch: 'D-2', item: 'W-2', serial_resources: [], touches: [] }],
  });
  assert.deepEqual(second.start, []);
  // A harness that runs one executor at a time has no slot past the cap.
  const single = at({ mergeFix: true, capabilities: FAKE_PROFILES.minimal });
  assert.deepEqual(single.start, []);
});

test('the brief points rather than restates', () => {
  const p = policy({ dispatch: { brief_kb: { cache: ['kb/areas/cache.md'] } } });
  const it = {
    ...ready('W-7'),
    area: 'cache',
    path: 'work/items/W-7-x.md',
    body: BODY2 + '\nA long secret paragraph of item text.\n',
  };
  const brief = renderBrief({
    item: it,
    sizing: sizeItem(it, p),
    dispatch: 'D-4',
    branch: 'hitld/W-7-x',
    policy: p,
    isolation: 'worktree',
  });
  assert.match(brief, /Read work\/items\/W-7-x.md and the plan it points to \(docs\/d.md#3\)/);
  assert.match(brief, /kb\/areas\/cache.md/);
  assert.match(brief, /HITLD_DISPATCH=D-4 HITLD_PROJECT_ID=test HITLD_ROLE=executor/);
  assert.doesNotMatch(brief, /secret paragraph/);
});

// --- The dispatch cycle --------------------------------------------------------------------

const DONE = (/** @type {string} */ id) =>
  report({ item: id, sha: 'abc1234', branch: `hitld/${id}` });

for (const profile of /** @type {const} */ (['full', 'minimal'])) {
  test(`the dispatch cycle refills on completion, never past the cap (${profile})`, async () => {
    const store = memoryStore();
    const run = startRun(store, { session: 's', host: 'h' });
    const adapter = createFakeAdapter({
      capabilities: FAKE_PROFILES[profile],
      respond: (req) => ({
        report: DONE(req.item),
        usage: { tokens: 1000, toolCalls: 3, durationMs: 50 },
      }),
    });
    const items = [
      ready('W-1'),
      ready('W-2'),
      ready('W-3'),
      ready('W-4', { needs: ['W-1'] }),
      ready('W-5'),
    ];
    const r = await runDispatchLoop({ run, adapter, policy: policy(), items, cap: 2 });
    assert.deepEqual(r.remaining, []);
    assert.equal(r.dispatches, 5);
    assert.ok(r.maxRunning <= (profile === 'full' ? 2 : 1));
    const onComplete = adapter.calls.filter((c) => c.method === 'onComplete').length;
    assert.equal(onComplete, 5, 'one wait per dispatch: no polling');
    // W-4 waits for W-1.
    const order = r.trace.filter((t) => t.step === 'dispatch').map((t) => t.item);
    assert.ok(order.indexOf('W-4') > order.indexOf('W-1'));
    const events = readLedger(store).events;
    assert.equal(events.filter((e) => e.event === 'reported').length, 5);
    assert.equal(run.state.in_flight.length, 0);
  });
}

// --- The Claude Code adapter ---------------------------------------------------------------

test('the Claude Code adapter: a valid adapter whose calls are instructions for the main session', async () => {
  const bare = createClaudeCodeAdapter();
  assert.deepEqual(checkHarnessAdapter(bare), []);
  const request = /** @type {import('../harness/interface.mjs').DispatchRequest} */ ({
    dispatch: 'D-3',
    item: 'W-1',
    brief: 'You are implementing W-1',
    tier: 1,
    role: 'executor',
    model: 'small',
    effort: 'medium',
    isolation: 'worktree',
    classification: 'internal',
  });
  await assert.rejects(
    bare.dispatch(request),
    (e) => e instanceof ContractCall && e.instruction.tool === 'Agent',
  );
  await assert.rejects(bare.dispatch({ ...request, classification: 'secret' }), /secret/);

  const call = instructionFor(request);
  assert.equal(call.tool, 'Agent');
  assert.deepEqual(call.input, {
    subagent_type: 'human-in-the-lead:executor-tier1',
    description: 'D-3 W-1',
    name: 'D-3',
    prompt: 'You are implementing W-1',
    model: 'sonnet',
    effort: 'medium',
    isolation: 'worktree',
    run_in_background: true,
  });
  const headless = instructionFor(
    { ...request, tier: 3, model: 'large', effort: 'high' },
    {
      worktree: '/w/D 3',
      briefPath: '/s/b.md',
      resultPath: '/s/r.json',
      pidPath: '/s/r.pid',
      env: { HITLD_PROJECT_ID: 'p', HITLD_ROLE: 'executor' },
    },
  );
  assert.equal(headless.tool, 'Bash');
  // A durable process (HITLD-746): the launcher starts it in its own process group.
  assert.equal(
    String(headless.input.command),
    `cd '/w/D 3' && HITLD_DISPATCH=D-3 HITLD_PROJECT_ID=p HITLD_ROLE=executor node ${LAUNCHER} --credential claude-code --pid /s/r.pid --in /s/b.md --out /s/r.json --err /s/r.stderr -- claude -p --output-format stream-json --verbose --model opus --effort high --permission-mode acceptEdits`,
  );
  assert.equal(headless.input.run_in_background, false);

  /** @type {string[]} */
  const said = [];
  const driven = createClaudeCodeAdapter({
    driver: { start: async () => 'agent-77', say: async (t) => (said.push(t), 'm1') },
  });
  const handle = await driven.dispatch(request);
  assert.deepEqual(handle, { dispatch: 'D-3', harness: 'claude-code', ref: 'agent-77' });
  const waiting = driven.onComplete(handle);
  driven.deliver('D-3', {
    kind: 'subagent',
    text: `${DONE('W-1')}\n<usage>total_tokens: 1234\ntool_uses: 9\nduration_ms: 5000</usage>`,
  });
  const c = await waiting;
  assert.deepEqual(c.usage, { tokens: 1234, toolCalls: 9, durationMs: 5000 });
  assert.match(c.report, /^item: W-1/);
  await driven.notify({ text: 'later', classification: 'internal' }, 'digest');
  await driven.ask({ decision: 'W-9', text: 'Which?', classification: 'internal' });
  assert.deepEqual(said, ['Which?']);
  assert.equal(driven.held().length, 1);
});

test('completions: the headless JSON result and the subagent notification', () => {
  const h = headlessCompletion(
    JSON.stringify({
      type: 'result',
      subtype: 'success',
      result: 'item: W-1',
      session_id: 'abc',
      total_cost_usd: 0.5,
      duration_ms: 900,
      usage: {
        input_tokens: 10,
        output_tokens: 20,
        cache_creation_input_tokens: 5,
        cache_read_input_tokens: 1_882_000,
      },
    }),
  );
  // Output plus fresh input (uncached and cache writes); the cache reads are not a cost (HITLD-436).
  assert.deepEqual(h.usage, { tokens: 35, toolCalls: null, durationMs: 900 });
  assert.equal(h.sessionId, 'abc');
  assert.equal(h.usageSource, 'documented');
  const s = subagentCompletion({ text: 'item: W-1' });
  assert.equal(s.usage, null);
  assert.equal(s.usageSource, 'none');
});

// --- The plugin ----------------------------------------------------------------------------

test('the plugin is built from the current sources', () => {
  assert.deepEqual(staleFiles(), []);
});

const HOOKS = fileURLToPath(new URL('../harness/claude-code/hooks/', import.meta.url));
/** @param {string} script @param {unknown} input @param {NodeJS.ProcessEnv} [env] */
const hook = (script, input, env = {}) =>
  spawnSync(process.execPath, [join(HOOKS, script)], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    // Outside any checkout: the guard also reads the checkout for a claim (HITLD-781).
    cwd: tmpdir(),
    env: { PATH: process.env.PATH, ...env },
  });

test('hooks: the report check blocks an executor without a report, once; the guard stops a push', () => {
  const bad = hook('report-check.mjs', {
    agent_type: 'human-in-the-lead:executor-tier1',
    last_assistant_message: 'All done!',
  });
  assert.equal(JSON.parse(bad.stdout).decision, 'block');
  assert.match(JSON.parse(bad.stdout).reason, /item is missing/);
  const again = hook('report-check.mjs', {
    agent_type: 'human-in-the-lead:executor-tier1',
    last_assistant_message: 'x',
    stop_hook_active: true,
  });
  assert.equal(again.stdout, '');
  const good = hook('report-check.mjs', {
    agent_type: 'human-in-the-lead:executor-tier2',
    last_assistant_message: DONE('W-1'),
  });
  assert.equal(good.stdout, '');
  const owner = hook('report-check.mjs', { last_assistant_message: 'hello' });
  assert.equal(owner.stdout, '');
  const headless = hook(
    'report-check.mjs',
    { last_assistant_message: 'hello' },
    { HITLD_DISPATCH: 'D-4' },
  );
  assert.equal(JSON.parse(headless.stdout).decision, 'block');
  // The same for a dispatch ID unique by construction (HITLD-74): still an executor.
  const unique = { HITLD_DISPATCH: 'D-01KAH2Q7RS4XV9TB' };
  assert.equal(
    JSON.parse(hook('report-check.mjs', { last_assistant_message: 'hello' }, unique).stdout)
      .decision,
    'block',
  );
  const uniquePush = hook(
    'guard.mjs',
    { tool_name: 'Bash', tool_input: { command: 'git push origin HEAD' } },
    unique,
  );
  assert.equal(JSON.parse(uniquePush.stdout).hookSpecificOutput.permissionDecision, 'deny');

  const push = hook('guard.mjs', {
    agent_type: 'human-in-the-lead:executor-tier1',
    tool_name: 'Bash',
    tool_input: { command: 'git push origin HEAD' },
  });
  assert.equal(JSON.parse(push.stdout).hookSpecificOutput.permissionDecision, 'deny');
  const merge = hook('guard.mjs', {
    agent_type: 'human-in-the-lead:executor-tier2',
    tool_name: 'Bash',
    tool_input: { command: 'HITLD_DISPATCH=D-1 hitld merge' },
  });
  assert.equal(JSON.parse(merge.stdout).hookSpecificOutput.permissionDecision, 'deny');
  const answer = hook('guard.mjs', {
    agent_type: 'human-in-the-lead:executor-tier1',
    tool_name: 'Bash',
    tool_input: { command: 'hitld rights answer --decision W-9 --answer A' },
  });
  assert.equal(JSON.parse(answer.stdout).hookSpecificOutput.permissionDecision, 'deny');
  /** @param {string} command */
  const asExecutor = (command) =>
    hook('guard.mjs', {
      agent_type: 'human-in-the-lead:executor-tier2',
      tool_name: 'Bash',
      tool_input: { command },
    }).stdout;
  for (const evasive of [
    '"hitld" rights answer --decision W-9 --answer A',
    "node core/bin/hitld.mjs ri'ght's  an\\swer --decision W-9",
    'H=hitld; $H rights answer --decision W-9',
    'hitld work new --kind work',
    'hitld precedent add',
  ]) {
    assert.match(asExecutor(evasive), /"deny"/, evasive);
  }
  for (const accept of [
    'hitld eval accept --run EV-20261114T031500Z-abcdef',
    'node core/bin/hitld.mjs "eval" ac\\cept --run EV-20261114T031500Z-abcdef',
    'H=hitld; $H eval accept --run EV-20261114T031500Z-abcdef',
    'hitld eval --offline --accept-baseline',
  ]) {
    const out = asExecutor(accept);
    assert.match(out, /"deny"/, accept);
    assert.match(out, /owner's decision/, accept);
  }
  for (const release of ['hitld release make', 'node core/bin/hitld.mjs "release" make --pre rc']) {
    const out = asExecutor(release);
    assert.match(out, /"deny"/, release);
    assert.match(out, /making a release is the owner's/, release);
  }
  assert.equal(
    hook('guard.mjs', { tool_name: 'Bash', tool_input: { command: 'hitld release make' } }).stdout,
    '',
  );
  for (const allowed of [
    'hitld work claim W-3 --claimant D-2 --branch b',
    'hitld work close W-3',
    'hitld env setup --dispatch D-2 --adopt "$PWD"',
    'hitld env port lease --dispatch D-2',
    'npm test && hitld check contract',
  ]) {
    assert.equal(asExecutor(allowed), '', allowed);
  }
  assert.equal(
    hook('guard.mjs', {
      tool_name: 'Bash',
      tool_input: { command: 'hitld eval accept --run EV-20261114T031500Z-abcdef' },
    }).stdout,
    '',
  );
  const ownerAnswer = hook('guard.mjs', {
    tool_name: 'Bash',
    tool_input: { command: 'hitld rights answer --decision W-9 --answer A' },
  });
  assert.equal(ownerAnswer.stdout, '');
  const ownerPush = hook('guard.mjs', { tool_name: 'Bash', tool_input: { command: 'git push' } });
  assert.equal(ownerPush.stdout, '');
});

test('the guard lets an executor run rights who and precedent match, and no other rights or precedent subcommand (HITLD-740)', () => {
  /** @param {string} command */
  const asExecutor = (command) =>
    hook('guard.mjs', { tool_name: 'Bash', tool_input: { command } }, { HITLD_DISPATCH: 'D-1' })
      .stdout;
  const question = `'{"title":"Which port","triggers":[],"reversibility":"reversible"}'`;
  for (const allowed of [
    `hitld rights who --question ${question}`,
    'HITLD_ROLE=executor hitld rights who --file q.json',
    `node core/bin/hitld.mjs precedent match --question ${question}`,
    'hitld precedent match --file q.json',
    'hitld rights who --file q.json && hitld precedent match --file q.json',
    // Naming items by title and link only reads the tracker (HITLD-807).
    'hitld work ref W-1,W-2',
  ]) {
    assert.equal(asExecutor(allowed), '', allowed);
  }
  for (const denied of [
    // Neighbors of rights who: the commands that ask, show, record or answer.
    'hitld rights ask --file q.json',
    'hitld rights record --file q.json --answer A',
    'hitld rights pending',
    'hitld rights digest',
    'hitld rights',
    'hitld rights whoami',
    // Neighbors of precedent match: anything that would list, add or change a precedent.
    'hitld precedent add --file p.json',
    'hitld precedent list',
    'hitld precedent',
    'hitld precedent matches',
    // An allowed call does not carry a refused one past the guard.
    'hitld rights who --file q.json && hitld rights ask --file q.json',
    'hitld precedent match --file q.json; hitld precedent add --file p.json',
  ]) {
    assert.match(asExecutor(denied), /"deny"/, denied);
  }
  // The owner's session is not an executor's: the guard says nothing there.
  assert.equal(
    hook('guard.mjs', { tool_name: 'Bash', tool_input: { command: 'hitld rights ask' } }).stdout,
    '',
  );
});

// --- End to end through the command line ---------------------------------------------------

test('install leaves the status line off by default and accepts --no-statusline', async () => {
  const c = makeConsumer();
  const fresh = join(c.base, 'fresh-off');
  put(fresh, { 'README.md': '# fresh\n' });
  git(fresh, 'init', '-q', '-b', 'main');
  const checkout = fileURLToPath(new URL('../../', import.meta.url));
  const r = await c.hitld(['install', '--key', 'FR', '--marketplace', checkout], { cwd: fresh });
  assert.equal(r.exit, 0, JSON.stringify(r.result));
  assert.equal(r.result.done.statusline, 'skipped');
  assert.equal(existsSync(join(fresh, '.claude/settings.local.json')), false);
  const flag = await c.hitld(['install', '--no-statusline'], { cwd: fresh });
  assert.equal(flag.exit, 0, JSON.stringify(flag.result));
  assert.equal(flag.result.done.statusline, 'skipped');
});

test('install --statusline sets up a consumer: policy, contract, settings, status line; both checks pass', async () => {
  const c = makeConsumer();
  const fresh = join(c.base, 'fresh');
  put(fresh, { 'README.md': '# fresh\n', 'CLAUDE.md': '# Notes\n' });
  git(fresh, 'init', '-q', '-b', 'main');
  const checkout = fileURLToPath(new URL('../../', import.meta.url));
  const r = await c.hitld(['install', '--key', 'FR', '--marketplace', checkout, '--statusline'], {
    cwd: fresh,
  });
  assert.equal(r.exit, 0, JSON.stringify(r.result));
  assert.equal(r.result.done.policy, 'created');
  assert.deepEqual(
    JSON.parse(readFileSync(join(fresh, '.human-in-the-lead/policy.json'), 'utf8')).release,
    { packages: [{ name: 'fresh', paths: ['**'] }] },
    'setup declares the first release package (HITLD-783)',
  );
  assert.equal(r.result.done.claude_md, 'import added');
  const settings = JSON.parse(readFileSync(join(fresh, '.claude/settings.json'), 'utf8'));
  assert.deepEqual(settings.extraKnownMarketplaces['human-in-the-lead'].source, {
    source: 'directory',
    path: resolve(checkout),
  });
  assert.equal(settings.extraKnownMarketplaces['human-in-the-lead'].autoUpdate, false);
  assert.equal(settings.enabledPlugins['human-in-the-lead@human-in-the-lead'], true);
  const local = JSON.parse(readFileSync(join(fresh, '.claude/settings.local.json'), 'utf8'));
  assert.match(local.statusLine.command, /hitld-statusline\.mjs/);
  assert.equal((await c.hitld(['check', 'contract'], { cwd: fresh })).exit, 0);
  assert.equal((await c.hitld(['check', 'policy'], { cwd: fresh })).exit, 0);
  const again = await c.hitld(['install'], { cwd: fresh });
  assert.equal(again.result.done.policy, 'kept');
  assert.equal(again.result.done.agents_md, 'unchanged');
});

test('a run end to end: plan, dispatch, complete, merge, refill, follow-up', async () => {
  const c = makeConsumer();
  const before = await c.hitld(['dispatch', 'plan']);
  assert.equal(before.exit, 0);
  assert.ok(
    before.result.held.every((/** @type {any} */ h) => h.reason === 'quota'),
    'no usage reading yet: the gate stops dispatch',
  );
  assert.equal(recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env }).recorded, true);

  assert.equal((await c.hitld(['run', 'start'])).exit, 0);
  const plan = await c.hitld(['dispatch', 'plan']);
  assert.deepEqual(
    plan.result.start.map((/** @type {any} */ s) => s.item),
    ['W-1', 'W-2'],
  );

  const start = await c.hitld(['dispatch', 'start', 'W-1']);
  assert.equal(start.exit, 0, JSON.stringify(start.result));
  const d = start.result.dispatch;
  assert.match(d, /^D-[0-9A-HJKMNP-TV-Z]{16}$/);
  assert.equal(start.result.instruction.tool, 'Agent');
  assert.equal(start.result.instruction.input.name, d);
  assert.equal(
    (await c.hitld(['dispatch', 'handle', '--dispatch', d, '--harness-ref', 'agent-1'])).exit,
    0,
  );

  // The executor's work, on its branch.
  const branch = start.result.branch;
  git(c.root, 'switch', '-q', '-c', branch);
  put(c.root, {
    'src/calc.js': 'export const add = (a, b) => a + b;\nexport const sub = (a, b) => a - b;\n',
    'work/items/W-1-add-numbers.md': item({
      id: 'W-1',
      title: 'Add numbers',
      kind: 'work',
      state: 'done',
      touches: ['src/calc.js'],
    }),
  });
  git(c.root, 'commit', '-q', '-am', 'W-1');
  const sha = git(c.root, 'rev-parse', 'HEAD');
  git(c.root, 'switch', '-q', 'main');
  const note = join(c.base, 'note.txt');
  writeFileSync(note, report({ item: 'W-1', sha, branch }));
  const done = await c.hitld([
    'dispatch',
    'complete',
    '--dispatch',
    d,
    '--report-file',
    note,
    '--tokens',
    '5000',
  ]);
  assert.equal(done.exit, 0, JSON.stringify(done.result));
  assert.equal(done.result.queued_to_merge, branch);
  assert.ok(done.result.refill.start.some((/** @type {any} */ s) => s.item === 'W-2'));

  const merged = await c.hitld(['merge']);
  assert.equal(merged.exit, 0, JSON.stringify(merged.result));
  assert.deepEqual(merged.result.merged, ['W-1']);
  assert.match(readFileSync(join(c.root, 'work/items/W-1-add-numbers.md'), 'utf8'), /state: done/);
  assert.ok(existsSync(join(c.root, 'work/views')), 'views regenerated on main');
  // W-3 needed W-1: now it is ready.
  const ready = await c.hitld(['ready']);
  assert.ok(ready.result.queue.some((/** @type {any} */ q) => q.id === 'W-3'));

  const follow = await c.hitld([
    'dispatch',
    'follow-up',
    '--dispatch',
    d,
    '--message',
    'Also add mul.',
  ]);
  assert.equal(follow.exit, 0, JSON.stringify(follow.result));
  assert.equal(follow.result.instruction.tool, 'SendMessage');
  assert.equal(follow.result.instruction.input.to, 'agent-1');
  const events = readLedger(openStore(join(c.data, 'human-in-the-lead/orch-fixture'))).events;
  const kinds = events.map((e) => e.event);
  for (const k of ['dispatched', 'started', 'reported', 'verified', 'merged'])
    assert.ok(kinds.includes(k), k);
  assert.equal(events.find((e) => e.event === 'reported')?.tokens, 5000);
});

test('dispatch complete asks again for a report whose branch is not a branch name or not in the repository, and accepts the corrected one (HITLD-280, HITLD-935)', async () => {
  const c = makeConsumer();
  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  assert.equal((await c.hitld(['run', 'start'])).exit, 0);
  const sha = git(c.root, 'rev-parse', 'HEAD');
  // A note written inside the parenthetical, as in the issue, is a parse error: refused before
  // anything is recorded (HITLD-748), naming the same fix.
  const start = await c.hitld(['dispatch', 'start', 'W-1']);
  const d1 = start.result.dispatch;
  await c.hitld(['dispatch', 'handle', '--dispatch', d1, '--harness-ref', 'agent-W-1']);
  const note1 = join(c.base, 'W-1.txt');
  writeFileSync(
    note1,
    report({ item: 'W-1', sha, branch: start.result.branch }).replace(
      `(branch ${start.result.branch})`,
      `(branch worktree-agent-a1; NOT renamed to ${start.result.branch}, because the hook refused it.)`,
    ),
  );
  const refused = await c.hitld(['dispatch', 'complete', '--dispatch', d1, '--report-file', note1]);
  assert.equal(refused.result.error, 'report-shape', JSON.stringify(refused.result));
  assert.ok(
    refused.result.report_errors.some((/** @type {string} */ e) =>
      /not a valid branch name.*deviations/.test(e),
    ),
    JSON.stringify(refused.result),
  );
  // A well-formed name that no branch in the repository has: the merge would reject it as
  // missing and tell no one. Refused before anything is recorded (HITLD-935), so the dispatch is
  // still in flight and the corrected report is accepted, not answered `already`.
  const ledger = () => readLedger(openStore(join(c.data, 'human-in-the-lead/orch-fixture'))).events;
  const start2 = await c.hitld(['dispatch', 'start', 'W-2']);
  assert.equal(start2.exit, 0, JSON.stringify(start2.result));
  const d2 = start2.result.dispatch;
  const branch2 = start2.result.branch;
  await c.hitld(['dispatch', 'handle', '--dispatch', d2, '--harness-ref', 'agent-W-2']);
  const note2 = join(c.base, 'W-2.txt');
  const complete2 = (/** @type {string} */ text) => {
    writeFileSync(note2, text);
    return c.hitld(['dispatch', 'complete', '--dispatch', d2, '--report-file', note2]);
  };
  const missing = await complete2(report({ item: 'W-2', sha, branch: 'hitld/W-2-no-such-branch' }));
  assert.equal(missing.exit, 1, JSON.stringify(missing.result));
  assert.equal(missing.result.error, 'report-errors', JSON.stringify(missing.result));
  assert.ok(
    missing.result.report_errors.some((/** @type {string} */ e) =>
      /hitld\/W-2-no-such-branch in its commit line, which is not a branch in the repository/.test(
        e,
      ),
    ),
    JSON.stringify(missing.result),
  );
  assert.match(missing.result.next, new RegExp(`hitld dispatch complete --dispatch ${d2} again`));
  // A report about another item is refused the same way.
  const other = await complete2(report({ item: 'W-1', sha, branch: branch2 }));
  assert.equal(other.result.error, 'report-errors', JSON.stringify(other.result));
  assert.match(other.result.report_errors[0], /is about W-1, not W-2/);
  assert.ok(
    !ledger().some((e) => e.dispatch === d2 && e.event === 'reported'),
    'nothing is recorded for a report with errors',
  );
  // The corrected report: accepted (the dispatch is still in flight), recorded once, and its
  // branch queued to merge.
  git(c.root, 'branch', branch2, sha);
  const corrected = await complete2(report({ item: 'W-2', sha, branch: branch2 }));
  assert.equal(corrected.exit, 0, JSON.stringify(corrected.result));
  assert.equal(corrected.result.already, undefined, 'not answered already');
  assert.equal(corrected.result.result, 'done');
  assert.equal(corrected.result.queued_to_merge, branch2);
  assert.equal(corrected.result.report_errors, undefined);
  assert.deepEqual(
    ledger()
      .filter((e) => [`reported-${d2}`, `verified-${d2}`].includes(String(e.id)))
      .map((e) => e.event),
    ['reported', 'verified'],
  );
});

test('dispatch complete refuses a report with parse errors and records nothing, then records the corrected one once (HITLD-748)', async () => {
  const c = makeConsumer();
  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  assert.equal((await c.hitld(['run', 'start'])).exit, 0);
  const sha = git(c.root, 'rev-parse', 'HEAD');
  const s = await c.hitld(['dispatch', 'start', 'W-1']);
  assert.equal(s.exit, 0, JSON.stringify(s.result));
  const d = s.result.dispatch;
  const branch = s.result.branch;
  git(c.root, 'branch', branch, sha);
  await c.hitld(['dispatch', 'handle', '--dispatch', d, '--harness-ref', 'agent-1']);
  const ledger = () =>
    readLedger(openStore(join(c.data, 'human-in-the-lead/orch-fixture'))).events.filter(
      (e) => e.dispatch === d,
    );
  const note = join(c.base, 'note-748.txt');
  const complete = (/** @type {string} */ text) => {
    writeFileSync(note, text);
    return c.hitld(['dispatch', 'complete', '--dispatch', d, '--report-file', note]);
  };
  const good = report({ item: 'W-1', sha, branch });

  // The three shapes seen in the first self-hosting run: each refused, naming the line to fix,
  // with nothing recorded, so the dispatch stays in flight and can still be completed.
  for (const [bad, re] of /** @type {[string, RegExp][]} */ ([
    [good.replace(`(branch ${branch})`, `(branch ${branch}) after close`), /commit must be/],
    [good.replace('  - node --test', '- node --test'), /unexpected line: - node --test/],
    [`## Report\n\n${good}`, /unexpected line: ## Report/],
  ])) {
    const refused = await complete(bad);
    assert.notEqual(refused.exit, 0, JSON.stringify(refused.result));
    assert.equal(refused.result.error, 'report-shape', JSON.stringify(refused.result));
    assert.ok(
      refused.result.report_errors.some((/** @type {string} */ e) => re.test(e)),
      JSON.stringify(refused.result),
    );
    assert.match(refused.result.message, re);
    assert.match(refused.result.next, new RegExp(`dispatch complete --dispatch ${d} again`));
    assert.deepEqual(
      ledger().map((e) => e.event),
      ['dispatched', 'started'],
      'nothing recorded',
    );
  }

  // The executor resends: recorded once, as today, and queued.
  const done = await complete(good);
  assert.equal(done.exit, 0, JSON.stringify(done.result));
  assert.equal(done.result.queued_to_merge, branch, JSON.stringify(done.result));
  assert.equal(ledger().filter((e) => e.event === 'reported').length, 1);
  const again = await complete(good);
  assert.equal(again.result.already, true, JSON.stringify(again.result));
  assert.equal(ledger().filter((e) => e.event === 'reported').length, 1);
});

test('dispatch start takes any ready item a free slot allows; finished work awaits merge (HITLD-153)', async () => {
  const extra = (
    /** @type {string} */ id,
    /** @type {string} */ title,
    /** @type {string} */ file,
  ) => ({
    [`work/items/${id}-${title.toLowerCase().replace(/ /g, '-')}.md`]: item({
      id,
      title,
      kind: 'work',
      state: 'planned',
      touches: [file],
    }),
  });
  const c = makeConsumer({
    policy: { execution: { max_executors: { value: 2 } } },
    files: { ...extra('W-4', 'Four', 'src/four.js'), ...extra('W-5', 'Five', 'src/five.js') },
  });
  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  assert.equal((await c.hitld(['run', 'start'])).exit, 0);
  const plan = await c.hitld(['dispatch', 'plan']);
  assert.equal(plan.result.cap, 2);
  assert.equal(plan.result.start.length, 2);
  assert.equal(plan.result.free, 2, 'the start list takes no slot');
  assert.equal(plan.result.slots, 'cap 2, 0 running, 2 free');
  const proposed = plan.result.start.map((/** @type {any} */ s) => s.item);
  assert.ok(!proposed.includes('W-4') && !proposed.includes('W-5'));

  // Two items the plan did not propose start past the ones it ranks higher.
  const ids = [];
  for (const id of ['W-4', 'W-5']) {
    const s = await c.hitld(['dispatch', 'start', id]);
    assert.equal(s.exit, 0, JSON.stringify(s.result));
    const d = s.result.dispatch;
    assert.match(d, /^D-[0-9A-HJKMNP-TV-Z]{16}$/);
    ids.push(d);
    await c.hitld(['dispatch', 'handle', '--dispatch', d, '--harness-ref', `agent-${d}`]);
  }
  const [d1, d2] = ids;
  // No slot is free: the refusal names the slots, their holders and what frees one, as the plan does.
  const full = await c.hitld(['dispatch', 'start', 'W-1']);
  assert.equal(full.result.error, 'not-planned');
  const words =
    `cap 2, 2 running (${d1} on W-4, ${d2} on W-5), 0 free: ` +
    'a slot frees when one of them reports or is abandoned';
  assert.equal(full.result.message, `W-1 is ready but no slot is free: ${words}`);
  assert.equal((await c.hitld(['dispatch', 'plan'])).result.slots, words);
  const hand = await c.hitld(['dispatch', 'start', 'W-1', '--by-hand']);
  assert.equal(hand.result.message, `W-1 is ready but no slot is free: ${words}`);

  // The first dispatch finishes W-4 on its branch: the work awaits merge, takes no slot and is not planned again.
  const branch = 'hitld/W-4-four';
  git(c.root, 'switch', '-q', '-c', branch);
  put(c.root, {
    'src/four.js': 'export const four = 4;\n',
    'work/items/W-4-four.md': item({
      id: 'W-4',
      title: 'Four',
      kind: 'work',
      state: 'done',
      touches: ['src/four.js'],
    }),
  });
  git(c.root, 'add', '-A');
  git(c.root, 'commit', '-q', '-m', 'W-4');
  const sha = git(c.root, 'rev-parse', 'HEAD');
  git(c.root, 'switch', '-q', 'main');
  const note = join(c.base, 'note-4.txt');
  writeFileSync(note, report({ item: 'W-4', sha, branch }));
  const done = await c.hitld(['dispatch', 'complete', '--dispatch', d1, '--report-file', note]);
  assert.equal(done.exit, 0, JSON.stringify(done.result));
  const refill = done.result.refill;
  assert.equal(refill.free, 1);
  assert.ok(!refill.start.some((/** @type {any} */ s) => s.item === 'W-4'));
  assert.deepEqual(
    refill.awaiting_merge.map((/** @type {any} */ a) => [a.item, a.dispatch, a.branch]),
    [['W-4', d1, branch]],
  );
  // The plan and the run's status show the merge backlog, split by what each branch waits on
  // (HITLD-1046): one below a batch holds nothing.
  const backlog = refill.merge_backlog;
  assert.equal(backlog.total, 1);
  assert.deepEqual(backlog.merge_queue.items, ['W-4']);
  assert.equal(backlog.merge_queue.oldest, 'W-4');
  assert.equal(typeof backlog.merge_queue.oldest_waited, 'string');
  assert.deepEqual([backlog.owner.count, backlog.checks.count], [0, 0]);
  assert.deepEqual([backlog.batch_max, backlog.hold], [4, false]);
  assert.deepEqual(refill.owner_queue, { waiting: 0, max: 4, full: false, deferred: [] });
  const runStatus = (await c.hitld(['run', 'status'])).result;
  const status = runStatus.merge_backlog;
  // Beside it, merge approvals counted apart: the owner's own and the delegated (HITLD-1113).
  assert.deepEqual(runStatus.merge_approvals, { owner: 0, delegated: 0, reclassified: 0 });
  assert.deepEqual(status.merge_queue.items, ['W-4']);
  assert.equal(status.merge_queue.oldest_since, backlog.merge_queue.oldest_since);
  const ready = await c.hitld(['ready']);
  assert.ok(!ready.result.queue.some((/** @type {any} */ q) => q.id === 'W-4'));
  const again = await c.hitld(['dispatch', 'start', 'W-4']);
  assert.equal(again.result.error, 'not-planned');
  assert.match(
    again.result.message,
    new RegExp(`^W-4 awaits merge: ${d1} reported it done on hitld/W-4-four`),
  );

  // The branch merges: W-4 no longer awaits, and the tracker on main says it is done.
  const merged = await c.hitld(['merge']);
  assert.deepEqual(merged.result.merged, ['W-4'], JSON.stringify(merged.result));
  const after = await c.hitld(['dispatch', 'plan']);
  assert.deepEqual(after.result.awaiting_merge, []);
  assert.ok(!after.result.start.some((/** @type {any} */ s) => s.item === 'W-4'));
});

test('an item awaiting merge is planned again once its pass is corrected away (HITLD-153)', async () => {
  const c = makeConsumer();
  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  assert.equal((await c.hitld(['run', 'start'])).exit, 0);
  const s = await c.hitld(['dispatch', 'start', 'W-2']);
  assert.equal(s.exit, 0, JSON.stringify(s.result));
  const d = s.result.dispatch;
  await c.hitld(['dispatch', 'handle', '--dispatch', d, '--harness-ref', 'agent-1']);
  const branch = s.result.branch;
  git(c.root, 'switch', '-q', '-c', branch);
  put(c.root, { 'src/other.js': 'export const one = 1;\nexport const two = 2;\n' });
  git(c.root, 'commit', '-q', '-am', 'W-2');
  const sha = git(c.root, 'rev-parse', 'HEAD');
  git(c.root, 'switch', '-q', 'main');
  const note = join(c.base, 'note-2.txt');
  writeFileSync(note, report({ item: 'W-2', sha, branch }));
  const done = await c.hitld(['dispatch', 'complete', '--dispatch', d, '--report-file', note]);
  assert.deepEqual(
    done.result.refill.awaiting_merge.map((/** @type {any} */ a) => a.item),
    ['W-2'],
  );
  assert.ok(!done.result.refill.start.some((/** @type {any} */ x) => x.item === 'W-2'));
  // The owner drops the branch: the pass is corrected, and the tracker's word holds again.
  const dropped = await c.hitld([
    'ledger',
    'append',
    JSON.stringify({
      event: 'verified',
      item: 'W-2',
      result: 'fail',
      corrects: `verified-${d}`,
      notes: 'the owner dropped the branch',
    }),
  ]);
  assert.equal(dropped.exit, 0, JSON.stringify(dropped.result));
  const plan = await c.hitld(['dispatch', 'plan']);
  assert.deepEqual(plan.result.awaiting_merge, []);
  assert.ok(plan.result.start.some((/** @type {any} */ x) => x.item === 'W-2'));
});

test('an item closed on its queued branch stays out of the plan and the ready count once its dispatch is abandoned; a fix for its stuck merge starts at the economize cap (HITLD-978)', async () => {
  const extra = (
    /** @type {string} */ id,
    /** @type {string} */ title,
    /** @type {string} */ file,
  ) => ({
    [`work/items/${id}-${title.toLowerCase()}.md`]: item({
      id,
      title,
      kind: 'work',
      state: 'planned',
      touches: [file],
    }),
  });
  const c = makeConsumer({
    policy: { execution: { max_executors: { value: 2 } } },
    files: { ...extra('W-4', 'Four', 'src/four.js'), ...extra('W-5', 'Five', 'src/five.js') },
  });
  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  assert.equal((await c.hitld(['run', 'start'])).exit, 0);
  const s = await c.hitld(['dispatch', 'start', 'W-4']);
  assert.equal(s.exit, 0, JSON.stringify(s.result));
  const d1 = s.result.dispatch;
  await c.hitld(['dispatch', 'handle', '--dispatch', d1, '--harness-ref', 'agent-1']);

  // W-4 is closed on its branch, which is queued to merge.
  const branch = 'hitld/W-4-four';
  git(c.root, 'switch', '-q', '-c', branch);
  put(c.root, {
    'src/four.js': 'export const four = 4;\n',
    'work/items/W-4-four.md': item({
      id: 'W-4',
      title: 'Four',
      kind: 'work',
      state: 'done',
      touches: ['src/four.js'],
    }),
  });
  git(c.root, 'add', '-A');
  git(c.root, 'commit', '-q', '-m', 'W-4');
  const sha = git(c.root, 'rev-parse', 'HEAD');
  git(c.root, 'switch', '-q', 'main');
  const note = join(c.base, 'note-4.txt');
  writeFileSync(note, report({ item: 'W-4', sha, branch }));
  const done = await c.hitld(['dispatch', 'complete', '--dispatch', d1, '--report-file', note]);
  assert.equal(done.exit, 0, JSON.stringify(done.result));
  assert.equal(done.result.queued_to_merge, branch);

  // The merge queue sends the branch back, its follow-up is dispatched, and the session dies: the
  // next one abandons the follow-up and unclaims W-4. The branch still closes W-4 and still waits
  // to merge, so W-4 is not ready work.
  const back = await c.hitld([
    'ledger',
    'append',
    JSON.stringify({ event: 'verified', item: 'W-4', result: 'fail', branch, notes: 'checks' }),
  ]);
  assert.equal(back.exit, 0, JSON.stringify(back.result));
  const follow = await c.hitld(['dispatch', 'follow-up', '--dispatch', d1, '--message', 'fix it']);
  assert.equal(follow.exit, 0, JSON.stringify(follow.result));
  // The watchdog abandons the follow-up and unclaims W-4, with the events it writes.
  const store = openStore(join(c.data, 'human-in-the-lead/orch-fixture'));
  const fd = follow.result.dispatch;
  appendEvent(store, { event: 'abandoned', dispatch: fd, item: 'W-4', notes: 'the watchdog' });
  appendEvent(store, { event: 'unclaimed', item: 'W-4', notes: `after abandoning ${fd}` });
  assert.equal(catchUp(store, undefined), true);
  const as = {};
  const plan = await c.hitld(['dispatch', 'plan'], as);
  assert.ok(!plan.result.start.some((/** @type {any} */ x) => x.item === 'W-4'));
  assert.deepEqual(
    plan.result.awaiting_merge.map((/** @type {any} */ a) => [
      a.item,
      a.dispatch,
      a.branch,
      a.sent_back,
    ]),
    [['W-4', d1, branch, true]],
  );
  assert.equal(plan.result.running, 0);
  const ready = await c.hitld(['ready'], as);
  assert.ok(ready.result.queue.length > 0);
  assert.ok(!ready.result.queue.some((/** @type {any} */ q) => q.id === 'W-4'));
  const again = await c.hitld(['dispatch', 'start', 'W-4'], as);
  assert.equal(again.result.error, 'not-planned');
  assert.match(again.result.message, /^W-4 awaits merge: .* on hitld\/W-4-four/);

  // Headroom falls into economize: the cap of 2 becomes 1, and W-5 takes that slot.
  recordStatusLine(
    JSON.stringify({
      session_id: 's-1',
      workspace: { project_dir: c.root },
      rate_limits: {
        five_hour: { used_percentage: 10, resets_at: Math.floor(Date.now() / 1000) + 3600 },
        seven_day: { used_percentage: 65, resets_at: Math.floor(Date.now() / 1000) + 86400 },
      },
    }),
    { cwd: c.root, env: c.env },
  );
  const economized = await c.hitld(['dispatch', 'plan'], as);
  assert.equal(economized.result.gate.mode, 'economize', JSON.stringify(economized.result.gate));
  assert.equal(economized.result.cap, 1);
  const five = await c.hitld(['dispatch', 'start', 'W-5'], as);
  assert.equal(five.exit, 0, JSON.stringify(five.result));
  const handle = (/** @type {string} */ d, /** @type {string} */ ref) =>
    c.hitld(['dispatch', 'handle', '--dispatch', d, '--harness-ref', ref], as);
  await handle(five.result.dispatch, 'agent-5');

  // At the cap, a plain item is refused; the fix for W-4's stuck merge starts past it.
  const plain = await c.hitld(['dispatch', 'start', 'W-1'], as);
  assert.equal(plain.result.error, 'not-planned');
  assert.match(plain.result.message, /^W-1 is ready but no slot is free: cap 1, 1 running/);
  const fix = await c.hitld(['dispatch', 'start', 'W-1', '--fixes-merge', 'W-4'], as);
  assert.equal(fix.exit, 0, JSON.stringify(fix.result));
  assert.deepEqual(fix.result.fixes_merge, { item: 'W-4', branch });
  assert.equal(fix.result.past_cap, true);
  const dispatched = readLedger(
    openStore(join(c.data, 'human-in-the-lead/orch-fixture')),
  ).events.find((e) => e.event === 'dispatched' && e.dispatch === fix.result.dispatch);
  assert.equal(dispatched?.notes, `fixes the stuck merge of W-4 on ${branch}`);
  await handle(fix.result.dispatch, 'agent-1b');
  // One past the cap only; and only for a merge that is awaited.
  const second = await c.hitld(['dispatch', 'start', 'W-2', '--fixes-merge', branch], as);
  assert.equal(second.result.error, 'not-planned');
  const notStuck = await c.hitld(['dispatch', 'start', 'W-2', '--fixes-merge', 'W-5'], as);
  assert.equal(notStuck.result.error, 'not-awaiting');

  // The owner drops the branch: the pass is corrected, and W-4 is ready work again.
  const dropped = await c.hitld(
    [
      'ledger',
      'append',
      JSON.stringify({
        event: 'verified',
        item: 'W-4',
        result: 'fail',
        corrects: `verified-${d1}`,
        notes: 'the owner dropped the branch',
      }),
    ],
    as,
  );
  assert.equal(dropped.exit, 0, JSON.stringify(dropped.result));
  const released = await c.hitld(['ready'], as);
  assert.deepEqual(released.result.awaiting_merge, []);
  assert.ok(released.result.queue.some((/** @type {any} */ q) => q.id === 'W-4'));
});

test('kill and resume: a dispatch recorded but never started is abandoned; a live one is adopted', async () => {
  const c = makeConsumer();
  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  await c.hitld(['run', 'start']);
  // The first is killed before the Agent call, the second after the call, before "started".
  const d1 = (await c.hitld(['dispatch', 'start', 'W-1'])).result.dispatch;
  const d2 = (await c.hitld(['dispatch', 'start', 'W-2'])).result.dispatch;
  const fresh = { env: { HITLD_SESSION: 'second-session' } };
  const resumed = await c.hitld(['run', 'resume', '--live', d2, '--force'], fresh);
  assert.equal(resumed.exit, 0, JSON.stringify(resumed.result));
  assert.deepEqual(resumed.result.abandoned, [d1]);
  assert.deepEqual(resumed.result.adopted, [d2]);
  const plan = await c.hitld(['dispatch', 'plan'], fresh);
  assert.ok(
    plan.result.start.some((/** @type {any} */ s) => s.item === 'W-1'),
    'the abandoned item is ready again',
  );
  assert.ok(
    !plan.result.start.some((/** @type {any} */ s) => s.item === 'W-2'),
    'the adopted one is not dispatched twice',
  );
  const stale = await c.hitld(['dispatch', 'start', 'W-1']);
  assert.equal(stale.result.error, 'lease-lost', 'the old session lost the lease');
});

test('identity: with no flags and no HITLD_SESSION, the harness names the session and run start the host', async () => {
  const c = makeConsumer();
  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  const harness = { env: { HITLD_SESSION: undefined, CLAUDE_CODE_REMOTE_SESSION_ID: 'cse_orch' } };
  const started = await c.hitld(['run', 'start', '--host', 'far-box'], harness);
  assert.equal(started.exit, 0, JSON.stringify(started.result));
  assert.deepEqual(started.result.identity, {
    session: 'cse_orch',
    host: 'far-box',
    source: 'harness',
  });
  // Later calls of the session pass neither flag: the session from the harness, the host recorded.
  const first = await c.hitld(['dispatch', 'start', 'W-1'], harness);
  assert.equal(first.exit, 0, JSON.stringify(first.result));
  // The same session on another host: not a lost lease, and it says which hosts.
  const moved = await c.hitld(['dispatch', 'start', 'W-2', '--host', 'near-box'], harness);
  assert.equal(moved.result.error, 'lease-host-mismatch');
  assert.deepEqual(moved.result.differs, ['host']);
  assert.match(moved.result.message, /on host far-box, but this call gives host near-box/);
  // Another session of the harness does not hold it, and has no host recorded: both differ.
  const other = await c.hitld(['dispatch', 'start', 'W-2'], {
    env: { HITLD_SESSION: undefined, CLAUDE_CODE_REMOTE_SESSION_ID: 'cse_other' },
  });
  assert.deepEqual([other.result.error, other.result.differs], ['lease-lost', ['session', 'host']]);
});

test('tier 3 runs headless in a worktree from hitld env; its JSON result completes it', async () => {
  const c = makeConsumer({
    files: {
      'work/items/W-4-redesign.md': item({
        id: 'W-4',
        title: 'Redesign',
        kind: 'work',
        state: 'planned',
        tier_override: '3',
        touches: ['src/other.js'],
      }),
      // Two items wait on W-4, so it unblocks the most and comes first in the queue.
      'work/items/W-5-after-redesign.md': item({
        id: 'W-5',
        title: 'After redesign',
        kind: 'work',
        state: 'planned',
        needs: ['W-4'],
      }),
      'work/items/W-6-also-after.md': item({
        id: 'W-6',
        title: 'Also after',
        kind: 'work',
        state: 'planned',
        needs: ['W-4'],
      }),
    },
  });
  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  await c.hitld(['run', 'start']);
  const start = await c.hitld(['dispatch', 'start', 'W-4']);
  assert.equal(start.exit, 0, JSON.stringify(start.result));
  assert.equal(start.result.tier, 3);
  assert.equal(start.result.instruction.tool, 'Bash');
  assert.ok(existsSync(start.result.worktree), 'the worktree exists');
  assert.equal(git(start.result.worktree, 'branch', '--show-current'), start.result.branch);
  const d = start.result.dispatch;
  assert.match(
    start.result.instruction.input.command,
    new RegExp(
      `HITLD_DISPATCH=${d} HITLD_PROJECT_ID=orch-fixture HITLD_ROLE=executor node \\S+launch\\.mjs .* -- claude -p`,
    ),
  );
  await c.hitld(['dispatch', 'handle', '--dispatch', d, '--harness-ref', 'bash-7']);
  const resultFile = start.result.on_complete.split('--result-file ')[1];
  writeFileSync(
    resultFile,
    JSON.stringify({
      type: 'result',
      subtype: 'success',
      session_id: 'sess-9',
      result: report({
        item: 'W-4',
        sha: 'abcdef1',
        branch: start.result.branch,
        result: 'partial',
        questions: 'should the API be renamed?',
      }),
      usage: { input_tokens: 100, output_tokens: 50 },
    }),
  );
  const done = await c.hitld([
    'dispatch',
    'complete',
    '--dispatch',
    d,
    '--result-file',
    resultFile,
  ]);
  assert.equal(done.exit, 0, JSON.stringify(done.result));
  assert.equal(done.result.result, 'partial');
  assert.deepEqual(done.result.questions, ['should the API be renamed?']);
  assert.ok(done.result.question_protocol);
  assert.equal(done.result.queued_to_merge, undefined);
  const follow = await c.hitld([
    'dispatch',
    'follow-up',
    '--dispatch',
    d,
    '--message',
    'Keep the name.',
  ]);
  assert.equal(follow.result.instruction?.tool, 'Bash', JSON.stringify(follow.result));
  assert.match(follow.result.instruction.input.command, /--resume sess-9/);
});

test('a completion records its start estimate, refuses a figure far above it, and can be corrected (HITLD-436)', async () => {
  const c = makeConsumer();
  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  assert.equal((await c.hitld(['run', 'start'])).exit, 0);
  const s = await c.hitld(['dispatch', 'start', 'W-2']);
  assert.equal(s.exit, 0, JSON.stringify(s.result));
  const d = s.result.dispatch;
  await c.hitld(['dispatch', 'handle', '--dispatch', d, '--harness-ref', 'agent-1']);
  const ledger = () => readLedger(openStore(join(c.data, 'human-in-the-lead/orch-fixture'))).events;
  const estimate = ledger().find((e) => e.event === 'dispatched')?.estimate_tokens;
  assert.ok(typeof estimate === 'number' && estimate > 0, 'the dispatch started with an estimate');
  // The branch is there, as an executor's would be: a report naming a missing one is refused.
  git(c.root, 'branch', s.result.branch, git(c.root, 'rev-parse', 'HEAD'));
  const note = join(c.base, 'note-436.txt');
  writeFileSync(note, report({ item: 'W-2', sha: 'abc1234', branch: s.result.branch }));

  // A cache-read total, many times the estimate: refused, and nothing is recorded or released.
  const huge = estimate * 5;
  const complete = (/** @type {string[]} */ more) =>
    c.hitld(['dispatch', 'complete', '--dispatch', d, '--report-file', note, ...more]);
  const refused = await complete(['--tokens', String(huge)]);
  assert.equal(refused.result.error, 'tokens-over-estimate', JSON.stringify(refused.result));
  assert.match(refused.result.message, /never cache reads/);
  assert.match(refused.result.message, /--tokens-over-estimate/);
  assert.ok(!ledger().some((e) => e.event === 'reported'), 'nothing recorded');

  // Recorded on confirmation, saying so, with the start estimate beside the actual.
  const done = await complete(['--tokens', String(huge), '--tokens-over-estimate']);
  assert.equal(done.exit, 0, JSON.stringify(done.result));
  const reported = /** @type {Record<string, any>} */ (
    ledger().find((e) => e.event === 'reported')
  );
  assert.deepEqual([reported.tokens, reported.estimate_tokens], [huge, estimate]);
  assert.match(reported.notes, /confirmed with --tokens-over-estimate/);

  // The figure was wrong after all: corrected by the supported command, in the ledger.
  const why = ['--why', 'the figure was the cache-read total'];
  const fix = await c.hitld(['ledger', 'correct-tokens', reported.id, '--tokens', '8065', ...why]);
  assert.equal(fix.exit, 0, JSON.stringify(fix.result));
  assert.deepEqual(fix.result.tokens, { before: huge, after: 8065 });
  assert.equal(fix.result.event.corrects, reported.id);
  assert.equal(fix.result.event.estimate_tokens, estimate, 'every other field stands');
  assert.match(fix.result.event.notes, /tokens corrected from \d+ to 8065 by .+: the figure was/);
  // A second correction of the same event is refused: it names the one that stands.
  const twice = await c.hitld([
    'ledger',
    'correct-tokens',
    reported.id,
    '--tokens',
    '9000',
    ...why,
  ]);
  assert.equal(twice.result.error, 'already-corrected');
  assert.equal(twice.result.corrected_by, fix.result.event.id);
  // Only a completion has a token count to correct.
  const dispatched = /** @type {any} */ (ledger().find((e) => e.event === 'dispatched'));
  const wrong = await c.hitld(['ledger', 'correct-tokens', dispatched.id, '--tokens', '1', ...why]);
  assert.equal(wrong.result.error, 'forbidden-correction');

  // The summary reads the corrected figure, with the estimate beside it.
  const sum = await c.hitld(['ledger', 'summary']);
  assert.deepEqual(sum.result.estimate_vs_actual.by_dispatch, [
    {
      dispatch: d,
      item: 'W-2',
      estimate_tokens: estimate,
      estimate_source: 'default',
      estimate_samples: 0,
      tokens: 8065,
      tokens_source: 'typed',
      ratio: Math.round((8065 / estimate) * 100) / 100,
    },
  ]);
  // The correction is not a second completion: the dispatch is still done once.
  assert.equal((await complete([])).result.already, true);
});

test('ready and the plan name the next release, give each item its tier and keys, and list work outside every release (HITLD-995)', async () => {
  const c = makeConsumer({
    files: {
      // The release needs W-2 only: W-1 unblocks more, but W-2 serves the next release.
      'work/items/W-9-release.md': item({
        id: 'W-9',
        title: 'Release 0.2.0',
        kind: 'work',
        state: 'planned',
        release: '0.2.0',
        needs: ['W-2'],
        touches: ['CHANGELOG.md'],
      }),
    },
  });
  const ready = await c.hitld(['ready']);
  assert.equal(ready.exit, 0, JSON.stringify(ready.result));
  assert.deepEqual(
    ready.result.queue.map((/** @type {any} */ q) => q.id),
    ['W-2', 'W-1'],
  );
  assert.deepEqual(
    [ready.result.next_release.id, ready.result.next_release.release],
    ['W-9', '0.2.0'],
  );
  assert.deepEqual(
    [
      ready.result.next_release.ready,
      ready.result.next_release.blocked,
      ready.result.next_release.awaiting_merge,
    ],
    [1, 1, 0],
    'W-2 is ready; the release item itself waits for it',
  );
  const w2 = ready.result.queue[0].rank;
  assert.deepEqual(
    [w2.release, w2.release_version, w2.release_tier, w2.releases_behind],
    ['W-9', '0.2.0', 0, 1],
  );
  for (const k of ['feeds_decisions', 'longest_path_tokens', 'unblocks_in_tier', 'estimate_tokens'])
    assert.equal(typeof w2[k], 'number', k);
  assert.equal(ready.result.queue[1].rank.release, null);
  assert.deepEqual(
    ready.result.outside_releases.map((/** @type {any} */ o) => o.id),
    ['W-1'],
  );
  assert.ok('waited_days' in ready.result.outside_releases[0]);

  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  await c.hitld(['run', 'start']);
  const plan = await c.hitld(['dispatch', 'plan']);
  assert.equal(plan.exit, 0, JSON.stringify(plan.result));
  assert.equal(plan.result.start[0].item, 'W-2');
  assert.equal(plan.result.start[0].rank.release, 'W-9');
  assert.equal(plan.result.next_release.id, 'W-9');
  assert.deepEqual(
    plan.result.outside_releases.map((/** @type {any} */ o) => o.id),
    ['W-1'],
  );
});

test('when the next release has nothing ready, the plan says so and offers the next tier (HITLD-995)', async () => {
  const c = makeConsumer({
    files: {
      // W-10 waits on W-3, which waits on W-1 (still proposed); W-11 needs W-10 and W-2.
      'work/items/W-1-add-numbers.md': item({
        id: 'W-1',
        title: 'Add numbers',
        kind: 'work',
        state: 'proposed',
        touches: ['src/calc.js'],
      }),
      'work/items/W-10-release.md': item({
        id: 'W-10',
        title: 'Release 0.2.0',
        kind: 'work',
        state: 'planned',
        release: '0.2.0',
        needs: ['W-3'],
      }),
      'work/items/W-11-release.md': item({
        id: 'W-11',
        title: 'Release 0.3.0',
        kind: 'work',
        state: 'planned',
        release: '0.3.0',
        needs: ['W-10', 'W-2'],
      }),
    },
  });
  recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
  await c.hitld(['run', 'start']);
  const plan = await c.hitld(['dispatch', 'plan']);
  assert.equal(plan.exit, 0, JSON.stringify(plan.result));
  assert.equal(plan.result.next_release.id, 'W-10');
  assert.equal(plan.result.next_release.ready, 0);
  assert.ok(
    plan.result.notes.some((/** @type {string} */ n) =>
      /^the next release W-10 \(0\.2\.0\) has nothing ready: .*the plan offers the next tier, W-11 \(0\.3\.0\)$/.test(
        n,
      ),
    ),
    JSON.stringify(plan.result.notes),
  );
  assert.deepEqual(
    plan.result.start.map((/** @type {any} */ s) => [s.item, s.rank.release]),
    [['W-2', 'W-11']],
  );
});
