// The queue's wall-time path (HITLD-1045): the ledger's dispatched-to-reported spans per tier, the
// owner's answer latency on every owner decision on a path, and tokens alone with no history.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historyFromLedger } from '../lib/dispatch/sizing.mjs';
import { rankQueue } from '../lib/dispatch/queue.mjs';
import { ownerAnswerLatency, tierRates, wallTimesOf } from '../lib/dispatch/walltime.mjs';

const HOUR = 3_600_000;
const T0 = Date.parse('2026-11-01T00:00:00Z');
/** @param {number} ms */
const iso = (ms) => new Date(T0 + ms).toISOString();

let n = 0;
/**
 * One executor dispatch: dispatched at `from`, reported at `to` (ms after T0) with `tokens`.
 * @param {string} dispatch @param {number} tier @param {number} from @param {number | null} to
 * @param {number} tokens
 */
const dispatch = (dispatch, tier, from, to, tokens) => [
  {
    id: `E-${++n}`,
    event: 'dispatched',
    dispatch,
    item: `W-${dispatch}`,
    tier,
    role: 'executor',
    at: iso(from),
  },
  ...(to === null
    ? []
    : [
        {
          id: `E-${++n}`,
          event: 'reported',
          dispatch,
          item: `W-${dispatch}`,
          result: 'done',
          tokens,
          at: iso(to),
        },
      ]),
];

test('the sizing history reads each reported dispatch its span, and a dispatch without one as none', () => {
  /** @type {Record<string, any>[]} */
  const ledger = [
    ...dispatch('D-1', 2, 0, 2 * HOUR, 100000),
    // Ended by the watchdog, never reported: no span.
    ...dispatch('D-2', 2, 0, null, 0),
    {
      id: 'E-s',
      event: 'stalled',
      dispatch: 'D-2',
      item: 'W-D-2',
      reason: 'no_progress',
      at: iso(HOUR),
    },
    { id: 'E-a', event: 'abandoned', dispatch: 'D-2', item: 'W-D-2', at: iso(HOUR) },
  ];
  // A token correction a day later stands for the report, but does not move when it ran.
  ledger.push({
    id: 'E-c',
    event: 'reported',
    dispatch: 'D-1',
    item: 'W-D-1',
    result: 'done',
    tokens: 120000,
    corrects: /** @type {string} */ (ledger[1].id),
    at: iso(26 * HOUR),
  });
  const history = historyFromLedger(ledger, () => undefined);
  assert.equal(history.length, 2);
  const done = /** @type {any} */ (history.find((h) => !h.stalled));
  const stalled = /** @type {any} */ (history.find((h) => h.stalled));
  assert.deepEqual([done.tier, done.tokens, done.durationMs], [2, 120000, 2 * HOUR]);
  assert.equal(stalled.stalled, true);
  assert.equal(stalled.durationMs, null, 'a dispatch with no report has no span');
});

test('spans are read per size tier, a thin tier taking the pooled rate', () => {
  const ledger = [
    // Tier 2: 1 ms per token, three times.
    ...dispatch('D-1', 2, 0, 100000, 100000),
    ...dispatch('D-2', 2, 0, 200000, 200000),
    ...dispatch('D-3', 2, 0, 50000, 50000),
    // Tier 3: 4 ms per token, once: too few for a rate of its own.
    ...dispatch('D-4', 3, 0, 400000, 100000),
  ];
  const rates = tierRates(
    historyFromLedger(ledger, () => undefined),
    {},
  );
  assert.ok(rates);
  assert.equal(rates.by_tier.get(2), 1);
  assert.equal(rates.by_tier.has(3), false);
  assert.equal(rates.samples, 4);
  assert.equal(rates.pooled, 1, 'the median of 1, 1, 1 and 4');
});

/**
 * A planned work item. @param {string} id @param {Record<string, any>} [more]
 * @returns {Record<string, any>}
 */
const work = (id, more = {}) => ({ id, kind: 'work', state: 'planned', title: id, ...more });
/** An owner decision. @param {string} id @param {Record<string, any>} [more] */
const decision = (id, more = {}) => ({
  id,
  kind: 'decision',
  state: 'planned',
  title: id,
  decider: 'owner',
  ...more,
});

/**
 * Rank `items` with each work item weighing `weights[id]` tokens at `tiers[id]` (default 2).
 * @param {Record<string, any>[]} items @param {Record<string, number>} weights
 * @param {{ rates: import('../lib/dispatch/walltime.mjs').TierRates | null, latency?: number | null,
 *   tiers?: Record<string, number> }} o
 */
function rank(items, weights, o) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const ready = items.filter(
    (i) =>
      i.kind === 'work' &&
      i.state === 'planned' &&
      (i.needs ?? []).every((/** @type {string} */ x) => byId.get(x)?.state === 'done'),
  );
  const weight = (/** @type {string} */ id) => weights[id] ?? 1;
  const tierOf = (/** @type {string} */ id) => o.tiers?.[id] ?? 2;
  const sizes = new Map(
    ready.map((i) => [
      i.id,
      /** @type {any} */ ({ estimate_tokens: weight(i.id), tier: tierOf(i.id) }),
    ]),
  );
  const wallTime = wallTimesOf(/** @type {any[]} */ (items), {
    rates: o.rates,
    ownerLatencyMs: o.latency ?? null,
    weight,
    tierOf,
  });
  const r = rankQueue({
    items: /** @type {any[]} */ (items),
    ready: /** @type {any[]} */ (ready),
    sizes,
    weight,
    wallTime,
  });
  return { ...r, ids: r.queue.map((i) => String(i.id)) };
}

test("the owner's answer latency is the median of answered_at minus the ask, and each owner decision on a path adds it", () => {
  const ledger = [
    { id: 'E-1', event: 'asked', decision: 'Q-1', at: iso(0) },
    { id: 'E-2', event: 'asked', decision: 'Q-2', at: iso(0) },
    { id: 'E-3', event: 'asked', decision: 'Q-3', at: iso(0) },
    { id: 'E-4', event: 'asked', decision: 'Q-4', at: iso(0) },
  ];
  const answered = [
    decision('Q-1', { state: 'done', answered_at: iso(2 * HOUR), answered_by: 'owner' }),
    decision('Q-2', { state: 'done', answered_at: iso(4 * HOUR), answered_by: 'owner' }),
    decision('Q-3', { state: 'done', answered_at: iso(6 * HOUR), answered_by: 'owner' }),
    // A default is not the owner's answer, and Q-5 was never asked through the ledger.
    decision('Q-4', { state: 'done', answered_at: iso(90 * HOUR), answered_via: 'default' }),
    decision('Q-5', { state: 'done', answered_at: iso(99 * HOUR), answered_by: 'owner' }),
  ];
  const latency = ownerAnswerLatency(ledger, /** @type {any[]} */ (answered));
  assert.deepEqual(latency, { median_ms: 4 * HOUR, decisions: 3 });

  // W-1 is light but waits on two owner decisions; W-3 is heavier in tokens with none.
  const items = [
    ...answered,
    work('W-1'),
    decision('D-1', { needs: ['W-1'] }),
    decision('D-2', { needs: ['D-1'] }),
    work('W-2', { needs: ['D-2'] }),
    work('W-3'),
    work('W-4', { needs: ['W-3'] }),
    work('W-9', { release: '1.0', needs: ['W-2', 'W-4'] }),
  ];
  const weights = { 'W-1': 1000, 'W-2': 1000, 'W-3': 100000, 'W-4': 100000, 'W-9': 0 };
  const rates = { by_tier: new Map([[2, 10]]), pooled: 10, samples: 3 };
  const r = rank(items, weights, { rates, latency: latency?.median_ms });
  const w1 = r.keys.get('W-1');
  assert.equal(w1?.path_basis, 'wall-time');
  assert.equal(w1?.longest_path_ms, (1000 + 1000) * 10 + 2 * 4 * HOUR, 'two owner answers');
  assert.equal(r.keys.get('W-3')?.longest_path_ms, 200000 * 10);
  assert.deepEqual(r.ids, ['W-1', 'W-3'], 'the short cheap path that waits on the owner is longer');
  assert.deepEqual([...r.critical], ['W-1']);
});

test('the wall-time path converts tokens at each tier’s rate, and falls back to tokens alone with no history', () => {
  // W-1 is a tier 3 chain of fewer tokens than W-3's tier 1 chain, but tier 3 runs slower.
  const items = [work('W-1'), work('W-3'), work('W-9', { release: '1.0', needs: ['W-1', 'W-3'] })];
  const weights = { 'W-1': 100000, 'W-3': 150000, 'W-9': 0 };
  const tiers = { 'W-1': 3, 'W-3': 1, 'W-9': 2 };
  const rates = {
    by_tier: new Map([
      [1, 1],
      [3, 5],
    ]),
    pooled: 2,
    samples: 10,
  };
  const timed = rank(items, weights, { rates, tiers });
  assert.equal(timed.keys.get('W-1')?.longest_path_ms, 100000 * 5);
  assert.equal(timed.keys.get('W-3')?.longest_path_ms, 150000 * 1);
  assert.deepEqual(timed.ids, ['W-1', 'W-3']);

  // No history: no rate, so the path weighs tokens alone and the heavier chain goes first.
  assert.equal(tierRates([], {}), null);
  const plain = rank(items, weights, { rates: tierRates([], {}), tiers });
  assert.equal(plain.keys.get('W-1')?.path_basis, 'tokens');
  assert.equal(plain.keys.get('W-1')?.longest_path_ms, null);
  assert.deepEqual(plain.ids, ['W-3', 'W-1']);
  assert.deepEqual([...plain.critical], ['W-3']);
});
