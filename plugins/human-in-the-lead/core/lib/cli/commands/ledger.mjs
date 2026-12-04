// Piece (b): the ledger and orchestrator continuity (design parts 5.4 and 13.1), and what the
// chief of staff reads and records about the run: who holds the lease, and retiring a session that
// ended without a hand-over.

import { join } from 'node:path';
import { findRepoRoot, loadPolicy, policyDefaults } from '../../policy/policy.mjs';
import { openStore, privateStorePath } from '../../store/store.mjs';
import {
  LedgerError,
  appendEvent,
  correctsValidly,
  readLedger,
  startEstimateOf,
} from '../../ledger/ledger.mjs';
import { TOKENS_FAR_ABOVE_ESTIMATE } from '../../run/protocol.mjs';
import { inflight } from '../../ledger/inflight.mjs';
import { summary } from '../../ledger/summary.mjs';
import { readThroughIndex } from '../../store/index-db.mjs';
import { LeaseError } from '../../run/lease.mjs';
import { NO_SESSION, recordSession, resolveIdentity } from '../../run/identity.mjs';
import {
  Run,
  handOver,
  handoverDue,
  latestHandover,
  leaseStatus,
  pendingMergesLine,
  rebuildRun,
  releaseLease,
  reportingHere,
  resumeRun,
  startRun,
} from '../../run/run.mjs';
import { absorb } from '../../run/state.mjs';
import { gitReality } from '../../run/reality.mjs';
import { loadState } from '../../run/checkpoint.mjs';
import { recordMessage } from '../../run/messages.mjs';
import { refuseHeldElsewhere, restoreState } from '../../run/pulled.mjs';
import { recordPrimaryCheckout } from '../../env/primary.mjs';
import { executorSignal } from '../executor.mjs';
import { SyncRefused, pullBeforeRun, pushingAfter } from '../../store/auto-sync.mjs';
import { approvalCounts, revertEvents } from '../../merge/owner.mjs';
import { pendingMerges } from '../../merge/pending.mjs';
import { decisionsAt } from '../../friction/friction.mjs';
import { activePause } from '../../quota/pause.mjs';
import { declaredFigureAsks } from '../../quota/inputs.mjs';
import { diskCheck, diskWarning } from '../../machine/disk.mjs';
import { awaitingMerge } from '../../dispatch/plan.mjs';
import { backlogJson, branchChanges, mergeBacklog } from '../../dispatch/backlog.mjs';
import { readPullState } from '../../merge/pull-request.mjs';
import { readTrustEvents, recordTrustEvent } from '../../rights/trust.mjs';
import { VersionDriftError, runVersionCheck } from '../../install/drift.mjs';
import { CodedError } from '../errors.mjs';

/** @type {import('../args.mjs').ArgSpec} */
const STORE = {
  name: 'store',
  type: 'string',
  description:
    "The private store directory. Default: the project's, from policy.json (project.id) under $XDG_DATA_HOME/human-in-the-lead, else %LOCALAPPDATA%\\human-in-the-lead on Windows and ~/.local/share/human-in-the-lead elsewhere",
};
/** @type {import('../args.mjs').ArgSpec} */
const SESSION = {
  name: 'session',
  type: 'string',
  description:
    "This orchestrator session's ID. Default: $HITLD_SESSION, else the harness's session ID, else the one run start recorded for this worktree (run start makes one when there is none)",
};
/** @type {import('../args.mjs').ArgSpec} */
const HOST = {
  name: 'host',
  type: 'string',
  description:
    "The machine this session runs on. Default: the host run start or run resume recorded for this session, else this machine's host name",
};
/** @type {import('../args.mjs').ArgSpec} */
const HARNESS_REF = {
  name: 'harness-ref',
  type: 'string',
  description:
    "This session's own reference in its harness, where it has one (a cloud session's ID): recorded with the lease, so the chief of staff sends wakes there",
};

/** @type {import('../args.mjs').ArgSpec} */
const NO_SYNC = {
  name: 'no-sync',
  type: 'boolean',
  description:
    "Do not pull the private store from its remote first (the owner's way past a remote whose head does not open or merge). Without a remote, nothing is pulled either way",
};

/** --context-percent as a share, or null. @param {Record<string, unknown>} input */
const contextShareOf = (input) =>
  typeof input['context-percent'] === 'number' ? input['context-percent'] / 100 : null;

/**
 * The store and the settings that come from policy.
 * @param {Record<string, unknown>} input @param {import('../table.mjs').CommandContext} ctx
 */
function setup(input, ctx) {
  const loaded = loadPolicy({ cwd: ctx.cwd });
  const policy = loaded.policy ?? policyDefaults();
  /** @type {string} */
  let root;
  if (typeof input.store === 'string') {
    root = input.store;
  } else {
    if (!loaded.policy) {
      const why = loaded.errors.map((e) => `${e.path} ${e.message}`).join('; ');
      throw new CodedError(
        'policy',
        `cannot find the private store without a valid policy.json (${why}); or pass --store`,
      );
    }
    root = privateStorePath(loaded.policy.project.id, {
      env: ctx.env,
      repoRoot: findRepoRoot(ctx.cwd) ?? undefined,
    });
  }
  return {
    store: openStore(root),
    hash: loaded.hash,
    projectId: loaded.policy?.project.id ?? null,
    concurrency: policy.execution?.max_executors?.value,
    kept: policy.run?.checkpoints_kept,
    expirySeconds: policy.run?.lease_expiry_seconds,
    orchestrator: /** @type {Record<string, number | undefined>} */ (policy.orchestrator ?? {}),
    mainBranch: /** @type {string | undefined} */ (policy.merge?.main_branch),
    cwd: ctx.cwd,
    policy,
  };
}

/**
 * This session's identity, resolved once per command (run/identity.mjs). Only run start may make a
 * new session ID; with none, every other command is refused.
 * @param {Record<string, unknown>} input @param {import('../table.mjs').CommandContext} ctx
 * @param {import('../../store/store.mjs').PrivateStore} store @param {{ start?: boolean }} [o]
 */
function who(input, ctx, store, o = {}) {
  const id = resolveIdentity({ input, env: ctx.env, cwd: ctx.cwd, store, start: o.start });
  if (!id.session) throw new CodedError('usage', NO_SESSION);
  return {
    session: id.session,
    host: id.host,
    source: /** @type {import('../../run/identity.mjs').SessionSource} */ (id.source),
    cwd: ctx.cwd,
    ...(ctx.now ? { now: ctx.now } : {}),
  };
}

/**
 * What run start and run resume say about the identity they took the lease with, after recording it
 * for later calls in this worktree.
 * @param {import('../../store/store.mjs').PrivateStore} store
 * @param {ReturnType<typeof who>} me @param {import('../table.mjs').CommandContext} ctx
 */
function remember(store, me, ctx) {
  recordSession(store, ctx.cwd, me, ctx.now ? ctx.now() : new Date());
  return { session: me.session, host: me.host, source: me.source };
}

/**
 * What run start and run resume say about versions (design part 16.5, Upgrades).
 * @param {import('../../install/drift.mjs').Drift | null} d
 */
const versionOut = (d) =>
  d && {
    running: d.running,
    pin: d.pin,
    data: d.data,
    ...(d.newer.length ? { newer: d.newer } : {}),
    upgrade: d.upgrade,
    ...(d.warnings.length ? { warnings: d.warnings } : {}),
  };

/**
 * @param {() => import('../table.mjs').CommandResult | Promise<import('../table.mjs').CommandResult>} fn
 */
async function guarded(fn) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof LeaseError) {
      return {
        ok: false,
        error: `lease-${e.code}`,
        message: e.message,
        holder: e.holder,
        ...(e.differs.length ? { differs: e.differs } : {}),
      };
    }
    if (e instanceof LedgerError)
      return { ok: false, error: 'invalid-event', message: e.message, errors: e.errors };
    if (e instanceof VersionDriftError) {
      return { ok: false, error: e.code, message: e.message, version: versionOut(e.drift) };
    }
    if (e instanceof SyncRefused) {
      return {
        ok: false,
        error: e.code,
        message: e.message,
        cause: e.report.error,
        store_sync: { pull: e.report },
      };
    }
    throw e;
  }
}

/**
 * The only events raw append may write: about decisions and about work already reported. Every
 * dispatch lifecycle event (dispatched, started, reported, abandoned, unclaimed) and the run and
 * lease events belong to the run module alone, since they decide what is live and who may act.
 */
/** @type {Record<string, string[]>} */
const RAW_APPEND_FIELDS = {
  asked: ['decision', 'dispatch', 'notes'],
  sent: ['decision', 'notes'],
  answered: ['decision', 'notes'],
  logged: ['text', 'item', 'dispatch', 'area', 'notes', 'corrects'],
  verified: [
    'item',
    'result',
    'defects',
    'dispatch',
    'branch',
    'commit',
    'role',
    'notes',
    'corrects',
  ],
  merged: ['item', 'dispatch', 'branch', 'commit', 'notes', 'corrects'],
  reverted: ['item', 'dispatch', 'commit', 'notes', 'corrects'],
  // The chief of staff's own sighting of friction (HITLD-595): marked self-recognized, with the
  // decision count filled in here, so the independent reader's reading can be compared with it.
  friction: ['friction_class', 'source', 'evidence', 'cause', 'notes'],
};
const RAW_APPEND_EVENTS = Object.keys(RAW_APPEND_FIELDS);
/**
 * What a correction of a completion does not copy from it: its own, or set afresh. A corrected
 * figure is typed by hand, so the harness's counts the original carried do not stand beside it
 * (HITLD-438); what the executor said it cost does.
 */
const OWN_FIELDS = [
  'id',
  'at',
  'schema_version',
  'run',
  'corrects',
  'notes',
  'tokens',
  'tokens_source',
  'usage',
];
/**
 * The parts a completion's tokens are the sum of: the flag, the ledger's usage field, and what it
 * is. Cache reads are kept apart and never counted (schemas/ledger-entry.schema.json, usage).
 * @type {[string, 'input_tokens' | 'output_tokens' | 'cache_write_tokens', string][]}
 */
const TOKEN_PARTS = [
  ['input-tokens', 'input_tokens', 'Uncached input, from the session record: a part of the total'],
  ['output-tokens', 'output_tokens', 'Output, from the session record: a part of the total'],
  [
    'cache-write-tokens',
    'cache_write_tokens',
    'Input written to the cache, from the session record: a part of the total',
  ],
];

/**
 * The figure a correction records (HITLD-1125). Given the parts, the total is their sum, and a
 * --tokens that disagrees with them is refused: a total typed by hand beside its parts was how
 * HITLD-1054 came to read 330,997 for parts that sum to 210,997. Given no parts, --tokens alone.
 * @param {Record<string, unknown>} input
 * @returns {{ ok: true, tokens: number, usage: Record<string, number> | null } | { ok: false, error: string, message: string, [k: string]: unknown }}
 */
function correctedFigure(input) {
  /** @param {unknown} v */
  const whole = (v) => Number.isInteger(v) && /** @type {number} */ (v) >= 0;
  const named = [...TOKEN_PARTS.map(([flag]) => flag), 'cache-read-tokens'];
  const bad = ['tokens', ...named].filter((f) => input[f] !== undefined && !whole(input[f]));
  if (bad.length) {
    return {
      ok: false,
      error: 'usage',
      message: `${bad.map((f) => `--${f}`).join(', ')} must be a whole number, 0 or more`,
    };
  }
  const given = TOKEN_PARTS.filter(([flag]) => input[flag] !== undefined);
  if (!given.length) {
    if (input['cache-read-tokens'] !== undefined) {
      return {
        ok: false,
        error: 'usage',
        message: `--cache-read-tokens is kept beside the parts: give ${TOKEN_PARTS.map(([f]) => `--${f}`).join(', ')} with it`,
      };
    }
    if (input.tokens === undefined) {
      return {
        ok: false,
        error: 'usage',
        message: `give the parts from the session record (${TOKEN_PARTS.map(([f]) => `--${f}`).join(', ')}), or --tokens when no record is available`,
      };
    }
    return { ok: true, tokens: /** @type {number} */ (input.tokens), usage: null };
  }
  if (given.length < TOKEN_PARTS.length) {
    const missing = TOKEN_PARTS.filter(([flag]) => input[flag] === undefined);
    return {
      ok: false,
      error: 'usage',
      message: `the total is the sum of every part: give ${missing.map(([f]) => `--${f}`).join(', ')} too (0 when the record has none)`,
    };
  }
  /** @type {Record<string, number>} */
  const usage = {};
  let sum = 0;
  for (const [flag, field] of TOKEN_PARTS) {
    usage[field] = /** @type {number} */ (input[flag]);
    sum += usage[field];
  }
  if (input['cache-read-tokens'] !== undefined) {
    usage.cache_read_tokens = /** @type {number} */ (input['cache-read-tokens']);
  }
  if (input.tokens !== undefined && input.tokens !== sum) {
    return {
      ok: false,
      error: 'tokens-disagree',
      message: `--tokens ${input.tokens} disagrees with its parts, which sum to ${sum} (input ${usage.input_tokens} + output ${usage.output_tokens} + cache writes ${usage.cache_write_tokens}; cache reads are never counted); leave --tokens out and the total is computed`,
      sum,
    };
  }
  return { ok: true, tokens: sum, usage };
}

/**
 * What a correction of a dispatch's start estimate does not copy from it: its own, or set afresh.
 * A corrected estimate is typed by hand and rests on no completion (HITLD-450).
 */
const OWN_ESTIMATE_FIELDS = [
  'id',
  'at',
  'schema_version',
  'run',
  'corrects',
  'notes',
  'estimate_tokens',
  'estimate_source',
  'estimate_samples',
];
/** Fields the system sets: a caller's are dropped, not refused. */
const SYSTEM_FIELDS = ['id', 'run', 'at', 'schema_version'];

/** @type {import('../table.mjs').Command[]} */
const table = [
  {
    name: 'ledger append',
    summary:
      'Append an asked, sent, answered, logged, verified, merged, reverted or friction event, as the session holding the lease (its ID, run and time are set here)',
    built_by: 'b',
    args: [
      {
        name: 'event',
        type: 'string',
        positional: true,
        required: true,
        description:
          'The event as JSON. event and any required fields; id, schema_version and at are filled in. Fields: schemas/ledger-entry.schema.json',
      },
      SESSION,
      HOST,
      STORE,
    ],
    run: (input, ctx) =>
      guarded(() => {
        let event;
        try {
          event = JSON.parse(String(input.event));
        } catch (e) {
          return {
            ok: false,
            error: 'usage',
            message: `the event is not JSON: ${/** @type {Error} */ (e).message}`,
          };
        }
        if (typeof event !== 'object' || event === null || Array.isArray(event)) {
          return { ok: false, error: 'usage', message: 'the event must be a JSON object' };
        }
        if (!RAW_APPEND_EVENTS.includes(event.event)) {
          return {
            ok: false,
            error: 'forbidden-event',
            message: `raw append writes only ${RAW_APPEND_EVENTS.join(', ')} events, not ${JSON.stringify(event.event)}; dispatch, report, abandon, release, run and lease events are written only by the run module`,
          };
        }
        const s = setup(input, ctx);
        const loaded = loadState(s.store);
        if (!loaded.state) {
          throw new CodedError(
            'no-run',
            `no run state (${loaded.problems.join('; ')}); start a run with hitld run start`,
          );
        }
        // Run.record refuses a session that does not hold the lease, then appends and checkpoints.
        const by = who(input, ctx, s.store);
        const run = new Run(
          s.store,
          { ...by, kept: s.kept, expirySeconds: s.expirySeconds },
          loaded.state,
        );
        // The ID, run and time are the system's, never the caller's.
        const fields = Object.fromEntries(
          Object.entries(event).filter(([k]) => !SYSTEM_FIELDS.includes(k)),
        );
        const allowed = ['event', ...RAW_APPEND_FIELDS[event.event]];
        const unknown = Object.keys(fields).filter((k) => !allowed.includes(k));
        if (unknown.length) {
          return {
            ok: false,
            error: 'forbidden-field',
            message: `a ${event.event} event may carry only ${allowed.join(', ')}; not ${unknown.join(', ')}`,
          };
        }
        if (fields.corrects !== undefined) {
          // A correction may only rewrite an event of its own kind about the same item or dispatch,
          // and that kind must be one raw append could have written.
          const target = readLedger(s.store).events.find((e) => e.id === fields.corrects);
          if (
            !target ||
            !RAW_APPEND_EVENTS.includes(target.event) ||
            !correctsValidly(target, /** @type {any} */ (fields))
          ) {
            return {
              ok: false,
              error: 'forbidden-correction',
              message: `corrects ${JSON.stringify(fields.corrects)}, which is ${target ? `a ${target.event} event about ${target.item ?? target.dispatch ?? 'something else'}` : 'not in the ledger'}; a correction must name an earlier ${fields.event} event with the same item or dispatch`,
            };
          }
        }
        if (fields.event === 'friction') {
          fields.self_recognized = true;
          const at = typeof fields.evidence?.at === 'string' ? fields.evidence.at : undefined;
          fields.decisions = decisionsAt(
            readLedger(s.store).events,
            at ?? (ctx.now ? ctx.now() : new Date()).toISOString(),
          );
        }
        // An event no dispatch writes says which session and machine wrote it.
        const { event: written, appended } = run.record(
          fields.dispatch === undefined
            ? { ...fields, session: by.session, host: by.host }
            : fields,
        );
        // A revert of a merge the owner approved is trust-calibration data (design 14.2).
        if (appended && written.event === 'reverted' && typeof written.item === 'string') {
          for (const ev of revertEvents(readTrustEvents(s.store), written.item)) {
            recordTrustEvent(s.store, ev, written.at);
          }
        }
        return { ok: true, appended, event: written };
      }),
  },
  {
    name: 'ledger correct-tokens',
    summary:
      "Correct a completion's recorded token count: a reported event that corrects the named one, as the session holding the lease",
    built_by: 'b',
    args: [
      {
        name: 'event',
        type: 'string',
        positional: true,
        required: true,
        description:
          "The ID of the reported event whose tokens are wrong (reported-<dispatch ID> for a dispatch's completion), or of the correction that now stands for it",
      },
      {
        name: 'tokens',
        type: 'integer',
        description:
          'What the dispatch cost: output tokens plus fresh input (uncached input and cache writes), never cache reads. With the parts, computed from them, and refused when it disagrees with them',
      },
      ...TOKEN_PARTS.map(([name, , description]) => ({
        name,
        type: /** @type {const} */ ('integer'),
        description,
      })),
      {
        name: 'cache-read-tokens',
        type: 'integer',
        description:
          'Input read from the cache, from the same record: kept beside the parts, never counted in the total',
      },
      {
        name: 'why',
        type: 'string',
        required: true,
        description:
          'Why the recorded figure is wrong, in a sentence: recorded with the correction',
      },
      SESSION,
      HOST,
      STORE,
    ],
    run: (input, ctx) =>
      guarded(() => {
        const why = String(input.why ?? '').trim();
        const figure = correctedFigure(input);
        if (!figure.ok) return figure;
        const { tokens, usage } = figure;
        if (!why)
          return { ok: false, error: 'usage', message: '--why must say why, in a sentence' };
        const s = setup(input, ctx);
        const loaded = loadState(s.store);
        if (!loaded.state) {
          throw new CodedError(
            'no-run',
            `no run state (${loaded.problems.join('; ')}); start a run with hitld run start`,
          );
        }
        const by = who(input, ctx, s.store);
        const run = new Run(
          s.store,
          { ...by, kept: s.kept, expirySeconds: s.expirySeconds },
          loaded.state,
        );
        const id = String(input.event);
        const events = readLedger(s.store).events;
        const target = events.find((e) => e.id === id);
        if (!target || target.event !== 'reported') {
          return {
            ok: false,
            error: 'forbidden-correction',
            message: `${id} is ${target ? `a ${target.event} event` : 'not in the ledger'}; only a completion (a reported event) has a token count to correct`,
          };
        }
        // One correction stands for an event at a time: a second one corrects the first, so the
        // ledger never holds two figures for the same completion.
        const standing = events.find((e) => e.corrects === id && correctsValidly(target, e));
        if (standing) {
          return {
            ok: false,
            error: 'already-corrected',
            message: `${id} was already corrected by ${standing.id} (tokens ${standing.tokens}); correct ${standing.id} instead`,
            corrected_by: standing.id,
          };
        }
        if (target.tokens === tokens) {
          return {
            ok: true,
            appended: false,
            event: target,
            message: `${id} already records ${tokens} tokens`,
          };
        }
        // The correction is the completion again, with the right figure: every other field stands,
        // so the correction changes nothing but the tokens wherever the ledger is read.
        const kept = Object.fromEntries(
          Object.entries(target).filter(([k]) => !OWN_FIELDS.includes(k)),
        );
        const before = target.tokens ?? null;
        const { event: written, appended } = run.record({
          ...kept,
          tokens,
          tokens_source: 'typed',
          ...(usage ? { usage } : {}),
          corrects: id,
          notes: `${target.notes ? `${target.notes}; ` : ''}tokens corrected from ${before ?? 'none'} to ${tokens} by ${by.session}: ${why}`,
        });
        return { ok: true, appended, event: written, tokens: { before, after: tokens } };
      }),
  },
  {
    name: 'ledger correct-estimate',
    summary:
      "Correct a dispatch's recorded start estimate: a dispatched event that corrects the named one, as the session holding the lease",
    built_by: 'b',
    args: [
      {
        name: 'event',
        type: 'string',
        positional: true,
        required: true,
        description:
          'The ID of the dispatched event whose estimate is wrong (dispatched-<dispatch ID>), or of the correction that now stands for it',
      },
      {
        name: 'tokens',
        type: 'integer',
        required: true,
        description:
          "What the estimate should have been: most often the tier's default (dispatch.default_estimates)",
      },
      {
        name: 'why',
        type: 'string',
        required: true,
        description:
          'Why the recorded estimate is wrong, in a sentence: recorded with the correction',
      },
      SESSION,
      HOST,
      STORE,
    ],
    run: (input, ctx) =>
      guarded(() => {
        const tokens = /** @type {number} */ (input.tokens);
        const why = String(input.why ?? '').trim();
        if (!Number.isInteger(tokens) || tokens < 0) {
          return {
            ok: false,
            error: 'usage',
            message: '--tokens must be a whole number, 0 or more',
          };
        }
        if (!why)
          return { ok: false, error: 'usage', message: '--why must say why, in a sentence' };
        const s = setup(input, ctx);
        const d = s.policy.dispatch;
        const loaded = loadState(s.store);
        if (!loaded.state) {
          throw new CodedError(
            'no-run',
            `no run state (${loaded.problems.join('; ')}); start a run with hitld run start`,
          );
        }
        const by = who(input, ctx, s.store);
        const run = new Run(
          s.store,
          { ...by, kept: s.kept, expirySeconds: s.expirySeconds },
          loaded.state,
        );
        const id = String(input.event);
        const events = readLedger(s.store).events;
        const target = events.find((e) => e.id === id);
        if (!target || target.event !== 'dispatched') {
          return {
            ok: false,
            error: 'forbidden-correction',
            message: `${id} is ${target ? `a ${target.event} event` : 'not in the ledger'}; only a dispatch (a dispatched event) has a start estimate to correct`,
          };
        }
        if (typeof target.estimate_tokens !== 'number') {
          // A follow-up carries no estimate of its own: the item's earlier one stands for it.
          const from = startEstimateOf(events, target.dispatch, target.item, d);
          return {
            ok: false,
            error: 'no-estimate',
            message: `${id} carries no estimate of its own${from ? `: ${target.dispatch} reads the one on ${from.event} (${from.dispatch}); correct that one` : ''}`,
            ...(from ? { reads_from: from.event } : {}),
          };
        }
        // One correction stands for an event at a time: a second one corrects the first, so the
        // ledger never holds two estimates for the same dispatch.
        const standing = events.find((e) => e.corrects === id && correctsValidly(target, e));
        if (standing) {
          return {
            ok: false,
            error: 'already-corrected',
            message: `${id} was already corrected by ${standing.id} (estimate ${standing.estimate_tokens}); correct ${standing.id} instead`,
            corrected_by: standing.id,
          };
        }
        const before = startEstimateOf(events, target.dispatch, target.item, d);
        if (target.estimate_tokens === tokens) {
          return {
            ok: true,
            appended: false,
            event: target,
            message: `${id} already records an estimate of ${tokens}`,
          };
        }
        // The correction is the dispatch again, with the right estimate: every other field stands,
        // so it changes nothing but the estimate wherever the ledger is read. It is typed by hand
        // and rests on no completion.
        const kept = Object.fromEntries(
          Object.entries(target).filter(([k]) => !OWN_ESTIMATE_FIELDS.includes(k)),
        );
        const { event: written, appended } = run.record({
          ...kept,
          estimate_tokens: tokens,
          estimate_source: 'typed',
          estimate_samples: 0,
          corrects: id,
          notes: `${target.notes ? `${target.notes}; ` : ''}estimate corrected from ${target.estimate_tokens} to ${tokens} by ${by.session}: ${why}`,
        });
        const after = startEstimateOf(readLedger(s.store).events, target.dispatch, target.item, d);
        /** @param {ReturnType<typeof startEstimateOf>} e */
        const reading = (e) =>
          e
            ? {
                recorded: e.recorded,
                reads_as: e.tokens,
                source: e.source,
                ...(e.capped ? { capped_at: e.cap } : {}),
                // A completion that would record more than this is refused without
                // --tokens-over-estimate, unless its figure is measured.
                refused_above: e.tokens * TOKENS_FAR_ABOVE_ESTIMATE,
              }
            : null;
        return {
          ok: true,
          appended,
          event: written,
          estimate: { before: reading(before), after: reading(after) },
        };
      }),
  },
  {
    name: 'ledger tail',
    summary:
      "Show the latest ledger events, read through the local index, with this machine's display numbers for their dispatches",
    built_by: 'b',
    args: [{ name: 'limit', type: 'integer', description: 'How many events (default 10)' }, STORE],
    run: async (input, ctx) => {
      const { store } = setup(input, ctx);
      const n = Math.max(1, /** @type {number | undefined} */ (input.limit) ?? 10);
      // The index ingests the union of the writers' files and numbers new dispatches as it does.
      const read = await readThroughIndex(store, { limit: n });
      const shown = new Set(read.events.map((e) => e.dispatch).filter((d) => d !== undefined));
      return {
        ok: true,
        total: read.total,
        events: read.events,
        // This machine's numbers: short names for people, never written into trailers or briefs.
        dispatch_numbers: Object.fromEntries(
          read.numbers.filter((x) => shown.has(x.dispatch)).map((x) => [x.dispatch, x.number]),
        ),
        ledger_problems: readLedger(store).problems,
      };
    },
  },
  {
    name: 'ledger in-flight',
    summary: 'Dispatches without a terminal event, for restart',
    built_by: 'b',
    args: [STORE],
    run: (input, ctx) => {
      const { store } = setup(input, ctx);
      const { events, problems } = readLedger(store);
      return { ok: true, in_flight: inflight(events), ledger_problems: problems };
    },
  },
  {
    name: 'ledger summary',
    summary: 'The run report: tokens per accepted item, first-pass yield, waste, decision latency',
    built_by: 'b',
    args: [STORE],
    run: (input, ctx) => {
      const s = setup(input, ctx);
      return { ok: true, ...summary(s.store, s.policy.dispatch) };
    },
  },
  {
    name: 'run start',
    summary: 'Start a run: record it in the ledger, write the first checkpoint and hold the lease',
    built_by: 'b',
    args: [
      { name: 'id', type: 'string', description: 'The run ID. Default: <date>-<n>' },
      {
        name: 'scope',
        type: 'string',
        description:
          'What the run covers, as JSON: items, milestones, budget_tokens, max_executors, stop_when. max_executors defaults to policy execution.max_executors',
      },
      {
        name: 'replace',
        type: 'boolean',
        description:
          'Start even though the last run still holds a fresh lease or has work in flight',
      },
      NO_SYNC,
      SESSION,
      HOST,
      HARNESS_REF,
      STORE,
    ],
    run: (input, ctx) =>
      guarded(async () => {
        const s = setup(input, ctx);
        const me = who(input, ctx, s.store, { start: true });
        runVersionCheck(s.store, me); // before the pull: a refused release fetches nothing
        const pull = await pullBeforeRun('run start', input, ctx);
        if (input.replace !== true) {
          refuseHeldElsewhere({
            ...me,
            store: s.store,
            kept: s.kept,
            pull,
            override: '--replace',
          });
        }
        /** @type {Record<string, unknown>} */
        let scope = {};
        if (typeof input.scope === 'string') {
          try {
            scope = JSON.parse(input.scope);
          } catch (e) {
            return {
              ok: false,
              error: 'usage',
              message: `--scope is not JSON: ${/** @type {Error} */ (e).message}`,
            };
          }
        }
        if (scope.max_executors === undefined && s.concurrency !== undefined) {
          scope.max_executors = s.concurrency;
        }
        const run = startRun(s.store, {
          ...me,
          id: /** @type {string | undefined} */ (input.id),
          scope,
          policyHash: s.hash,
          replace: input.replace === true,
          harnessRef: /** @type {string | undefined} */ (input['harness-ref']),
          kept: s.kept,
          expirySeconds: s.expirySeconds,
        });
        // Where the owner's primary checkout is, for `hitld env exec` to load policy from (part 13.2).
        // Only after the run has started, so a refused start records nothing. A failure does not stop the run: without a record `env exec` refuses every task, which
        // is the safe outcome. It is reported so the owner sees why.
        /** @type {Record<string, unknown>} */
        let primary = { recorded: false, error: 'no policy.json, so no project to record it for' };
        if (s.projectId) {
          try {
            primary = {
              ...recordPrimaryCheckout(s.store, { projectId: s.projectId, cwd: ctx.cwd }),
            };
          } catch (e) {
            primary = { recorded: false, error: /** @type {Error} */ (e).message };
          }
        }
        const identity = remember(s.store, me, ctx);
        return {
          ok: true,
          run: run.state.run,
          identity,
          checkpoint: run.state.checkpoint.number,
          primary_checkout: primary,
          version: versionOut(run.drift),
          handover: handOver(run.state, readLedger(s.store).events),
          ...(pull ? { store_sync: { pull } } : {}),
        };
      }),
  },
  {
    name: 'run checkpoint',
    summary:
      'A clean point with nothing new to record: absorb the ledger into the run state and renew the lease',
    built_by: 'b',
    args: [SESSION, HOST, STORE],
    run: (input, ctx) =>
      guarded(() => {
        const s = setup(input, ctx);
        const loaded = loadState(s.store);
        if (!loaded.state)
          throw new CodedError(
            'no-run',
            `no run state (${loaded.problems.join('; ')}); run hitld run rebuild`,
          );
        const run = new Run(
          s.store,
          { ...who(input, ctx, s.store), kept: s.kept, expirySeconds: s.expirySeconds },
          loaded.state,
        );
        const state = run.checkpoint();
        return {
          ok: true,
          checkpoint: state.checkpoint.number,
          ledger_position: state.ledger_position,
        };
      }),
  },
  {
    name: 'run resume',
    summary: 'Take the lease, reconcile in-flight work and print the hand-over summary',
    built_by: 'b',
    args: [
      {
        name: 'live',
        type: 'string',
        description:
          'Comma-separated dispatch IDs the harness still shows running (or "none"). Without it nothing is called dead and nothing is abandoned: in-flight work is listed as unverified',
      },
      {
        name: 'force',
        type: 'boolean',
        description:
          'Take the lease although it has not expired and was not released (the owner says so, for example when moving machines)',
      },
      NO_SYNC,
      SESSION,
      HOST,
      HARNESS_REF,
      STORE,
    ],
    run: (input, ctx) =>
      guarded(async () => {
        const s = setup(input, ctx);
        const me = who(input, ctx, s.store);
        runVersionCheck(s.store, me); // before the pull: a refused release fetches nothing
        const pull = await pullBeforeRun('run resume', input, ctx);
        const rebuilt = pull?.status === 'done' && restoreState(s.store, s.kept);
        if (input.force !== true) {
          refuseHeldElsewhere({
            ...me,
            store: s.store,
            kept: s.kept,
            pull,
            override: '--force',
          });
        }
        const live =
          typeof input.live === 'string'
            ? input.live
                .split(',')
                .map((x) => x.trim())
                .filter((x) => x && x !== 'none')
            : null;
        const reality = gitReality({ cwd: s.cwd, mainBranch: s.mainBranch });
        if (live) reality.live = () => live;
        const r = await resumeRun(s.store, {
          ...me,
          force: input.force === true,
          kept: s.kept,
          expirySeconds: s.expirySeconds,
          harnessRef: /** @type {string | undefined} */ (input['harness-ref']),
          reality,
        });
        const identity = remember(s.store, me, ctx);
        // Merges the owner approved or was shown that have not happened: first, so the successor
        // applies them before it starts anything (HITLD-823).
        const events = readLedger(s.store).events;
        const pending = pendingMerges(s.store, events, r.run.state.merge_queue.waiting);
        return {
          ok: true,
          merges_pending: pending,
          ...(pending.length
            ? {
                first: `${pendingMergesLine(pending)} Run hitld merge for them before you start anything.`,
              }
            : {}),
          identity,
          took_over: r.tookOver,
          recovered_from: r.recoveredFrom,
          problems: r.problems,
          reported: r.reported,
          adopted: r.adopted,
          abandoned: r.abandoned,
          unclaim_items: r.unclaimed_items,
          follow_up: r.follow_up,
          foreign: r.foreign,
          unverified: r.unverified,
          version: versionOut(r.drift),
          handover: handOver(r.run.state, events, pending),
          ...(pull ? { store_sync: { pull, rebuilt_state: rebuilt } } : {}),
        };
      }),
  },
  {
    name: 'run status',
    summary:
      'Who holds the run lease and where wakes go, whether it is free for a successor, and whether its holder should hand over. Reads only',
    built_by: 'b',
    args: [
      {
        name: 'context-percent',
        type: 'integer',
        description:
          'When the holder asks: the percentage of its context it has used, as its harness shows it; compared with policy orchestrator.handover_context_share',
      },
      STORE,
    ],
    run: (input, ctx) =>
      guarded(() => {
        const s = setup(input, ctx);
        const loaded = loadState(s.store);
        if (!loaded.state) {
          return {
            ok: false,
            error: 'no-run',
            message: `no run state (${loaded.problems.join('; ')}); start a run with hitld run start, or hitld run rebuild`,
          };
        }
        // The ledger may hold events the state has not absorbed yet; read them, change nothing.
        const events = readLedger(s.store).events;
        const state = absorb(structuredClone(loaded.state), events).state;
        const lease = leaseStatus(state, ctx.now ? ctx.now() : new Date(), s.expirySeconds);
        // A quota pause names when its window resets: the chief of staff schedules a wake for then.
        const pause = activePause(events);
        const paused = pause
          ? {
              limit: pause.limit,
              resets_at: pause.resets_at,
              since: pause.at,
              reason: pause.reason,
            }
          : null;
        const handover = handoverDue(state, events, {
          afterCompletions: s.orchestrator.handover_after_completions,
          contextShare: s.orchestrator.handover_context_share,
          contextUsed: contextShareOf(input),
        });
        const file = latestHandover(s.store, state.run.id);
        const sessions = state.in_flight
          .filter((/** @type {any} */ d) => d.mode === 'interactive')
          .map((/** @type {any} */ d) => d.dispatch);
        const live = sessions.length ? sessions.join(',') : 'none';
        // Free disk, shown only when it nears the floor (machine/disk.mjs).
        const repoRoot = findRepoRoot(s.cwd);
        const disk = diskWarning(
          diskCheck({
            env: ctx.env,
            ...(ctx.machine ? { sources: ctx.machine } : {}),
            repoRoot: repoRoot ?? s.cwd,
            storeRoot: s.store.root,
            policy: s.policy,
          }),
        );
        // A usage figure the owner declared that nears the reserve or has grown old (HITLD-164):
        // the owner is asked for a fresh one. Dispatch waits for it only at the reserve.
        const figures = declaredFigureAsks(s.store, {
          cwd: s.cwd,
          env: ctx.env,
          now: (ctx.now ? ctx.now() : new Date()).getTime(),
        });
        // The merge backlog (HITLD-1046): the branches the ledger has waiting to merge, split by
        // what each waits on, with the oldest of each; the plan reads the same split. Status reads
        // no tracker, so a queued branch that still closes its item after its dispatch was
        // abandoned, which the plan also counts (orchestrator awaitingOf), is not counted here.
        const backlog = backlogJson(
          mergeBacklog(awaitingMerge(events), {
            policy: s.policy,
            pulls: readPullState(s.store),
            ...(repoRoot ? { changed: branchChanges(repoRoot, s.policy) } : {}),
            now: (ctx.now ? ctx.now() : new Date()).getTime(),
          }),
        );
        return {
          ok: true,
          run: state.run,
          lease,
          wake_to: lease.free ? null : (lease.harness_ref ?? lease.session),
          in_flight: state.in_flight.length,
          own_sessions: sessions,
          decisions_open: state.decisions_open.length,
          waiting_to_merge: state.merge_queue.waiting.length,
          merge_backlog: backlog,
          // Merge approvals counted apart (HITLD-1096): the owner's own, and those given under
          // their delegation, with the ones recorded as the owner's and corrected since (HITLD-1113).
          merge_approvals: approvalCounts(readTrustEvents(s.store)),
          paused,
          wake_at: paused?.resets_at ?? null,
          handover,
          handover_file: file ? join(s.store.root, file) : null,
          ...(disk ? { disk } : {}),
          ...(figures.length ? { ask_figure: figures } : {}),
          next: `${
            lease.free
              ? `the lease is free (${lease.released ? `released: ${lease.released.reason}` : 'expired'}): start a successor orchestrator session${file ? ` with the hand-over ${join(s.store.root, file)}` : ''}; it runs hitld run resume --live <of ${live}, the ones still running>`
              : `send wakes for this run to ${lease.harness_ref ?? `session ${lease.session}`}${handover.due ? `; its hand-over is due (${handover.reasons.join('; ')})` : ''}${paused ? `; dispatch is paused at ${paused.limit}${paused.resets_at ? `: schedule one wake for ${paused.resets_at}, the reset` : ', reset time unknown: the check-in looks again'}` : ''}`
          }${disk ? `; tell the owner: ${disk.reason}` : ''}${figures.map((f) => `; ask the owner for a fresh usage figure for ${f.limit}, as their account shows it (${f.why}), and record it with hitld quota declare in their own turn`).join('')}`,
        };
      }),
  },
  {
    name: 'run retire',
    summary:
      "Release the lease of an orchestrator session that ended without a hand-over, so a successor resumes the run at once. The chief of staff's, on the harness's word that the session ended",
    built_by: 'b',
    args: [
      {
        name: 'holder',
        type: 'string',
        required: true,
        description: 'The session that ended: the lease holder, as hitld run status names it',
      },
      {
        name: 'holder-host',
        type: 'string',
        description: "The holder's machine. Default: the lease's",
      },
      SESSION,
      HOST,
      STORE,
    ],
    run: (input, ctx) =>
      guarded(() => {
        const why = executorSignal(ctx.env, ctx.cwd);
        if (why) {
          return {
            ok: false,
            error: 'not-permitted',
            message: `hitld run retire is the chief of staff's, run in the primary checkout (${why}); executors never touch the lease`,
          };
        }
        const s = setup(input, ctx);
        const r = releaseLease(s.store, {
          ...who(input, ctx, s.store),
          kept: s.kept,
          reason: 'ended',
          holder: {
            session: String(input.holder),
            ...(typeof input['holder-host'] === 'string' ? { host: input['holder-host'] } : {}),
          },
          notes: 'the session ended without a hand-over',
        });
        const waiting = reportingHere(r.state, r.state.lease.host).map(
          (/** @type {any} */ d) => d.dispatch,
        );
        return {
          ok: true,
          retired: { session: r.state.lease.session, host: r.state.lease.host },
          released: r.released,
          appended: r.appended,
          // Background work the ended session started reported to it alone: the successor's
          // resume decides what is live, what has commits to continue, and what is abandoned.
          reported_to_it: waiting,
          next: 'start a successor orchestrator session; it runs hitld run resume (no --force needed)',
        };
      }),
  },
  {
    name: 'run context',
    summary:
      "Record the share of its context the orchestrator holding the lease has used, as the chief of staff read it from the harness's record of that session. Past policy orchestrator.handover_context_share its hand-over is due and hitld dispatch start refuses. The chief of staff's, at each wake and check-in",
    built_by: 'h',
    args: [
      {
        name: 'holder',
        type: 'string',
        required: true,
        description:
          'The orchestrator session measured: the lease holder, by its session ID or its harness_ref, as hitld run status names it',
      },
      {
        name: 'percent',
        type: 'integer',
        required: true,
        description:
          "The percentage of its context window that session has used, from the harness's record of it",
      },
      SESSION,
      HOST,
      STORE,
    ],
    run: (input, ctx) =>
      guarded(() => {
        const why = executorSignal(ctx.env, ctx.cwd);
        if (why) {
          return {
            ok: false,
            error: 'not-permitted',
            message: `hitld run context is the chief of staff's, run in the primary checkout (${why}); an executor reports in its final message`,
          };
        }
        const percent = /** @type {number} */ (input.percent);
        if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
          return {
            ok: false,
            error: 'usage',
            message: '--percent must be a whole number from 0 to 100',
          };
        }
        const s = setup(input, ctx);
        const loaded = loadState(s.store);
        if (!loaded.state) {
          return {
            ok: false,
            error: 'no-run',
            message: `no run state (${loaded.problems.join('; ')}); nothing holds the lease to measure`,
          };
        }
        const events = readLedger(s.store).events;
        const state = absorb(structuredClone(loaded.state), events).state;
        const l = state.lease;
        const holder = String(input.holder);
        // A measurement of a session that no longer holds the lease would make its successor's
        // hand-over due: it is refused, and the chief of staff measures the session that holds it.
        if (holder !== l.session && holder !== l.harness_ref) {
          return {
            ok: false,
            error: 'lease-held',
            message: `the lease on run ${state.run.id} is held by session ${l.harness_ref ?? l.session}, not ${holder}: measure the session hitld run status names`,
          };
        }
        if (l.released) {
          return {
            ok: false,
            error: 'lease-released',
            message: `session ${holder} released the lease (${l.released.reason}): nothing to measure; start a successor`,
          };
        }
        const by = who(input, ctx, s.store);
        const { event } = appendEvent(
          s.store,
          {
            event: 'context-measured',
            run: state.run.id,
            session: l.session,
            host: l.host,
            context_share: percent / 100,
            by: by.session,
          },
          ctx.now ? { now: ctx.now } : {},
        );
        const handover = handoverDue(state, [...events, event], {
          afterCompletions: s.orchestrator.handover_after_completions,
          contextShare: s.orchestrator.handover_context_share,
        });
        return {
          ok: true,
          event,
          handover,
          next: handover.due
            ? `its hand-over is due (${handover.reasons.join('; ')}): tell ${l.harness_ref ?? `session ${l.session}`} to hand over now (start nothing new; hitld handover once the work it started has reported); hitld dispatch start refuses with handover-due until it does`
            : `below the hand-over threshold (${Math.round(handover.context_share * 100)}%): nothing to send for it`,
        };
      }),
  },
  ...[
    /** @type {const} */ ({
      what: 'heard',
      flag: 'from',
      summary:
        "Record that a message from the orchestrator reached the chief of staff, for the watchdog's silent-orchestrator check. The chief of staff's, on each message an orchestrator sends it",
      about: 'The orchestrator session the message came from',
    }),
    /** @type {const} */ ({
      what: 'woke',
      flag: 'to',
      summary:
        "Record that the chief of staff sent the orchestrator a wake (a start prompt, an event, an answer, a relay), for the watchdog's silent-orchestrator check. The chief of staff's, after each message it sends to wake_to",
      about: 'The orchestrator session the wake went to',
    }),
  ].map(
    (c) =>
      /** @type {import('../table.mjs').Command} */ ({
        name: `run ${c.what}`,
        summary: c.summary,
        built_by: 'h',
        args: [{ name: c.flag, type: 'string', description: c.about }, STORE],
        run: (input, ctx) =>
          guarded(() => {
            const why = executorSignal(ctx.env, ctx.cwd);
            if (why) {
              return {
                ok: false,
                error: 'not-permitted',
                message: `hitld run ${c.what} is the chief of staff's (${why}); an executor reports in its final message`,
              };
            }
            const s = setup(input, ctx);
            const from = input[c.flag];
            const record = recordMessage(s.store, c.what, {
              ...(typeof from === 'string' && from ? { session: from } : {}),
              now: ctx.now ? ctx.now() : new Date(),
            });
            return { ok: true, recorded: c.what, messages: record };
          }),
      }),
  ),
  {
    name: 'run rebuild',
    summary: 'Rebuild the run-state file from the ledger, claim branches and the tracker',
    built_by: 'b',
    args: [
      {
        name: 'branch-prefix',
        type: 'string',
        description: 'The claim-branch prefix to cross-check (default "hitld")',
      },
      STORE,
    ],
    run: (input, ctx) =>
      guarded(() => {
        const s = setup(input, ctx);
        const r = rebuildRun(s.store, {
          kept: s.kept,
          reality: gitReality({ cwd: s.cwd, mainBranch: s.mainBranch }),
          branchPrefix: /** @type {string | undefined} */ (input['branch-prefix']),
        });
        return {
          ok: true,
          checkpoint: r.state.checkpoint.number,
          ledger_events: r.ledger_events,
          ledger_problems: r.ledger_problems,
          previous: r.previous,
          branches: r.branches,
          handover: handOver(r.state, readLedger(s.store).events),
        };
      }),
  },
];

/** `run checkpoint`, `run retire` and `run context` end by pushing the store (design 0003, section 8). */
export const commands = pushingAfter(table, ['run checkpoint', 'run retire', 'run context']);
