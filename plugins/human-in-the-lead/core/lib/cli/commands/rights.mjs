// Piece (e): decision rights with precedent (design part 4), and owner judgments as priors
// (design part 3.2). The library is in core/lib/rights/, core/lib/precedent/ and
// core/lib/judgment/; these commands are a thin JSON-in, JSON-out wrapper over it.
//
// Questions, answers and the like are passed as JSON text (--question '{...}') or as a path to a
// JSON file (--file), because the command-line parser takes only flat options. An MCP tool takes
// the same text.

import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolveIdentity } from '../../run/identity.mjs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { executorSignal } from '../executor.mjs';
import { canonicalJson, loadPolicy, findRepoRoot } from '../../policy/policy.mjs';
import { renderAllow, settingsText, settingsWith } from '../../rights/preauthorized.mjs';
import { freshness } from '../../settings/store-copy.mjs';
import { loadTrackerConfig, resolveLayout } from '../../tracker/files/config.mjs';
import { loadWorkTree } from '../../tracker/files/tree.mjs';
import { loadEffectivePolicy } from '../../settings/layers.mjs';
import { ownerCheckoutOf } from '../../env/primary.mjs';
import { diskCheck } from '../../machine/disk.mjs';
import { openTracker as openFilesTracker } from '../../tracker/files/tracker.mjs';
import { schemas } from '../../schema/registry.mjs';
import { formatErrors } from '../../schema/validate.mjs';
import { openStore, privateStorePath } from '../../store/store.mjs';
import { matchPrecedents } from '../../precedent/match.mjs';
import { openPrecedentStore } from '../../precedent/store.mjs';
import { applyPriors, conflictQuestion } from '../../judgment/judgment.mjs';
import {
  answerDecision,
  askQuestion,
  logCall,
  overrule,
  rateWorthAsking,
  recordChoice,
  recordReversal,
  showQuestion,
} from '../../rights/flow.mjs';
import {
  factsOf,
  fromLegacyQuestion,
  normalizeQuestion,
  routeQuestion,
} from '../../rights/route.mjs';
import { pendingDecisions, sweepDefaults } from '../../rights/pending.mjs';
import { readTrustEvents, trustSummary } from '../../rights/trust.mjs';
import { TRIGGERS, buildDigest, markDigest } from '../../digest/digest.mjs';
import { buildReport } from '../../quota/report.mjs';
import { readQuotaInputs } from '../../quota/inputs.mjs';
import { CodedError } from '../errors.mjs';
import { realPath } from '../../platform/fs.mjs';

/**
 * @typedef {import('../../tracker/interface.mjs').TrackerAdapter} TrackerAdapter
 * @typedef {(options: { repoRoot: string, policy: Record<string, any>, env: NodeJS.ProcessEnv }) => Promise<TrackerAdapter> | TrackerAdapter} OpenTracker
 */

/**
 * Open the files tracker backend (piece (a)) of the owner's checkout, as `hitld work` and
 * `hitld security accept` do. The library works against any TrackerAdapter.
 * @type {OpenTracker}
 */
const defaultOpenTracker = ({ repoRoot, policy, env }) =>
  openFilesTracker({ repoRoot, policy, env });

/** The largest JSON input read from a file. */
const MAX_FILE_BYTES = 1_000_000;

/**
 * The question or other JSON a command was given: text, or the path of a file. A file must lie
 * inside the repository root (symbolic links resolved), and is refused outright through MCP, where
 * the caller is an agent: it may not make the tool read what it names. Errors say what was wrong
 * with the input, never what a file or a parse failure contained.
 * @param {Record<string, unknown>} input @param {string} name @param {import('../table.mjs').CommandContext} ctx
 */
function jsonInput(input, name, ctx) {
  const file = /** @type {string | undefined} */ (input.file);
  const text = /** @type {string | undefined} */ (input[name]);
  if (file !== undefined && text !== undefined)
    throw new Error(`give --${name} or --file, not both`);
  if (file === undefined && text === undefined) throw new Error(`--${name} or --file is required`);
  let raw = /** @type {string} */ (text);
  if (file !== undefined) {
    // Deny by default: only the human command line sets `interactive`. An MCP tool call, which is an
    // agent naming a path, never does, so it cannot make the tool read a file.
    if (ctx.interactive !== true) {
      throw new Error('--file is only available at the command line; pass the JSON itself');
    }
    const root = findRepoRoot(ctx.cwd);
    if (!root) throw new Error('--file needs a repository: none contains this directory');
    try {
      const path = realPath(resolve(ctx.cwd, file));
      const inside = relative(realPath(root), path);
      if (inside === '' || inside.startsWith('..') || isAbsolute(inside)) {
        throw new Error('outside');
      }
      if (statSync(path).size > MAX_FILE_BYTES) throw new Error('large');
      raw = readFileSync(path, 'utf8');
    } catch {
      throw new Error('--file must name a readable file inside the repository (under 1 MB)');
    }
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`${file !== undefined ? '--file' : `--${name}`} is not valid JSON`);
  }
}

/** @param {string} text @param {string} flag */
function parseJson(text, flag) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${flag} is not valid JSON`);
  }
}

/** @param {unknown} v @param {string} flag @returns {boolean | undefined} */
function yesNo(v, flag) {
  if (v === undefined) return undefined;
  if (v === 'yes' || v === 'y' || v === 'true') return true;
  if (v === 'no' || v === 'n' || v === 'false') return false;
  throw new Error(`--${flag} must be yes or no`);
}

const FILE_ARG = {
  name: 'file',
  type: /** @type {const} */ ('string'),
  description: 'Path to a JSON file holding the input, instead of the option (command line only)',
  mcp: false,
};

/**
 * Commands never run by an executor, and whose they are: those that record or change a decision
 * are the owner's; asking creates a decision item in the primary checkout's tracker, which only
 * the orchestrator does (design part 3.4, ID allocation).
 */
/**
 * Whether the owner's checkout holds an item file named for the ID although the tracker found no
 * item by it: a file it keeps unread (front matter that does not parse, a symbolic link) or whose
 * front matter names no such ID. True also when the work tree cannot be read, so the answer is
 * the cautious one. The tracker's loading rules are not changed; only file names are compared.
 * @param {string} root @param {Record<string, any>} policy @param {string} id
 */
function unreadableFile(root, policy, id) {
  try {
    const loaded = loadTrackerConfig({ repoRoot: root });
    if (!loaded.config) return true;
    const layout = resolveLayout(loaded.config, policy);
    return loadWorkTree(root, layout).some(
      (e) => e.file === `${id}.md` || e.file.startsWith(`${id}-`),
    );
  } catch {
    return true;
  }
}

const EXECUTOR_REFUSED = new Map([
  ['rights ask', "the orchestrator's"],
  ['rights show', "the orchestrator's"],
  ['rights pending', "the orchestrator's"],
  ['rights sweep', "the orchestrator's"],
  ['rights digest', "the orchestrator's"],
  ['rights log', "the orchestrator's"],
  ['rights answer', "the owner's"],
  ['rights record', "the owner's"],
  ['rights overrule', "the owner's"],
  ['rights reverse', "the owner's"],
  ['rights rate', "the owner's"],
  ['rights trust', "the owner's"],
]);

/**
 * Open what the rights commands work on, in the owner's checkout.
 * @param {import('../table.mjs').CommandContext} ctx
 * @param {OpenTracker} openTracker
 * @param {{ tracker?: boolean }} [needs]
 */
async function openRights(ctx, openTracker, needs = {}) {
  // The primary checkout, even from inside a linked worktree: decision rights, the tracker the
  // owner's answers are recorded in, and main are the owner's there, never a branch's copy.
  const repoRoot = ownerCheckoutOf(ctx.cwd);
  const loaded = loadPolicy({ cwd: repoRoot ?? ctx.cwd });
  if (!loaded.policy) {
    return { failure: { ok: false, error: 'policy', path: loaded.path, errors: loaded.errors } };
  }
  const policy = loaded.policy;
  const store = openStore(
    privateStorePath(policy.project.id, { env: ctx.env, repoRoot: repoRoot ?? undefined }),
  );
  const precedents = openPrecedentStore({
    repoRoot,
    store,
    ceiling: policy.project.classification_ceiling,
  });
  const tracker = needs.tracker
    ? await openTracker({ repoRoot: repoRoot ?? ctx.cwd, policy, env: ctx.env })
    : /** @type {TrackerAdapter} */ (/** @type {unknown} */ (null));
  // The session and machine this runs in: written on the ledger events no dispatch writes.
  const { session, host } = resolveIdentity({ env: ctx.env, cwd: ctx.cwd, store });
  const who = { ...(session ? { session } : {}), host };
  return { deps: { policy, policyHash: loaded.hash, tracker, precedents, store, who }, loaded };
}

/**
 * What the rights library works on, with the tracker, in the owner's checkout: for another
 * piece that asks a decision of its own (the store's device decisions, design 0003 section 6).
 * @param {import('../table.mjs').CommandContext} ctx
 */
export const openDecisions = (ctx) => openRights(ctx, defaultOpenTracker, { tracker: true });

/**
 * The person's effective attention budget and the executor cap: the person file under the
 * project's ceilings, or the conservative defaults when no person file exists. `policy` is the
 * project's policy with the person's and machine's settings layered over it.
 * @param {import('../table.mjs').CommandContext} ctx
 * @param {import('../../policy/policy.mjs').PolicyResult} loaded
 */
function settingsOf(ctx, loaded) {
  const eff = loadEffectivePolicy({ env: ctx.env, policyResult: loaded });
  if (!eff.settings) {
    return { failure: { ok: false, error: 'settings', errors: eff.errors } };
  }
  if (eff.errors.length) {
    return {
      failure: {
        ok: false,
        error: 'settings',
        message: 'a settings file does not load; run hitld config explain',
        errors: eff.errors,
      },
    };
  }
  return {
    settings: { attention: eff.settings.attention, cap: eff.settings.cap },
    policy: eff.policy,
  };
}

/**
 * The digest for the owner, built from the records of the owner's checkout (design part 23.5).
 * `hitld rights digest` and `hitld dashboard` both come here, so there is one digest. It reads
 * only; marking is the caller's.
 * @param {import('../table.mjs').CommandContext} ctx
 * @param {{ trigger?: typeof TRIGGERS[number], since?: string, now?: string, full?: boolean, report?: Record<string, any> | null, openTracker?: OpenTracker }} [options]
 */
export async function ownerDigest(ctx, options = {}) {
  const o = await openRights(ctx, options.openTracker ?? defaultOpenTracker, { tracker: true });
  if (o.failure) return o.failure;
  const s = settingsOf(ctx, o.loaded);
  if (s.failure) return s.failure;
  const now = options.now ?? new Date().toISOString();
  let report = options.report ?? null;
  if (!report && s.policy) {
    // The quota and merge lines are best-effort: a project with no usage data has none.
    try {
      const inputs = readQuotaInputs(o.deps.store);
      report = buildReport({
        policy: s.policy,
        snapshots: inputs.snapshots,
        ledger: inputs.ledger,
        now: Date.parse(now),
      });
    } catch {
      report = null;
    }
  }
  // The disk line is best-effort too: a store that cannot be measured has none.
  /** @type {import('../../machine/disk.mjs').DiskState | null} */
  let disk = null;
  if (s.policy) {
    try {
      disk = diskCheck({
        env: ctx.env,
        ...(ctx.machine ? { sources: ctx.machine } : {}),
        repoRoot: ownerCheckoutOf(ctx.cwd) ?? ctx.cwd,
        storeRoot: o.deps.store.root,
        policy: s.policy,
      });
    } catch {
      disk = null;
    }
  }
  const digest = buildDigest(o.deps, {
    settings: s.settings,
    trigger: options.trigger,
    since: options.since,
    now,
    report,
    disk,
    root: ownerCheckoutOf(ctx.cwd),
    full: options.full,
  });
  return { ok: true, deps: o.deps, digest };
}

/**
 * @param {{ openTracker: OpenTracker }} deps
 * @returns {import('../table.mjs').Command[]}
 */
export function makeCommands({ openTracker }) {
  /**
   * @param {import('../table.mjs').CommandContext} ctx
   * @param {{ tracker?: boolean }} [needs]
   */
  const open = (ctx, needs = {}) => openRights(ctx, openTracker, needs);

  /** @param {Record<string, unknown>} input @param {import('../table.mjs').CommandContext} ctx */
  const questionOf = (input, ctx) => {
    const question = fromLegacyQuestion(jsonInput(input, 'question', ctx));
    const errors = schemas().validate('question', question);
    if (errors.length)
      throw new CodedError('invalid-question', `the question is invalid:\n${formatErrors(errors)}`);
    const paths = normalizeQuestion(question);
    if (paths.errors.length)
      throw new CodedError(
        'invalid-question',
        `the question is invalid:\n${paths.errors.join('\n')}`,
      );
    return paths.question;
  };

  const questionArgs = [
    {
      name: 'question',
      type: /** @type {const} */ ('string'),
      description: 'The question as JSON (schemas/question.schema.json)',
    },
    FILE_ARG,
  ];

  /** @type {import('../table.mjs').Command[]} */
  const commands = [
    {
      name: 'rights who',
      summary:
        "Classify a call as the owner's, an area owner's or the system's, with the rule that decided it",
      built_by: 'e',
      args: questionArgs,
      run: async (input, ctx) => {
        const o = await open(ctx);
        if (o.failure) return o.failure;
        const question = questionOf(input, ctx);
        return { ok: true, ...routeQuestion(question, o.deps.policy) };
      },
    },
    {
      name: 'rights ask',
      summary:
        'Route a question; resolve it by precedent if one fits, otherwise create a decision item and print the question to send',
      built_by: 'e',
      args: [
        ...questionArgs,
        {
          name: 'judged',
          type: 'string',
          description:
            'JSON object: per candidate precedent ID, true if its plain-language conditions and exceptions fit this question, false if not',
        },
        {
          name: 'send',
          type: 'boolean',
          description:
            'The question goes to its decider now, so it is recorded as sent; without it, it waits for the next digest and rights show records the sending',
        },
      ],
      run: async (input, ctx) => {
        const o = await open(ctx, { tracker: true });
        if (o.failure) return o.failure;
        const judged =
          input.judged === undefined
            ? undefined
            : parseJson(/** @type {string} */ (input.judged), '--judged');
        return askQuestion(o.deps, questionOf(input, ctx), { judged, send: input.send === true });
      },
    },
    {
      name: 'rights show',
      summary:
        'The text of an open question to send to its decider; the first time, it is recorded as sent, which ends its queue time',
      built_by: 'e',
      args: [
        {
          name: 'decision',
          type: 'string',
          description: 'The decision item ID',
          positional: true,
          required: true,
        },
        {
          name: 'interrupt',
          type: 'boolean',
          description:
            'It is being sent at once, on its own, not in a digest: it uses one of the interrupts the person allows per day',
        },
      ],
      run: async (input, ctx) => {
        const o = await open(ctx, { tracker: true });
        if (o.failure) return o.failure;
        return showQuestion(o.deps, {
          decision: /** @type {string} */ (input.decision),
          interrupt: input.interrupt === true,
        });
      },
    },
    {
      name: 'rights pending',
      summary:
        'The open decisions in the order of what waiting costs, the attention budget left, and for each one where it goes: now, digest, hold or default, with the reason',
      built_by: 'e',
      args: [],
      run: async (_input, ctx) => {
        const o = await open(ctx, { tracker: true });
        if (o.failure) return o.failure;
        const s = settingsOf(ctx, o.loaded);
        if (s.failure) return s.failure;
        return pendingDecisions(o.deps, s.settings);
      },
    },
    {
      name: 'rights sweep',
      summary:
        'Apply the defaults that are due: no answer by the deadline, or a full digest and a question that is easy to undo. Each is recorded as answered by default, listed in the digest, and can be reversed',
      built_by: 'e',
      args: [],
      run: async (_input, ctx) => {
        const o = await open(ctx, { tracker: true });
        if (o.failure) return o.failure;
        const s = settingsOf(ctx, o.loaded);
        if (s.failure) return s.failure;
        return sweepDefaults(o.deps, s.settings);
      },
    },
    {
      name: 'rights log',
      summary:
        'Record a call you made without asking, so the digest lists it and the owner can reverse it',
      built_by: 'e',
      args: [
        {
          name: 'text',
          type: 'string',
          description: 'The call, in a sentence: what you decided',
          required: true,
        },
        { name: 'item', type: 'string', description: 'The work item it was about' },
        { name: 'dispatch', type: 'string', description: 'The dispatch it came up in (its D- ID)' },
        { name: 'area', type: 'string', description: 'The area it belongs to' },
        {
          name: 'session',
          type: 'string',
          description:
            "The session making the call. Default: $HITLD_SESSION, else the harness's session ID, else the one run start recorded for this worktree",
        },
        {
          name: 'host',
          type: 'string',
          description:
            "The machine. Default: the host recorded for this session, else this machine's host name",
        },
      ],
      run: async (input, ctx) => {
        const o = await open(ctx);
        if (o.failure) return o.failure;
        return logCall(o.deps, /** @type {any} */ (input));
      },
    },
    {
      name: 'rights answer',
      summary:
        'Record the answer to a decision item, with what the decider said to the precedent offer; a confirmed generalization becomes a precedent',
      built_by: 'e',
      args: [
        {
          name: 'decision',
          type: 'string',
          description: 'The decision item ID',
          positional: true,
          required: true,
        },
        {
          name: 'answer',
          type: 'string',
          description:
            'The answer as given: "A", "A yes", "B just this one", "A, only for cache keys", or the words of one option\'s label. Words that name no option are refused',
          required: true,
        },
        {
          name: 'code',
          type: 'string',
          description:
            'The check code shown with the question. Without it, the code this session last showed is used. The answer is refused when the question under the ID has another code',
        },
        {
          name: 'via',
          type: 'string',
          description:
            'The channel it came through (default main-session; question-tool when the owner picked an option in the harness question tool)',
        },
        {
          name: 'worth-asking',
          type: 'string',
          description: 'yes or no: was it worth asking? Optional, never required',
        },
        {
          name: 'agrees-with',
          type: 'string',
          description: 'Comma-separated candidate precedent IDs the answer is consistent with',
        },
      ],
      run: async (input, ctx) => {
        const o = await open(ctx, { tracker: true });
        if (o.failure) return o.failure;
        const agrees = /** @type {string | undefined} */ (input['agrees-with']);
        const decision = /** @type {string} */ (input.decision);
        // A store device decision: the owner's answer changes who may read the store, recorded
        // inside the store (design 0003, section 6). What each device action waiting under this ID
        // would do is checked against the question asked before anything is recorded.
        const { applyDeviceAnswer, deviceBinds, fingerprint, openDeviceAsks, readApprovals } =
          await import('../../store/devices.mjs');
        const waiting = openDeviceAsks(readApprovals(o.deps.store)).filter(
          (r) => r.decision === decision,
        );
        const result = answerDecision(o.deps, {
          decision,
          answer: /** @type {string} */ (input.answer),
          via: /** @type {string | undefined} */ (input.via),
          worth_asking: yesNo(input['worth-asking'], 'worth-asking'),
          ...(agrees ? { agrees_with: agrees.split(',').map((s) => s.trim()) } : {}),
          ...(typeof input.code === 'string' ? { code: input.code } : {}),
          applies: waiting.map(deviceBinds),
        });
        if (!result.ok) return result;
        const device = applyDeviceAnswer(o.deps.store, {
          decision,
          option: /** @type {string | null} */ (result.option ?? null),
          at: (ctx.now ?? (() => new Date()))().toISOString(),
          binds: result.binds ?? null,
        });
        if (!device) return result;
        return {
          ...result,
          device: {
            event: device.event,
            action: device.action,
            name: device.name,
            fingerprint: fingerprint(device.recipient),
            next:
              device.event === 'refused'
                ? 'nothing changes in who may read the store'
                : 'the next push from this device is encrypted to the new set of devices (a checkpoint does it, or hitld store push)',
          },
        };
      },
    },
    {
      name: 'rights record',
      summary:
        "File a choice the owner made in conversation, in the question tool or in chat, as a decision and its answer in one step: the tracker item, the ask record, the ledger's asked, sent and answered, and the trust record, as rights ask and rights answer would",
      built_by: 'e',
      args: [
        ...questionArgs,
        {
          name: 'answer',
          type: 'string',
          description:
            "The option the owner picked (a letter or an option's label), or the owner's own words when they picked none",
          required: true,
        },
        {
          name: 'via',
          type: 'string',
          description:
            'How it arrived: question-tool (the harness question tool) or chat (the owner wrote it)',
          required: true,
        },
        {
          name: 'code',
          type: 'string',
          description:
            'The check code shown with the question. When given, it must be the code of the question recorded',
        },
        {
          name: 'shown-at',
          type: 'string',
          description:
            'When the question was put to the owner (a timestamp). Default: now, and no latency is recorded',
        },
        {
          name: 'worth-asking',
          type: 'string',
          description: 'yes or no: was it worth asking? Optional, never required',
        },
      ],
      run: async (input, ctx) => {
        const o = await open(ctx, { tracker: true });
        if (o.failure) return o.failure;
        return recordChoice(o.deps, questionOf(input, ctx), {
          answer: /** @type {string} */ (input.answer),
          via: /** @type {string} */ (input.via),
          ...(typeof input.code === 'string' ? { code: input.code } : {}),
          ...(typeof input['shown-at'] === 'string' ? { shown_at: input['shown-at'] } : {}),
          worth_asking: yesNo(input['worth-asking'], 'worth-asking'),
        });
      },
    },
    {
      name: 'rights overrule',
      summary:
        'Reverse an application of a precedent: it is narrowed to exclude cases like this one, or retired',
      built_by: 'e',
      args: [
        {
          name: 'decision',
          type: 'string',
          description: 'The decision item the precedent resolved',
          positional: true,
          required: true,
        },
        { name: 'why', type: 'string', description: 'Why, in a sentence', required: true },
        {
          name: 'when',
          type: 'string',
          description:
            "JSON: structured conditions for the exception, instead of this case's attributes",
        },
        {
          name: 'retire',
          type: 'boolean',
          description: 'Retire the precedent instead of narrowing it',
        },
      ],
      run: async (input, ctx) => {
        const o = await open(ctx, { tracker: true });
        if (o.failure) return o.failure;
        return overrule(o.deps, {
          decision: /** @type {string} */ (input.decision),
          why: /** @type {string} */ (input.why),
          ...(input.when !== undefined
            ? { when: parseJson(/** @type {string} */ (input.when), '--when') }
            : {}),
          ...(input.retire ? { retire: true } : {}),
        });
      },
    },
    {
      name: 'rights reverse',
      summary:
        'Record that the owner reversed a call the system made without a precedent (trust-calibration data); a logged call, or a decision that took its default, is reversed by its ID from the digest',
      built_by: 'e',
      args: [
        {
          name: 'subject',
          type: 'string',
          description:
            "What was reversed: a logged call's ID (E-<n>) or a decision that took its default (<KEY>-<n>), both from the digest; or a route",
          positional: true,
          required: true,
        },
        {
          name: 'subject-kind',
          type: 'string',
          description:
            'The kind of call: logged-call, triage-route, controller-move, default or other',
        },
        { name: 'area', type: 'string', description: 'The area it belongs to' },
        { name: 'note', type: 'string', description: 'Why' },
      ],
      run: async (input, ctx) => {
        const o = await open(ctx);
        if (o.failure) return o.failure;
        const { 'subject-kind': subjectKind, ...rest } = input;
        return recordReversal(
          o.deps,
          /** @type {any} */ ({ ...rest, ...(subjectKind ? { subject_kind: subjectKind } : {}) }),
        );
      },
    },
    {
      name: 'rights rate',
      summary:
        'Record whether an answered question was worth asking (trust-calibration data); without a decision, the one answered last',
      built_by: 'e',
      args: [
        {
          name: 'decision',
          type: 'string',
          description: 'The decision item ID. Default: the decision answered last',
          positional: true,
        },
        {
          name: 'worth-asking',
          type: 'string',
          description: 'yes or no: was it worth asking',
          required: true,
        },
      ],
      run: async (input, ctx) => {
        const o = await open(ctx, { tracker: true });
        if (o.failure) return o.failure;
        return rateWorthAsking(o.deps, {
          decision: /** @type {string | undefined} */ (input.decision),
          worth: /** @type {boolean} */ (yesNo(input['worth-asking'], 'worth-asking')),
        });
      },
    },
    {
      name: 'rights digest',
      summary:
        'The digest, from the records and one phone screen long: questions first, ranked by cost of delay with the recommendation inline, then calls made, precedent applied and items merged since the last digest marked. Says whether to send it (delivery) and how loudly (urgency); at a merge batch, quiet hours hold it back',
      built_by: 'e',
      args: [
        {
          name: 'trigger',
          type: 'string',
          description:
            'merge-batch (a batch of merges landed; quiet hours hold it back) or owner-writes (the owner just wrote; the default)',
        },
        {
          name: 'since',
          type: 'string',
          description: 'Only what is new after this time. Default: the last digest marked',
        },
        {
          name: 'mark',
          type: 'boolean',
          description:
            'The digest is being sent: record its questions as shown and move the read cursor, so the next one lists only what is newer. Does nothing for a digest that is held or empty',
        },
        {
          name: 'full',
          type: 'boolean',
          description: 'The whole text, without the size budget (for reading at a desk)',
        },
        {
          name: 'now',
          type: 'string',
          description: 'Build it as of this time (a timestamp), for tests',
        },
      ],
      run: async (input, ctx) => {
        const trigger = /** @type {string | undefined} */ (input.trigger) ?? 'owner-writes';
        if (!TRIGGERS.includes(/** @type {any} */ (trigger))) {
          return {
            ok: false,
            error: 'usage',
            message: `--trigger must be ${TRIGGERS.join(' or ')}`,
          };
        }
        const now = /** @type {string | undefined} */ (input.now);
        if (now !== undefined && Number.isNaN(Date.parse(now))) {
          return { ok: false, error: 'usage', message: '--now is not a timestamp' };
        }
        const made = await ownerDigest(ctx, {
          trigger: /** @type {any} */ (trigger),
          since: /** @type {string | undefined} */ (input.since),
          now: now === undefined ? undefined : new Date(now).toISOString(),
          full: input.full === true,
          openTracker,
        });
        if (!made.ok || !('digest' in made)) return made;
        const { deps, digest } = made;
        return { ...digest, ...(input.mark ? { marked: markDigest(deps, digest) } : {}) };
      },
    },
    {
      name: 'rights trust',
      summary:
        'The trust-calibration record per area: escalation worth, precedent-match accuracy, overrules, reversals, the rubber-stamp indicator',
      built_by: 'e',
      args: [],
      run: async (_input, ctx) => {
        const o = await open(ctx);
        if (o.failure) return o.failure;
        return {
          ok: true,
          areas: trustSummary(readTrustEvents(o.deps.store), {
            rubberStampSeconds: o.deps.policy.trust?.rubber_stamp_seconds,
          }),
        };
      },
    },
    {
      name: 'precedent match',
      summary: 'Candidate precedents for a question, and which still need a judgment of fit',
      built_by: 'e',
      args: questionArgs,
      run: async (input, ctx) => {
        const o = await open(ctx);
        if (o.failure) return o.failure;
        const question = questionOf(input, ctx);
        const route = routeQuestion(question, o.deps.policy);
        const match = matchPrecedents(factsOf(question, route), o.deps.precedents.list(), {
          policy: o.deps.policy,
          route,
        });
        return {
          ok: true,
          decider: route.decider,
          basis: route.basis,
          candidates: match.candidates.map((c) => ({
            id: c.id,
            rule: c.precedent.rule,
            needs_judgment: c.needs_judgment,
            judge: c.judge,
          })),
          excluded: match.excluded,
          blocked: match.blocked,
        };
      },
    },
    {
      name: 'judgment weigh',
      summary:
        'Apply judgments as priors to an estimate; a judgment that evidence contradicts is held out and returned as a conflict',
      built_by: 'e',
      args: [
        {
          name: 'subject',
          type: 'string',
          description:
            'JSON: { judgments: [{ what, basis, by, at }], confidence?, value?, evidence?: [{ ref, verdict, summary, judgment? }] }',
        },
        FILE_ARG,
      ],
      run: async (input, ctx) => {
        const o = await open(ctx);
        if (o.failure) return o.failure;
        return { ok: true, ...applyPriors(o.deps.policy, jsonInput(input, 'subject', ctx)) };
      },
    },
    {
      name: 'judgment conflict',
      summary:
        'The question that puts contradicting evidence to the person whose judgment it contradicts',
      built_by: 'e',
      args: [
        {
          name: 'conflict',
          type: 'string',
          description:
            'JSON: { subject, judgment, evidence, recommend: "keep" | "revise", why, area? }; the result goes to hitld rights ask',
        },
        FILE_ARG,
      ],
      run: (input, ctx) => ({
        ok: true,
        question: conflictQuestion(jsonInput(input, 'conflict', ctx)),
      }),
    },
    {
      name: 'rights settings',
      summary:
        'Check the committed .claude/settings.json permissions.allow against policy rights.preauthorized, each command only with its owner decision; --write renders it',
      built_by: 'e',
      args: [
        {
          name: 'write',
          type: 'boolean',
          description:
            "Write the rendered permissions.allow into this checkout's .claude/settings.json, every other key kept",
        },
      ],
      run: async (input, ctx) => {
        // The list is this checkout's policy: a branch that changes it is the policy pull request.
        // The decisions behind it are read from the owner's checkout, with the owner's reversals, so
        // a branch cannot authorize a command with a decision it writes itself.
        const root = findRepoRoot(ctx.cwd) ?? ctx.cwd;
        const here = loadPolicy({ cwd: root });
        if (!here.policy)
          return { ok: false, error: 'policy', path: here.path, errors: here.errors };
        const o = await open(ctx, { tracker: true });
        if (o.failure) return o.failure;
        const trackerRoot = ownerCheckoutOf(ctx.cwd) ?? ctx.cwd;
        // Fail closed: a reversal that cannot be read, or a decision the tracker cannot read for
        // any reason but its absence, refuses the whole command, and nothing is written.
        // With a store address set, the trust record counts only after a pull that reached that
        // address within the settings' window: an absent or stale record is not "no reversals".
        // With no address, the store is this machine's own, and an absent record is no events yet.
        const fresh = freshness(
          o.deps.store.root,
          o.deps.policy.project.id,
          ctx.env,
          ctx.now ?? (() => new Date()),
        );
        if (fresh.problem) {
          return {
            ok: false,
            error: 'settings',
            message: `the owner's trust record is not known to be up to date here (${fresh.problem}), so a reversed decision cannot be ruled out; nothing was rendered or written`,
          };
        }
        /** @type {Set<string>} */
        let reversed;
        try {
          reversed = new Set(
            readTrustEvents(o.deps.store)
              .filter((e) => e.kind === 'reversal' && typeof e.subject === 'string')
              .map((e) => String(e.subject)),
          );
        } catch (e) {
          return {
            ok: false,
            error: 'settings',
            message: `the owner's trust record does not read (${/** @type {Error} */ (e).message}), so a reversed decision cannot be ruled out; nothing was rendered or written`,
          };
        }
        /** @type {unknown} */
        let unread = null;
        const decisionOf = (/** @type {string} */ id) => {
          try {
            return /** @type {Record<string, unknown> | null} */ (o.deps.tracker.get(id) ?? null);
          } catch (e) {
            if (/** @type {{ code?: unknown }} */ (e)?.code !== 'not-found') unread ??= e;
            // Not found is absence only when no item file for the ID is there: one the tracker
            // keeps unread (front matter that does not parse, a symbolic link) is unreadable.
            else if (unreadableFile(trackerRoot, o.deps.policy, id)) {
              unread ??= new Error(`${id} has an item file that is unreadable`);
            }
            return null;
          }
        };
        const { allow, authorized, refused } = renderAllow(here.policy, decisionOf, reversed);
        if (unread) {
          return {
            ok: false,
            error: 'settings',
            message: `the tracker did not read a decision behind the list (${unread instanceof Error ? unread.message : String(unread)}); nothing was rendered or written`,
          };
        }
        const path = resolve(root, '.claude', 'settings.json');
        /** @type {Record<string, any>} */
        let settings = {};
        try {
          settings = JSON.parse(readFileSync(path, 'utf8'));
        } catch (e) {
          if (/** @type {NodeJS.ErrnoException} */ (e).code !== 'ENOENT') {
            return {
              ok: false,
              error: 'settings',
              message: `${path} does not read as JSON: ${/** @type {Error} */ (e).message}`,
            };
          }
        }
        const rendered = settingsWith(settings, allow);
        const current = canonicalJson(rendered) === canonicalJson(settings);
        const found = { path, allow, authorized, refused };
        if (current) return { ok: true, current: true, ...found };
        if (input.write === true) {
          mkdirSync(dirname(path), { recursive: true });
          writeFileSync(path, settingsText(rendered));
          return { ok: true, current: true, written: true, ...found };
        }
        return {
          ok: false,
          error: 'settings',
          message: `${path} permissions.allow is not what policy rights.preauthorized renders (was ${JSON.stringify(settings.permissions?.allow ?? [])}); render it with hitld rights settings --write and commit both in one policy pull request`,
          current: false,
          ...found,
        };
      },
    },
  ];
  // Decisions are the owner's (Q21, owner 2026-11-14: answers come only from the owner's own turns
  // in the main session). An executor never records, overrules, reverses or rates one, and never
  // asks one: the tracker is the primary checkout's, even from a worktree, and only the
  // orchestrator creates items there. The plugin's Bash guard stops this at the harness, where
  // the agent type is attested; this check is the second line, for headless executors and other
  // harnesses.
  for (const c of commands) {
    if (!EXECUTOR_REFUSED.has(c.name) || !c.run) continue;
    const run = c.run;
    c.run = (input, ctx) => {
      const why = executorSignal(ctx.env, ctx.cwd);
      return why
        ? {
            ok: false,
            error: 'not-permitted',
            message: `${c.name} is ${EXECUTOR_REFUSED.get(c.name)}, through the main session in the primary checkout (${why}); an executor sends questions in its report`,
          }
        : run(input, ctx);
    };
  }
  return commands;
}

/** @type {import('../table.mjs').Command[]} */
export const commands = makeCommands({ openTracker: defaultOpenTracker });
