// HITLD-1112: the ledger (version 4) and the trust log (version 2) carry requested_by, accountable
// and acted_by on every line the writer appends, filled from the event and the session it runs in,
// never from the caller; a line written before reads unchanged, and an older reader refuses a newer
// line rather than misread it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { memoryStore } from './helpers/memory-store.mjs';
import { removeTempDir, tempDir } from './helpers/tmp.mjs';
import {
  accountableOf,
  actedByOf,
  appendEvent,
  readLedger,
  requestedByOf,
} from '../lib/ledger/ledger.mjs';
import { ledgerKeyOf } from '../lib/ledger/writer.mjs';
import { SCHEMA_DIR, SchemaRegistry, schemas } from '../lib/schema/registry.mjs';
import {
  TRUST_KEY,
  readTrustEvents,
  recordTrustEvent,
  trustAccountableOf,
  trustActedByOf,
} from '../lib/rights/trust.mjs';
import { pullTrustEvents } from '../lib/merge/pull-request.mjs';
import { approvalSummary } from '../lib/merge/owner.mjs';

const WRITER = 'w-aaaaaaaaaaaaaaaa';
const AT = '2026-11-30T03:00:00.000Z';

/** A process that is not an executor and names its role and session. @param {string} dir */
const chief = (dir) => ({
  env: { HITLD_ROLE: 'chief-of-staff', HITLD_SESSION: 'cos-1' },
  cwd: dir,
  writer: WRITER,
});

test('the writer fills requested_by, accountable and acted_by from the event and the session, discarding the caller’s', (t) => {
  const dir = tempDir('hitld-accountability-');
  t.after(() => removeTempDir(dir));
  const store = memoryStore();
  const { event } = appendEvent(
    store,
    {
      event: 'dispatched',
      dispatch: 'D-1',
      item: 'W-1',
      // A caller cannot name these: they are the writer's.
      requested_by: 'W-9',
      accountable: 'owner',
      acted_by: { role: 'owner' },
    },
    { ...chief(dir), now: () => new Date(AT) },
  );
  assert.equal(event.schema_version, 4);
  assert.equal(event.requested_by, 'W-1');
  assert.equal(event.accountable, 'owner');
  assert.deepEqual(event.acted_by, { role: 'chief-of-staff', session: 'cos-1' });
  assert.deepEqual(schemas().validateEntity('ledger-entry', event), []);

  // An executor is its dispatch, never the orchestrator session whose variables it inherits.
  const ex = appendEvent(
    store,
    { event: 'logged', text: 'a call' },
    {
      env: { HITLD_ROLE: 'executor', HITLD_DISPATCH: 'D-2', HITLD_SESSION: 'orch-1' },
      cwd: dir,
      writer: WRITER,
    },
  ).event;
  assert.deepEqual(ex.acted_by, { role: 'executor', dispatch: 'D-2' });
  assert.equal(ex.requested_by, undefined, 'a logged call names no item');

  // A session that attests nothing: acted_by is left out, which reads as unknown.
  const bare = appendEvent(
    store,
    { event: 'merged', item: 'W-3' },
    { env: {}, cwd: dir, writer: WRITER },
  ).event;
  assert.equal(bare.acted_by, undefined);
  assert.equal(actedByOf(bare), null);
  assert.equal(bare.accountable, 'owner');
});

test('requested_by: the delegating decision on a delegated approval, the owner on their own, a run scope’s decision, the item', () => {
  const base = { schema_version: 4, id: 'E-1', at: AT };
  assert.equal(
    requestedByOf({
      ...base,
      event: 'merge-approved',
      role: 'chief-of-staff',
      decision: 'HITLD-855',
    }),
    'HITLD-855',
  );
  assert.equal(requestedByOf({ ...base, event: 'merge-approved' }), 'owner');
  assert.equal(
    requestedByOf({ ...base, event: 'dispatched', item: 'W-1', decision: 'HITLD-877' }),
    'HITLD-877',
  );
  assert.equal(requestedByOf({ ...base, event: 'reported', item: 'W-1' }), 'W-1');
  assert.equal(requestedByOf({ ...base, event: 'asked', decision: 'W-5', item: 'W-1' }), undefined);
});

test('a version 3 line reads unchanged: a missing accountable reads as the owner, a missing acted_by as unknown', () => {
  const store = memoryStore();
  const v3 = {
    schema_version: 3,
    id: 'E-01M8NCBEGW8MDT1F',
    event: 'merged',
    item: 'W-1',
    at: AT,
    session: 's-1',
  };
  store.append(ledgerKeyOf(WRITER), `${JSON.stringify(v3)}\n`);
  const read = readLedger(store);
  assert.deepEqual(read.problems, []);
  assert.deepEqual(read.events, [v3], 'nothing is added to an old line on reading');
  assert.equal(accountableOf(read.events[0]), 'owner');
  assert.equal(actedByOf(read.events[0]), null);

  // The same fact appended again by version 4 is a retry, not a conflict.
  const again = appendEvent(
    store,
    { id: v3.id, event: 'merged', item: 'W-1' },
    { env: { HITLD_ROLE: 'chief-of-staff', HITLD_SESSION: 'cos-1' }, writer: WRITER },
  );
  assert.equal(again.appended, false);
});

/**
 * A registry as the release before HITLD-1112 had it: ledger-entry version 3 and trust-event
 * version 1, without the three fields (both schemas are closed).
 * @param {string} dir
 */
function olderRegistry(dir) {
  cpSync(SCHEMA_DIR, dir, { recursive: true });
  /** @param {string} file @param {number} version */
  const back = (file, version) => {
    const path = join(dir, file);
    const s = JSON.parse(readFileSync(path, 'utf8'));
    s['x-hitld-schema-version'] = version;
    for (const k of ['requested_by', 'accountable', 'acted_by']) delete s.properties[k];
    writeFileSync(path, JSON.stringify(s));
  };
  back('trust-event.schema.json', 1);
  // trust-event refers to ledger-entry's $defs, which an older ledger-entry would not have had;
  // with the fields gone from trust-event, nothing refers to them.
  back('ledger-entry.schema.json', 3);
  return new SchemaRegistry(dir);
}

test('a version 4 ledger line and a version 2 trust event are refused by the readers before them', (t) => {
  const dir = tempDir('hitld-older-schemas-');
  t.after(() => removeTempDir(dir));
  const older = olderRegistry(dir);
  const store = memoryStore();
  const { event } = appendEvent(store, { event: 'merged', item: 'W-1' }, chief(dir));
  const refused = older.validateEntity('ledger-entry', event);
  assert.equal(refused.length, 1);
  assert.match(refused[0].message, /is 4, newer than this release knows \(3\)/);
  // Even read as version 3, the closed schema refuses the new fields rather than drop them.
  const forced = older.validateEntity('ledger-entry', { ...event, schema_version: 3 });
  assert.ok(forced.some((e) => /accountable/.test(`${e.path} ${e.message}`)));

  const line = recordTrustEvent(
    store,
    { kind: 'reversal', area: 'cache', subject: 'W-2' },
    AT,
    chief(dir),
  );
  assert.equal(line.schema_version, 2);
  assert.match(older.validateEntity('trust-event', line)[0].message, /is 2, newer .* \(1\)/);

  // This release's own reader refuses a trust line newer than it knows.
  const later = memoryStore();
  later.append(TRUST_KEY, `${JSON.stringify({ ...line, schema_version: 3 })}\n`);
  assert.throws(() => readTrustEvents(later), /line 1: schema_version is 3, newer/);
});

test('a version 1 trust event reads unchanged', () => {
  const store = memoryStore();
  const v1 = {
    schema_version: 1,
    kind: 'merge-approval',
    at: AT,
    area: 'cache',
    subject: 'W-1',
    decider: 'owner',
    commit: '3f9c2a1',
    latency_ms: 5000,
    as_presented: true,
  };
  store.append(TRUST_KEY, `${JSON.stringify(v1)}\n`);
  const [read] = readTrustEvents(store);
  assert.deepEqual(read, v1);
  assert.equal(trustAccountableOf(read), 'owner');
  assert.equal(trustActedByOf(read), null);
});

test('a delegated approval is recorded with the acting role as decider and the delegating decision as basis, and counts in none of the owner’s figures', (t) => {
  const dir = tempDir('hitld-delegated-trust-');
  t.after(() => removeTempDir(dir));
  const store = memoryStore();
  const presented = '2026-11-30T02:00:00.000Z';
  const merged = [
    {
      item: 'W-1',
      commit: '1111111',
      changed: ['docs/a.md'],
      delegated_by: null,
      approval: {
        at: '2026-11-30T02:00:10.000Z',
        presented_at: presented,
        as_presented: true,
        signed_off_by: 'Owner <owner@example.com>',
      },
    },
    {
      item: 'W-2',
      commit: '2222222',
      changed: ['docs/b.md'],
      delegated_by: null,
      approval: {
        at: '2026-11-30T02:00:01.000Z',
        presented_at: presented,
        as_presented: true,
        signed_off_by: 'Owner <owner@example.com>',
        delegated_by: 'HITLD-855',
        approved_by: 'chief-of-staff',
        reviewed_by: 'reviewer-1',
      },
    },
  ];
  const events = pullTrustEvents(/** @type {any} */ (merged), {});
  const written = events.map((e) => recordTrustEvent(store, e, AT, chief(dir)));
  const [own, delegated] = written;
  assert.equal(own.decider, 'owner');
  assert.equal(own.basis, undefined);
  assert.equal(own.requested_by, 'owner');
  assert.equal(delegated.decider, 'chief-of-staff');
  assert.equal(delegated.basis, 'HITLD-855');
  assert.equal(delegated.requested_by, 'HITLD-855');
  assert.equal(delegated.accountable, 'owner');
  assert.deepEqual(delegated.acted_by, { role: 'chief-of-staff', session: 'cos-1' });

  const summary = approvalSummary(readTrustEvents(store)).unassigned;
  assert.equal(summary.approvals, 1, 'only the owner’s own approval');
  assert.equal(summary.clean_run, 1);
  assert.equal(summary.median_latency_ms, 10000, 'the delegated approval’s latency is left out');
  assert.equal(summary.delegated_approvals, 1);
});

test('the environment cannot claim to be the owner: HITLD_ROLE=owner is not recorded as the role, on the ledger or the trust log', (t) => {
  const dir = tempDir('hitld-owner-claim-');
  t.after(() => removeTempDir(dir));
  const store = memoryStore();
  /** @param {NodeJS.ProcessEnv} env */
  const as = (env) => ({ env, cwd: dir, writer: WRITER });
  /** @param {Record<string, any>} o @param {string} item */
  const ledgerActor = (o, item) => appendEvent(store, { event: 'merged', item }, o).event.acted_by;
  /** @param {Record<string, any>} o @param {string} subject */
  const trustActor = (o, subject) =>
    recordTrustEvent(store, { kind: 'reversal', area: 'cache', subject }, AT, o).acted_by;

  // The session stays; the claimed role does not.
  const claim = as({ HITLD_ROLE: 'owner', HITLD_SESSION: 's-9' });
  assert.deepEqual(ledgerActor(claim, 'W-1'), { session: 's-9' });
  assert.deepEqual(trustActor(claim, 'W-1'), { session: 's-9' });
  // With nothing else to attest, the field is left out (unknown), never the owner.
  const only = as({ HITLD_ROLE: 'owner' });
  assert.equal(ledgerActor(only, 'W-2'), undefined);
  assert.equal(trustActor(only, 'W-2'), undefined);

  // A normal role still works on both.
  const cos = { role: 'chief-of-staff', session: 'cos-1' };
  assert.deepEqual(ledgerActor(chief(dir), 'W-3'), cos);
  assert.deepEqual(trustActor(chief(dir), 'W-3'), cos);

  // By hand, with no HITLD_ROLE, as before: the session alone, or nothing.
  const byHand = as({ HITLD_SESSION: 's-1' });
  assert.deepEqual(ledgerActor(byHand, 'W-4'), { session: 's-1' });
  assert.deepEqual(trustActor(byHand, 'W-4'), { session: 's-1' });
  assert.equal(ledgerActor(as({}), 'W-5'), undefined);
  assert.equal(trustActor(as({}), 'W-5'), undefined);
});
