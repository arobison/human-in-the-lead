// HITLD-1113 (decision HITLD-1096): merge approvals the chief of staff gave under the owner's
// delegation, recorded as the owner's before HITLD-1112, are reclassified by appended correction
// events. The original lines stay as written; a corrected approval no longer counts in the owner's
// clean run or latency, and the digest and run status show the owner's and the delegated apart.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from './helpers/memory-store.mjs';
import { removeTempDir, tempDir } from './helpers/tmp.mjs';
import { TRUST_KEY, readTrustEvents, recordTrustEvent } from '../lib/rights/trust.mjs';
import {
  approvalClasses,
  approvalCounts,
  approvalSummary,
  describeCorrections,
  reclassifyEvents,
  reclassifyPlan,
} from '../lib/merge/owner.mjs';
import { PARTS } from '../lib/digest/parts.mjs';

/** A merge approval as written before HITLD-1112: version 1, no decider beyond the owner. */
const v1 = (/** @type {string} */ item, /** @type {string} */ at, latency = 60_000) =>
  JSON.stringify({
    schema_version: 1,
    kind: 'merge-approval',
    at,
    area: 'docs',
    subject: item,
    decider: 'owner',
    commit: `${item.slice(-1)}`.repeat(7),
    latency_ms: latency,
    as_presented: true,
  }) + '\n';

/** The chief of staff's session, which appends the corrections. @param {string} dir */
const chief = (dir) => ({
  env: { HITLD_ROLE: 'chief-of-staff', HITLD_SESSION: 'cos-1' },
  cwd: dir,
});

/** A store holding three approvals recorded as the owner's: W-1 before the delegation, W-2 and W-3 after. */
function recorded() {
  const store = memoryStore();
  store.append(TRUST_KEY, v1('W-1', '2026-11-21T10:00:00.000Z', 10_000));
  store.append(TRUST_KEY, v1('W-2', '2026-11-23T10:00:00.000Z', 1_000));
  store.append(TRUST_KEY, v1('W-3', '2026-11-24T10:00:00.000Z', 2_000));
  return store;
}

test('a corrected approval no longer counts in the clean run or the latency, and the original line is unchanged', (t) => {
  const dir = tempDir('hitld-reclassify-');
  t.after(() => removeTempDir(dir));
  const store = recorded();
  const before = /** @type {string} */ (store.read(TRUST_KEY));
  const was = approvalSummary(readTrustEvents(store)).docs;
  assert.equal(was.approvals, 3);
  assert.equal(was.clean_run, 3);
  assert.equal(was.median_latency_ms, 2_000);

  const { events, missing } = reclassifyEvents(readTrustEvents(store), {
    items: ['W-2', 'W-3', 'W-9'],
    since: '2026-11-22',
    basis: 'HITLD-855',
  });
  assert.equal(events.length, 2);
  assert.deepEqual(missing, ['W-9'], 'an item with no approval to correct is named');
  const written = events.map((e) =>
    recordTrustEvent(store, e, '2026-12-04T09:00:00.000Z', chief(dir)),
  );
  for (const w of written) {
    assert.equal(w.kind, 'merge-approval');
    assert.equal(w.decider, 'chief-of-staff');
    assert.equal(w.basis, 'HITLD-855');
    assert.equal(w.requested_by, 'HITLD-855', 'the delegating decision asked for it');
    assert.deepEqual(w.acted_by, { role: 'chief-of-staff', session: 'cos-1' });
    assert.match(w.note, /^correction \(HITLD-1096\)/);
  }
  assert.equal(written[0].commit, '2222222', 'the correction names the approval it corrects');

  // Append-only: every line written before is there, byte for byte, ahead of the corrections.
  const after = /** @type {string} */ (store.read(TRUST_KEY));
  assert.equal(after.slice(0, before.length), before);
  assert.equal(after.split('\n').filter(Boolean).length, 5);

  const trust = readTrustEvents(store);
  assert.deepEqual(approvalClasses(trust), [
    'owner',
    'delegated',
    'delegated',
    'correction',
    'correction',
  ]);
  const now = approvalSummary(trust).docs;
  assert.equal(now.approvals, 1, 'only the owner’s own approval');
  assert.equal(now.clean_run, 1);
  assert.equal(now.median_latency_ms, 10_000, 'the corrected approvals’ latency is left out');
  assert.equal(now.delegated_approvals, 2, 'each counted once, where it was recorded');
  assert.deepEqual(approvalCounts(trust), { owner: 1, delegated: 2, reclassified: 2 });

  // Run again, it finds nothing new to correct.
  const again = reclassifyEvents(trust, {
    items: ['W-2', 'W-3'],
    since: '2026-11-22',
    basis: 'HITLD-855',
  });
  assert.deepEqual(again, { events: [], missing: [] });
  // An approval before `since` is not touched.
  assert.deepEqual(
    reclassifyEvents(trust, { items: ['W-1'], since: '2026-11-22', basis: 'HITLD-855' }).missing,
    ['W-1'],
  );
});

test('a revert of a corrected approval counts as a delegated revert, not an owner one', () => {
  const store = recorded();
  store.append(
    TRUST_KEY,
    JSON.stringify({
      schema_version: 1,
      kind: 'merge-reverted',
      at: '2026-11-25T10:00:00.000Z',
      area: 'docs',
      subject: 'W-2',
    }) + '\n',
  );
  assert.equal(approvalSummary(readTrustEvents(store)).docs.reverted, 1);
  const { events } = reclassifyEvents(readTrustEvents(store), {
    items: ['W-2'],
    since: '2026-11-22T00:00:00Z',
    basis: 'HITLD-865',
  });
  for (const e of events) recordTrustEvent(store, e, '2026-12-04T09:00:00.000Z', { env: {} });
  const s = approvalSummary(readTrustEvents(store)).docs;
  assert.equal(s.approvals, 2);
  assert.equal(s.reverted, 0);
  assert.equal(s.delegated_reverted, 1);
  assert.equal(s.clean_run, 0, 'the revert, after W-3 in the log, starts the run again');
});

test('the digest shows the owner’s approvals and the delegated apart, the corrected among the delegated', (t) => {
  const dir = tempDir('hitld-reclassify-digest-');
  t.after(() => removeTempDir(dir));
  const part = /** @type {(typeof PARTS)[number]} */ (PARTS.find((p) => p.id === 'approvals'));
  const store = recorded();
  const ctx = (/** @type {string | null} */ since) =>
    /** @type {any} */ ({ deps: { store }, since });
  const plain = part.collect(ctx(null));
  assert.deepEqual(plain.json, { merge_approvals: { owner: 3, delegated: 0, reclassified: 0 } });

  for (const e of reclassifyEvents(readTrustEvents(store), {
    items: ['W-2', 'W-3'],
    since: '2026-11-22',
    basis: 'HITLD-855',
  }).events) {
    recordTrustEvent(store, e, '2026-12-04T09:00:00.000Z', chief(dir));
  }
  const shown = part.collect(ctx('2026-12-01T00:00:00.000Z'));
  assert.deepEqual(shown.json, { merge_approvals: { owner: 1, delegated: 2, reclassified: 2 } });
  assert.equal(shown.section?.news, true, 'a correction since the last digest is news');
  assert.match(
    (shown.section?.entries.flat().join(' ') ?? '').replace(/\s+/g, ' '),
    /Merge approvals: 1 yours, 2 delegated \(2 of them recorded as yours and corrected\)/,
  );
  assert.equal(part.collect(ctx('2026-12-05T00:00:00.000Z')).section?.news, false);
  // No approval at all: no section.
  const empty = memoryStore();
  assert.equal(
    part.collect(/** @type {any} */ ({ deps: { store: empty }, since: null })).section,
    null,
  );
});

test('the dry run plans the corrections over each delegation’s window, prints them and the items not found, and appends nothing', () => {
  const store = recorded();
  // W-4 on the morning the delegation began, before it was narrowed; W-2 and W-3 after.
  store.append(TRUST_KEY, v1('W-4', '2026-11-22T10:00:00.000Z'));
  const before = store.read(TRUST_KEY);
  const windows = [
    { basis: 'D-855', since: '2026-11-22T00:00:00Z', until: '2026-11-22T18:41:43.510Z' },
    { basis: 'D-865', since: '2026-11-22T18:41:43.510Z' },
  ];
  const plan = reclassifyPlan(readTrustEvents(store), {
    items: ['W-4', 'W-3', 'W-1', 'W-9'],
    windows,
  });
  assert.deepEqual(
    plan.events.map((e) => [e.subject, e.basis]),
    [
      ['W-4', 'D-855'],
      ['W-3', 'D-865'],
    ],
  );
  assert.deepEqual(plan.missing, ['W-1', 'W-9'], 'W-1 is before either window');
  assert.equal(
    describeCorrections(plan),
    [
      '2 corrections to append:',
      '  W-4 in docs at 4444444: chief-of-staff under D-855',
      '  W-3 in docs at 3333333: chief-of-staff under D-865',
      'not found: W-1, W-9',
    ].join('\n'),
  );
  assert.equal(store.read(TRUST_KEY), before, 'a dry run appends nothing');
});
