// The queue's wall-time path (HITLD-1045, design part 2.4): what the longest remaining path costs
// in time, not tokens. Pure: every input comes from the ledger's history, the tracker's items and
// the sizes the caller already has.
//
// - A tier's rate is the median milliseconds per token of its reported dispatches, each its span
//   from `dispatched` to `reported` over its token count (sizing.mjs historyFromLedger). A tier with
//   fewer than dispatch.estimate_min_samples such dispatches takes the rate of every tier pooled;
//   with fewer than that pooled there is no rate, and the path falls back to tokens alone.
// - The owner's answer latency is the median, over the owner's answered decisions, of each one's
//   `answered_at` minus its ask time, the first `asked` event for it in the ledger. A decision that
//   took its default or was resolved by a precedent is not the owner's answer, and one never asked
//   through the ledger has no ask time: both are left out.
// - On the path, a work item takes its estimate at its tier's rate; an open owner decision takes
//   the owner's answer latency, so every owner decision on a path adds it; any other decision or
//   an external item takes its own estimate at the pooled rate; a milestone takes nothing.

import { effectiveEvents } from '../ledger/summary.mjs';
import { estimateSettings } from '../ledger/ledger.mjs';

/**
 * @typedef {import('./item.mjs').Item} Item
 * @typedef {import('./sizing.mjs').HistoryEntry} HistoryEntry
 *
 * @typedef {object} TierRates milliseconds per token, from the ledger
 * @property {Map<number, number>} by_tier the tiers with enough samples of their own
 * @property {number} pooled every tier's samples together
 * @property {number} samples how many dispatches the pooled rate rests on
 */

const CLOSED = ['done', 'dropped'];
/** The decider an owner decision names (tracker/files/views.mjs). */
const OWNER = 'owner';

/** @param {number[]} xs */
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * The per-tier rate of tokens to time, or null when the history holds too few reported dispatches
 * with both a span and a token count (dispatch.estimate_min_samples, pooled across tiers).
 * @param {HistoryEntry[]} history @param {Record<string, any>} [d] policy.dispatch
 * @returns {TierRates | null}
 */
export function tierRates(history, d = {}) {
  const { min_samples: min } = estimateSettings(d);
  /** @type {Map<number, number[]>} */
  const byTier = new Map();
  /** @type {number[]} */
  const all = [];
  for (const h of history) {
    if (typeof h.durationMs !== 'number' || typeof h.tokens !== 'number' || h.tokens <= 0) continue;
    const rate = h.durationMs / h.tokens;
    all.push(rate);
    if (!byTier.has(h.tier)) byTier.set(h.tier, []);
    byTier.get(h.tier)?.push(rate);
  }
  if (all.length < Math.max(1, min)) return null;
  /** @type {Map<number, number>} */
  const rates = new Map();
  for (const [tier, xs] of byTier) if (xs.length >= Math.max(1, min)) rates.set(tier, median(xs));
  return { by_tier: rates, pooled: median(all), samples: all.length };
}

/**
 * The owner's median answer latency in milliseconds, or null when no owner decision was answered
 * after an `asked` event the ledger holds.
 * @param {Record<string, any>[]} ledger @param {Item[]} items
 * @returns {{ median_ms: number, decisions: number } | null}
 */
export function ownerAnswerLatency(ledger, items) {
  /** @type {Map<string, number>} */
  const asked = new Map();
  for (const e of effectiveEvents(ledger)) {
    if (e.event !== 'asked' || typeof e.decision !== 'string' || asked.has(e.decision)) continue;
    const at = Date.parse(String(e.at));
    if (Number.isFinite(at)) asked.set(e.decision, at);
  }
  /** @type {number[]} */
  const waits = [];
  for (const i of items) {
    if (i.kind !== 'decision' || typeof i.answered_at !== 'string') continue;
    if (!isOwners(i) || i.answered_via === 'default' || i.answered_via === 'precedent') continue;
    if (i.resolved_by_precedent) continue;
    const from = asked.get(String(i.id));
    const to = Date.parse(i.answered_at);
    if (from === undefined || !Number.isFinite(to) || to < from) continue;
    waits.push(to - from);
  }
  return waits.length ? { median_ms: median(waits), decisions: waits.length } : null;
}

/** An owner decision: the owner decides it, or answered it. @param {Item} i */
const isOwners = (i) => i.decider === OWNER || i.answered_by === OWNER;

/**
 * Every open entry's wall time on a path, in milliseconds, or null when there is no rate: the
 * path then weighs tokens alone. `weight` is the entry's token weight (queue.mjs weightsOf).
 * @param {Item[]} items
 * @param {{
 *   rates: TierRates | null,
 *   ownerLatencyMs?: number | null,
 *   weight: (id: string) => number,
 *   tierOf: (id: string) => number | undefined,
 * }} o tierOf: a work item's sizing tier
 * @returns {((id: string) => number) | null}
 */
export function wallTimesOf(items, o) {
  const rates = o.rates;
  if (!rates) return null;
  const latency = Math.max(0, Number(o.ownerLatencyMs) || 0);
  /** @type {Map<string, number>} */
  const ms = new Map();
  for (const i of items) {
    if (CLOSED.includes(String(i.state))) continue;
    const id = String(i.id);
    if (i.kind === 'milestone') ms.set(id, 0);
    else if (i.kind === 'decision' && isOwners(i)) ms.set(id, latency);
    else if (i.kind === 'work') {
      const tier = o.tierOf(id);
      const rate = (tier === undefined ? undefined : rates.by_tier.get(tier)) ?? rates.pooled;
      ms.set(id, o.weight(id) * rate);
    } else ms.set(id, o.weight(id) * rates.pooled);
  }
  return (id) => ms.get(id) ?? 0;
}
