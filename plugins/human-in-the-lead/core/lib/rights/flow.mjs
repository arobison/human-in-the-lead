// The life of a question that is a decider's (design part 4): route it, try precedent, otherwise
// put it to the decider as a decision item; take the answer, with the decider's confirmation of the
// generalization, and make the precedent; list applications for the digest; take overrules.
//
// The tracker is reached only through the TrackerAdapter interface (core/lib/tracker/interface.mjs),
// so this runs against the files backend or a stand-in.
//
// Limitation (for now): the caller is trusted as the local user. `by` on an answer is whatever the
// caller says; no principal is authenticated, so "an area owner answered this" is not verified. What
// is enforced is authority by record: the route, area, basis, classification and offer are recorded
// in the private store when a question is asked, and a precedent takes its authority from that
// record, never from the decision item. Identity is an open decision for the owner (part 22, Q21).
//
// A decision item is created Planned when asked and set Done with its answer. One resolved by a
// precedent is created Planned and set Done at once, with `resolved_by_precedent` set: the
// applications of a precedent are the decisions that cite it (design part 3.2: derived, never
// counted by hand). Creating it Planned first keeps to the lifecycle every backend enforces.
//
// A backend need not hand back every field of a decision. The files backend keeps the question,
// options and offer in the body, as text, and returns only the front-matter keys. So the options
// are also kept in the private store's ask record, and an answer is read against them there when
// the item does not carry them.
//
// An answer is bound to the question as it was shown (design part 4.2, The decision question).
// Each ask record carries a short check code, a hash of the question, its context and options and,
// for a device decision, the action, the device's name and its key's fingerprint. Every place a
// question is shown shows the code, and the session records which code it showed. An answer is
// refused (`answer-question-changed`) and nothing is recorded when the code given with it, or the
// one this session last showed, is not the record's; when the tracker item and the record are not
// the same question; or when the device action it would apply is not the one asked. Two sessions
// that filed under one ID therefore never have one answer applied to the other's question.

import { createHash } from 'node:crypto';
import { canonicalJson } from '../policy/policy.mjs';
import { schemas } from '../schema/registry.mjs';
import { formatErrors } from '../schema/validate.mjs';
import { mayAppearIn, moreRestrictedThan } from '../precedent/classification.mjs';
import { safePaths } from '../precedent/glob.mjs';
import { matchPrecedents, resolveByPrecedent } from '../precedent/match.mjs';
import {
  draftPrecedent,
  exceptionFromFacts,
  narrowPrecedent,
  retirePrecedent,
} from '../precedent/create.mjs';
import {
  describeOption,
  formatQuestion,
  optionIndex,
  optionLetter,
  parseAnswer,
} from './format.mjs';
import { enforceOffer, ownerOnly } from './offer.mjs';
import { factsOf, fromLegacyQuestion, normalizeQuestion, routeQuestion } from './route.mjs';
import { UNASSIGNED, invalidTrustEvent, readTrustEvents, recordTrustEvent } from './trust.mjs';
import {
  LOGGED_TEXT_MAX,
  decisionTimes,
  latestAnswered,
  loggedCalls,
  recordDecisionEvent,
  recordLoggedCall,
} from './attention.mjs';

/**
 * @typedef {import('../policy/policy.mjs').Policy} Policy
 * @typedef {import('../tracker/interface.mjs').TrackerAdapter} TrackerAdapter
 * @typedef {import('../precedent/store.mjs').PrecedentStore} PrecedentStore
 * @typedef {import('../store/store.mjs').PrivateStore} PrivateStore
 * @typedef {import('../precedent/create.mjs').Narrowing} Narrowing
 *
 * @typedef {object} Deps
 * @property {Policy} policy
 * @property {string | null} [policyHash]
 * @property {TrackerAdapter} tracker
 * @property {PrecedentStore} precedents
 * @property {PrivateStore} store
 * @property {() => string} [now] ISO 8601, for tests
 * @property {{ session?: string, host?: string }} [who] the session and machine this runs in,
 *   written on the ledger events it appends
 *
 * @typedef {{ ok: false, error: string, message: string, [key: string]: unknown }} Failure
 * @typedef {{ ok: boolean } & Record<string, any>} Result
 */

/** The state of a decision that has been asked and not answered. */
export const OPEN_STATES = ['proposed', 'planned'];

/**
 * The authority a question was asked under, recorded in the private store when it was asked. A
 * precedent made from its answer takes its authority from this record and from nothing on the
 * decision item, whose fields anyone with tracker access can edit: who may decide, the area, the
 * rule basis, the classification, and the offer the decider was shown. The record also keeps the
 * options and the recommendation, which an answer such as "A" is read against.
 * @typedef {{ deciders: string[], area: string | null, basis: string | null, classification: string, offer: Record<string, any> | null }} Authority
 * Also kept: whether the question is a two-way door and the default it carries. A default is
 * applied only from this record, never from the decision item, so editing the item cannot make
 * one apply (design part 4.2).
 * never_default: the owner's own answer is the only way it closes; no default, and no
 * recommendation taken for one, is ever applied.
 * The question as asked is kept too (title, question, context) with its check code, and, for a
 * question that applies an action when answered (a device decision), what that action is (binds).
 * @typedef {Authority & { options?: Record<string, any>[], recommendation?: Record<string, any>, text?: string, reversibility?: 'two-way' | 'one-way', default_if_unanswered?: { option: string, deadline: string }, never_default?: boolean, title?: string, question?: string, context?: string, binds?: Record<string, string>, check?: string, parent?: string, opened_from?: string[] }} AskedRecord
 */

/** @param {string} id */
export const askedKey = (id) => `rights/asked/${id}.json`;

/** Where each showing of a question is recorded: the decision, its check code, who showed it. */
export const SHOWN_KEY = 'rights/shown.jsonl';

/**
 * A question's check code: eight hex digits of a SHA-256 over its question, context and options
 * and, for a question that applies an action, that action (binds). It is short enough to show
 * beside the question and to type, and any change to what the decider reads changes it.
 * @param {{ question?: unknown, context?: unknown, options?: unknown, binds?: Record<string, string> | null }} q
 */
export function checkCode(q) {
  const basis = {
    question: q.question ?? null,
    context: q.context ?? null,
    options: q.options ?? [],
    ...(q.binds ? { binds: q.binds } : {}),
  };
  return createHash('sha256').update(canonicalJson(basis)).digest('hex').slice(0, 8);
}

/** A check code as typed: case, spaces and dashes set aside. @param {unknown} code */
export const normalizeCode = (code) =>
  String(code ?? '')
    .toLowerCase()
    .replace(/[\s-]+/g, '');

/**
 * The ask record of a decision, or null when there is none or it cannot be read.
 * @param {PrivateStore} store @param {string} id @returns {AskedRecord | null}
 */
export function readAsked(store, id) {
  const text = store.read(askedKey(id));
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** @param {Deps} deps */
const showerOf = (deps) =>
  deps.who?.session ? { session: deps.who.session } : { host: deps.who?.host ?? null };

/**
 * Record that this session showed a question, with its check code.
 * @param {Deps} deps @param {string} decision @param {string | undefined} check @param {string} at
 */
function recordShown(deps, decision, check, at) {
  if (!check) return;
  deps.store.append(SHOWN_KEY, `${JSON.stringify({ decision, check, ...showerOf(deps), at })}\n`);
}

/**
 * The check code this session last showed for a decision, or null when it showed none.
 * @param {Deps} deps @param {string} decision @returns {string | null}
 */
export function lastShown(deps, decision) {
  const me = showerOf(deps);
  /** @type {string | null} */
  let last = null;
  for (const line of (deps.store.read(SHOWN_KEY) ?? '').split('\n')) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line);
      if (r.decision !== decision || typeof r.check !== 'string') continue;
      const mine = 'session' in me ? r.session === me.session : !r.session && r.host === me.host;
      if (mine) last = r.check;
    } catch {
      // skipped
    }
  }
  return last;
}

/** Whitespace collapsed, for finding the question in a body that may be wrapped. @param {string} t */
const squash = (t) => t.replace(/\s+/g, ' ').trim();

/**
 * Why the tracker item is not the question the ask record holds, or null when they agree. Only
 * what the item carries is compared: the files backend keeps the question in the body as text.
 * @param {Record<string, any>} entity @param {AskedRecord} asked @returns {string | null}
 */
function trackerDisagrees(entity, asked) {
  if (
    typeof asked.title === 'string' &&
    entity.title !== undefined &&
    String(entity.title) !== asked.title
  ) {
    return `the tracker item's title is "${entity.title}", and the question asked under this ID was "${asked.title}"`;
  }
  if (typeof asked.question === 'string') {
    const same =
      typeof entity.question === 'string'
        ? entity.question === asked.question
        : typeof entity.body === 'string'
          ? squash(entity.body).includes(squash(asked.question))
          : true;
    if (!same) return 'the tracker item holds another question than the one asked under this ID';
  }
  if (
    Array.isArray(asked.options) &&
    Array.isArray(entity.options) &&
    canonicalJson(entity.options) !== canonicalJson(asked.options)
  ) {
    return "the tracker item's options are not the ones asked under this ID";
  }
  return null;
}

/**
 * Binds with an action in its current spelling: a question asked before HITLD-121 binds the old
 * spelling of enroll.
 * @param {Record<string, string>} b
 */
const currentBinds = (b) => (b.action === 'enrol' ? { ...b, action: 'enroll' } : b); // spelling-ok

/** @param {Record<string, string>} a @param {Record<string, string>} b */
const sameBinds = (a, b) => canonicalJson(currentBinds(a)) === canonicalJson(currentBinds(b));

/**
 * Why an answer would not apply to the question as shown, or null when it would.
 * @param {Record<string, any>} entity the tracker item
 * @param {AskedRecord | null} asked the ask record
 * @param {{ given: string | null, shown: string | null, applies?: Record<string, string>[] }} o
 *   given: the code given with the answer; shown: the one this session last showed; applies: what
 *   each action waiting under this ID would do (for a device decision: action, name, fingerprint)
 * @returns {string | null}
 */
function questionChanged(entity, asked, o) {
  const check = asked?.check ?? null;
  if (asked && check && checkCode(asked) !== check) {
    return 'the ask record does not match its own check code';
  }
  if (o.given !== null && o.given !== check) {
    return `the answer was given for check code ${o.given}, and the question under this ID has ${check ? `check code ${check}` : 'none'}`;
  }
  if (o.given === null && o.shown !== null && o.shown !== check) {
    return `this session showed the question with check code ${o.shown}, and the question under this ID now has ${check ? `check code ${check}` : 'none'}`;
  }
  if (asked) {
    const why = trackerDisagrees(entity, asked);
    if (why) return why;
  }
  const applies = o.applies ?? [];
  if (asked?.binds) {
    if (!applies.some((b) => sameBinds(b, /** @type {Record<string, string>} */ (asked.binds)))) {
      return `the action waiting under this ID is not the one asked (${Object.values(asked.binds).join(', ')})`;
    }
  } else if (applies.length && (check || applies.length > 1)) {
    return 'an action is waiting under this ID that the question asked does not name';
  }
  return null;
}

/** @param {string} text @returns {string[]} */
const splitDeciders = (text) =>
  text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .sort();

/** What the decision item says now, in the shape of the record. @param {Record<string, any>} e @returns {Authority} */
const currentAuthority = (e) => ({
  deciders: splitDeciders(String(e.decider ?? '')),
  area: e.area ?? null,
  basis: e.rights_basis ?? null,
  classification: e.classification,
  offer: e.precedent_offer ?? null,
});

/** Each part of the authority, and the decision item's field that shows it. */
const AUTHORITY_FIELDS = /** @type {const} */ ([
  ['deciders', 'decider'],
  ['area', 'area'],
  ['basis', 'rights_basis'],
  ['classification', 'classification'],
  ['offer', 'precedent_offer'],
]);

/**
 * Whether the decision item shows an authority other than the one recorded at ask time. Only the
 * fields the item carries are compared: a backend that keeps no rule basis or offer on the item
 * (the files backend keeps them in the body) has nothing there to change, and the precedent takes
 * them from the record either way.
 * @param {Record<string, any>} entity @param {AskedRecord} asked
 */
function authorityChanged(entity, asked) {
  const now = currentAuthority(entity);
  return AUTHORITY_FIELDS.some(
    ([part, field]) =>
      entity[field] !== undefined &&
      canonicalJson(now[part]) !== canonicalJson(asked[part] ?? null),
  );
}

/** @param {Deps} deps */
const nowOf = (deps) => (deps.now ?? (() => new Date().toISOString()))();

/** @param {string} error @param {string} message @param {Record<string, unknown>} [more] @returns {Failure} */
const fail = (error, message, more = {}) => ({ ok: false, error, message, ...more });

/**
 * The tracker's version of an entity, for optimistic concurrency. The interface returns a version
 * from writes but offers no read of it; a backend that carries one on the entity as `_version` or
 * `version` (the files backend's blob hash; not data: never validated or written) lets callers use
 * it. Without one, no expectation is set.
 * @param {Record<string, any>} entity
 * @returns {string}
 */
const versionOf = (entity) => /** @type {string} */ (entity._version ?? entity.version);

/** @param {string[]} areas */
const areaLabel = (areas) =>
  areas.length === 0 ? null : areas.length === 1 ? areas[0] : 'cross-area';

/**
 * Check a decision draft against the decision schema, as the tracker will.
 * @param {Deps} deps @param {Record<string, any>} draft @returns {string | null} the problem
 */
function invalidDraft(deps, draft) {
  const errors = schemas().validateEntity('decision', {
    ...draft,
    id: `${deps.policy.project.key}-1`,
  });
  return errors.length ? formatErrors(errors) : null;
}

/**
 * Create the decision item. A refusal by the tracker (no project to file it under, a
 * classification its files cannot hold) is returned as a failure that says what to change.
 * @param {Deps} deps @param {Record<string, any>} draft @returns {string | Failure} the ID
 */
function create(deps, draft) {
  try {
    return deps.tracker.create(draft);
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    return fail(
      'not-created',
      `the tracker refused the decision item: ${why}${draft.parent ? '' : "; the question's parent names the project to file it under"}`,
    );
  }
}

/**
 * The decision item a question is filed as, before the tracker writes it: the rights flow's one
 * writer of an asked decision (askQuestion), and of the same item again from its ask record alone,
 * whose fields carry these names (a merge checks a decision a branch adds against it, HITLD-871).
 * @param {{ title: string, classification: string, area?: string | null, question: string,
 *   context: string, options: Record<string, any>[], recommendation: Record<string, any>,
 *   offer?: Record<string, any> | null, deciders: string[], basis?: string | null,
 *   reversibility?: string, default_if_unanswered?: { option: string, deadline: string },
 *   opened_from?: string[], parent?: string }} q
 * @returns {Record<string, any>}
 */
export function askedDraft(q) {
  return {
    schema_version: 1,
    kind: 'decision',
    title: q.title,
    state: 'planned',
    classification: q.classification,
    ...(q.area ? { area: q.area } : {}),
    question: q.question,
    context: q.context,
    options: q.options,
    recommendation: q.recommendation,
    ...(q.offer ? { precedent_offer: q.offer } : {}),
    decider: q.deciders.join(', '),
    ...(q.basis ? { rights_basis: q.basis } : {}),
    ...(q.reversibility ? { reversibility: q.reversibility } : {}),
    ...(q.default_if_unanswered ? { default_if_unanswered: q.default_if_unanswered } : {}),
    ...(q.opened_from ? { opened_from: q.opened_from } : {}),
    ...(q.parent ? { parent: q.parent } : {}),
  };
}

/**
 * The fields an answer writes on its decision (answerDecision), before the decision is set done.
 * @param {{ answer: string, at: string, via?: string | null, by?: string | null,
 *   rationale?: string | null, precedent?: string | null }} a precedent: the one the answer made
 * @returns {Record<string, string>}
 */
export function answeredFields(a) {
  return {
    answer: a.answer,
    answered_at: a.at,
    answered_via: a.via ?? 'main-session',
    answered_by: a.by ?? 'owner',
    ...(a.rationale ? { rationale: a.rationale } : {}),
    ...(a.precedent ? { precedent: a.precedent } : {}),
  };
}

/**
 * Whether the question has what a decider needs to answer from a phone.
 * @param {Record<string, any>} q @returns {string[]} what is missing
 */
export function missingFromQuestion(q) {
  /** @type {string[]} */
  const missing = [];
  if (!q.question) missing.push('question');
  if (!q.context) missing.push('context');
  if ((q.options ?? []).length < 2) missing.push('options (at least two)');
  if (!q.recommendation) missing.push('recommendation');
  else if (optionIndex({ options: q.options ?? [] }, q.recommendation.option) === null) {
    missing.push('recommendation.option (must name one of the options)');
  }
  return missing;
}

/**
 * Sentences citing candidate precedents, added to the context so the question stands alone. A
 * precedent more confidential than the decision is cited by ID only (design part 4.3).
 * @param {import('../precedent/match.mjs').Candidate[]} candidates @param {string} classification
 */
function citeCandidates(candidates, classification) {
  if (candidates.length === 0) return '';
  const parts = candidates.map((c) =>
    mayAppearIn(c.precedent.classification, classification)
      ? `${c.id} ("${c.precedent.rule}")`
      : c.id,
  );
  return ` Precedents that may apply, and did not settle it: ${parts.join('; ')}. Answering it narrows or reconciles them.`;
}

/**
 * Put a call through the rights rules and, if it is a decider's, through precedent, then to the
 * decider. Returns what became of it:
 * - system: no rule holds; the holder decides, logs it and moves on. Nothing is created.
 * - precedent: one precedent resolves it. A decision item is created Done, citing it.
 * - asked: a decision item is created Planned, and its text is the question to send. It is
 *   written to the ledger as `asked`. With `send`, the question is going to its decider now, and
 *   `sent` is written too, as an interrupt (it uses one of the person's interrupts_per_day);
 *   otherwise it waits for the next digest and `showQuestion` writes `sent` when it is shown.
 * @param {Deps} deps
 * @param {Record<string, any>} given as in schemas/question.schema.json (direction, its name before HITLD-82, is read as touches_direction)
 * @param {{ judged?: Record<string, boolean>, send?: boolean, ownerOnly?: boolean, binds?: Record<string, string>, recorded?: boolean, at?: string }} [options]
 *   judged: the holder's judgment, per candidate precedent ID, of whether its plain-language
 *   conditions and exceptions fit (design part 4.3, step 2). ownerOnly: a question only the
 *   owner's own answer settles (a store device's enrollment or removal, design 0003 section 6):
 *   it goes to the owner whatever the rules say about areas, no precedent resolves it, it carries
 *   no default, and the record says so, so `rights sweep` never applies one. recorded: the owner
 *   already chose, in the harness's question tool or in chat (`recordChoice`): it is the owner's
 *   whatever the rules say, no precedent resolves it, it carries no default, and it is sent at
 *   once. at: when it was asked and sent, instead of now.
 * @returns {Result}
 */
export function askQuestion(deps, given, options = {}) {
  const raw = fromLegacyQuestion(given);
  const invalid = schemas().validate('question', raw);
  if (invalid.length) {
    return fail('invalid-question', formatErrors(invalid), { errors: invalid });
  }
  // Paths are normalized before routing and matching; one that leaves the repository is refused.
  const normalized = normalizeQuestion(raw);
  if (normalized.errors.length) {
    return fail('invalid-question', normalized.errors.join('; '), { errors: normalized.errors });
  }
  const question = normalized.question;
  const routed = routeQuestion(question, deps.policy);
  // A choice the owner made is the owner's, whichever decider the rules name: the owner outranks
  // an area owner, and a call the system could have made was still the owner's once they made it.
  const route = options.recorded
    ? { ...routed, decider: /** @type {const} */ ('owner'), deciders: ['owner'] }
    : routed;
  if (options.recorded && question.default_if_unanswered) {
    return fail('invalid-default', 'a choice recorded with its answer carries no default');
  }
  if (options.ownerOnly) {
    if (route.deciders.length !== 1 || route.deciders[0] !== 'owner') {
      return fail(
        'invalid-question',
        `this question is the owner's alone, and the rules route it to ${route.deciders.join(', ') || 'the system'}`,
        { route },
      );
    }
    if (question.default_if_unanswered) {
      return fail('invalid-default', 'a question only the owner settles carries no default');
    }
  }
  if (route.decider === 'system') return { ok: true, outcome: 'system', route };

  const match =
    options.ownerOnly || options.recorded
      ? { candidates: [] }
      : matchPrecedents(factsOf(question, route), deps.precedents.list(), {
          policy: deps.policy,
          route,
        });
  const { resolved, remaining } = resolveByPrecedent(match.candidates, options.judged);
  const at = options.at ?? nowOf(deps);
  const classification = question.classification ?? 'internal';
  const area = areaLabel(route.areas);
  // A question with no structured attributes (no areas, paths, tags, item kind or rule that
  // fired) has no facts, and its trust event carries none: the schema takes no empty facts.
  const structured = factsOf(question, route);
  const facts = Object.keys(structured).length ? { facts: structured } : {};
  // The trust event is checked with the rest, before the decision item is created, so a refusal
  // leaves no trace (HITLD-160). Its subject is the ID the item will get.
  const placeholder = `${deps.policy.project.key}-1`;

  if (resolved) {
    const p = resolved.precedent;
    const cites = mayAppearIn(p.classification, classification);
    /** @type {Record<string, any>} */
    const draft = {
      schema_version: 1,
      kind: 'decision',
      title: question.title ?? question.question ?? `Resolved by ${p.id}`,
      state: 'done',
      classification,
      ...(area ? { area } : {}),
      ...(question.question ? { question: question.question } : {}),
      ...(question.context ? { context: question.context } : {}),
      ...(question.options ? { options: question.options } : {}),
      ...(question.recommendation ? { recommendation: question.recommendation } : {}),
      decider: route.deciders.join(', '),
      ...(route.basis ? { rights_basis: route.basis } : {}),
      ...(question.reversibility ? { reversibility: question.reversibility } : {}),
      ...(question.opened_from ? { opened_from: question.opened_from } : {}),
      ...(question.parent ? { parent: question.parent } : {}),
    };
    /** @type {Record<string, any>} */
    const answered = {
      answer: cites ? `Resolved by precedent ${p.id}: ${p.rule}` : `Resolved by precedent ${p.id}`,
      answered_at: at,
      answered_via: 'precedent',
      resolved_by_precedent: p.id,
    };
    const problem = invalidDraft(deps, { ...draft, ...answered });
    if (problem) return fail('invalid-decision', problem);
    /** @param {string} subject */
    const application = (subject) => ({
      kind: 'application',
      area: area ?? UNASSIGNED,
      subject,
      decider: route.deciders.join(', '),
      ...(route.basis ? { basis: route.basis } : {}),
      precedent: p.id,
      ...facts,
    });
    const invalidEvent = invalidTrustEvent(application(placeholder), at);
    if (invalidEvent) return fail('invalid-trust-event', invalidEvent);
    const made = create(deps, { ...draft, state: 'planned' });
    if (typeof made !== 'string') return made;
    const id = made;
    deps.tracker.update(id, answered, versionOf(deps.tracker.get(id)));
    deps.tracker.transition(id, 'done', `resolved by precedent ${p.id}`, {});
    recordTrustEvent(deps.store, application(id), at);
    return {
      ok: true,
      outcome: 'precedent',
      decision: id,
      precedent: p.id,
      answer: answered.answer,
      route,
    };
  }

  const missing = missingFromQuestion(question);
  if (missing.length) {
    return fail(
      'incomplete-question',
      `a question for ${route.deciders.join(', ')} must stand alone; it lacks: ${missing.join(', ')}`,
      { missing, route },
    );
  }
  if (question.default_if_unanswered) {
    if (question.reversibility !== 'two-way') {
      return fail(
        'invalid-default',
        'default_if_unanswered is for a two-way door only: set reversibility to two-way, or leave the default out. A call that is hard to undo always waits for the owner',
      );
    }
    if (
      optionIndex({ options: question.options ?? [] }, question.default_if_unanswered.option) ===
      null
    ) {
      return fail(
        'invalid-default',
        `default_if_unanswered.option "${question.default_if_unanswered.option}" must name one of the options, by letter or label`,
      );
    }
  }
  const cite = citeCandidates(remaining, classification);
  /** @type {string[]} */
  const warnings = question.precedent_offer ? [] : ['no_precedent_offer'];
  // The offer shown and stored is the offer as it will be enforced: clamped to what the deciders
  // may make, so the decider approves exactly that.
  let offer = null;
  if (question.precedent_offer) {
    const enforced = enforceOffer(question.precedent_offer, {
      deciders: route.deciders,
      area,
      basis: route.basis,
      policy: deps.policy,
    });
    if ('error' in enforced) warnings.push(`offer-not-permitted: ${enforced.error}`);
    else offer = enforced.offer;
  }
  const draft = askedDraft({
    title: question.title ?? question.question,
    classification,
    area: area ?? null,
    question: question.question,
    context: question.context + cite,
    options: question.options,
    recommendation: question.recommendation,
    offer,
    deciders: route.deciders,
    basis: route.basis ?? null,
    ...(question.reversibility ? { reversibility: question.reversibility } : {}),
    ...(question.default_if_unanswered
      ? { default_if_unanswered: question.default_if_unanswered }
      : {}),
    ...(question.opened_from ? { opened_from: question.opened_from } : {}),
    ...(question.parent ? { parent: question.parent } : {}),
  });
  const problem = invalidDraft(deps, draft);
  if (problem) return fail('invalid-decision', problem);
  /** @param {string} subject */
  const askedEvent = (subject) => ({
    kind: 'asked',
    area: area ?? UNASSIGNED,
    subject,
    decider: route.deciders.join(', '),
    ...(route.basis ? { basis: route.basis } : {}),
    ...(remaining.length ? { candidates: remaining.map((c) => c.id) } : {}),
    ...facts,
  });
  const invalidEvent = invalidTrustEvent(askedEvent(placeholder), at);
  if (invalidEvent) return fail('invalid-trust-event', invalidEvent);
  const made = create(deps, draft);
  if (typeof made !== 'string') return made;
  const id = made;
  const binds = options.binds ?? null;
  const check = checkCode({
    question: draft.question,
    context: draft.context,
    options: draft.options,
    binds,
  });
  const text = formatQuestion({ ...draft, id }, { blocks: (question.blocks ?? []).length, check });
  /** @type {AskedRecord} */
  const record = {
    ...currentAuthority(draft),
    title: draft.title,
    question: draft.question,
    context: draft.context,
    options: draft.options,
    recommendation: draft.recommendation,
    ...(draft.reversibility ? { reversibility: draft.reversibility } : {}),
    ...(draft.default_if_unanswered ? { default_if_unanswered: draft.default_if_unanswered } : {}),
    ...(options.ownerOnly ? { never_default: true } : {}),
    ...(binds ? { binds } : {}),
    // Where it was filed, so the decision item can be written again from this record alone
    // (askedDraft): a merge checks a decision a branch adds against it (HITLD-871).
    ...(draft.parent ? { parent: draft.parent } : {}),
    ...(draft.opened_from ? { opened_from: draft.opened_from } : {}),
    check,
    text,
  };
  deps.store.write(askedKey(id), canonicalJson(record) + '\n');
  for (const blocked of question.blocks ?? []) deps.tracker.link(blocked, 'needs', id);
  recordTrustEvent(deps.store, askedEvent(id), at);
  recordDecisionEvent(deps.store, 'asked', id, at, { who: deps.who });
  if (options.send || options.recorded) {
    recordDecisionEvent(deps.store, 'sent', id, at, { delivery: 'interrupt', who: deps.who });
    recordShown(deps, id, check, at);
  }
  return {
    ok: true,
    outcome: 'asked',
    decision: id,
    check,
    route,
    candidates: remaining.map((c) => ({
      id: c.id,
      needs_judgment: c.needs_judgment,
      judge: c.judge,
    })),
    text,
    warnings,
  };
}

/**
 * Show a question to its decider: the text to send, and `sent` in the ledger the first time, so
 * the time it waited for a digest (asked to sent) is told apart from the time the decider took
 * (sent to answered). Showing it again returns the same text and changes nothing. A question shown
 * on its own, at once, is an interrupt and uses one of the person's interrupts_per_day; one shown
 * as part of a digest is not.
 * @param {Deps} deps @param {{ decision: string, interrupt?: boolean }} input
 * @returns {Result}
 */
export function showQuestion(deps, input) {
  /** @type {Record<string, any>} */
  let entity;
  try {
    entity = deps.tracker.get(input.decision);
  } catch (e) {
    return fail('not-found', e instanceof Error ? e.message : String(e));
  }
  if (entity.kind !== 'decision')
    return fail('not-a-decision', `${input.decision} is a ${entity.kind}`);
  if (!OPEN_STATES.includes(entity.state)) {
    return fail(
      'not-open',
      `${input.decision} is ${entity.state}; only an open decision is shown to a decider`,
    );
  }
  const asked = readAsked(deps.store, input.decision);
  /** @type {Record<string, any>} */
  const question = {
    ...entity,
    id: input.decision,
    options: entity.options ?? asked?.options,
    recommendation: entity.recommendation ?? asked?.recommendation,
  };
  if (!asked?.text && !(question.question && question.options)) {
    return fail(
      'no-question-record',
      `${input.decision} was not asked through hitld rights ask, and the tracker does not hold its question, so there is no text to show`,
    );
  }
  const at = nowOf(deps);
  // A decision asked before the ledger recorded questions still gets its `asked`, at this time.
  recordDecisionEvent(deps.store, 'asked', input.decision, at, { who: deps.who });
  const { event, appended } = recordDecisionEvent(deps.store, 'sent', input.decision, at, {
    delivery: input.interrupt ? 'interrupt' : 'digest',
    who: deps.who,
  });
  recordShown(deps, input.decision, asked?.check, at);
  return {
    ok: true,
    decision: input.decision,
    text: asked?.text ?? formatQuestion(question),
    ...(asked?.check ? { check: asked.check } : {}),
    sent_at: event.at,
    first_showing: appended,
  };
}

/**
 * Take the answer to a decision item. The answer covers the case; the generalization is a
 * separate thing the decider confirms ("yes"), narrows ("only for cache keys") or declines ("just
 * this one"). Only a confirmed or narrowed generalization makes a precedent; saying nothing makes
 * none (design part 4.3 and the answer to Q3).
 * @param {Deps} deps
 * @param {{
 *   decision: string,
 *   answer: string,
 *   via?: string,
 *   by?: string,
 *   worth_asking?: boolean,
 *   agrees_with?: string[],
 *   narrow?: Narrowing,
 *   code?: string,
 *   applies?: Record<string, string>[],
 *   words?: boolean,
 *   latency_unknown?: boolean,
 * }} input
 *   code: the check code of the question as shown; without it, the code this session last showed.
 *   applies: what each action waiting under this ID would do when answered (for a device
 *   decision: its action, the device's name and the key's fingerprint), from the caller that
 *   applies it. The answer is refused (`answer-question-changed`) and nothing recorded when any of
 *   these, or the tracker item, is not the question asked.
 *   answer: as the decider gave it ("A", "A yes", "B just this one", or the words of one option's label).
 *   An answer that names no option is refused (`answer-matches-no-option`) and nothing is recorded.
 *   narrow: structured narrowing, when the decider's words are not enough.
 *   by: who answered, "owner" or a contributor ID; it must be one of the decision's deciders, or the owner.
 *   words: the owner's own words stand as the answer when they name no option (a choice the owner
 *   made in conversation: "Other" in the question tool, or an answer in chat); words that fit
 *   more than one option are still refused.
 *   latency_unknown: when the question was shown is not known, so no latency is recorded and the
 *   answer is left out of the rubber-stamp share.
 * @returns {Result}
 */
export function answerDecision(deps, input) {
  /** @type {Record<string, any>} */
  let entity;
  try {
    entity = deps.tracker.get(input.decision);
  } catch (e) {
    return fail('not-found', e instanceof Error ? e.message : String(e));
  }
  if (entity.kind !== 'decision')
    return fail('not-a-decision', `${input.decision} is a ${entity.kind}`);
  if (!OPEN_STATES.includes(entity.state)) {
    return fail(
      'not-open',
      `${input.decision} is ${entity.state}; only an open decision takes an answer`,
    );
  }

  // The authority comes from what was recorded at ask time. The item's own fields are checked
  // against it, and a precedent is refused if they differ.
  const asked = readAsked(deps.store, input.decision);
  const deciders = asked ? asked.deciders : splitDeciders(String(entity.decider ?? ''));
  const changed = asked !== null && authorityChanged(entity, asked);
  // The options an answer such as "A" names: the item's own, or, where the backend keeps them as
  // text (the files backend), the ones recorded at ask time.
  const question = {
    ...entity,
    options: entity.options ?? asked?.options,
    recommendation: entity.recommendation ?? asked?.recommendation,
  };
  if (input.by && input.by !== 'owner' && !deciders.includes(input.by)) {
    return fail(
      'not-a-decider',
      `${input.by} is not among the deciders of ${input.decision} (${deciders.join(', ')})`,
    );
  }
  const given = input.code === undefined ? null : normalizeCode(input.code);
  const shown = given === null ? lastShown(deps, input.decision) : null;
  const moved = questionChanged(entity, asked, { given, shown, applies: input.applies });
  if (moved) {
    return fail(
      'answer-question-changed',
      `${moved}, so this answer may be for another question and nothing was recorded. Show the question again (hitld rights show ${input.decision}) and ask the decider; if two questions were filed under ${input.decision}, ask the other one again`,
      {
        decision: input.decision,
        check: asked?.check ?? null,
        ...(given !== null ? { given } : {}),
        ...(shown !== null ? { shown } : {}),
      },
    );
  }
  const parsed = parseAnswer(input.answer, question);
  // An answer that names no option is not an answer: nothing is recorded, here or anywhere else
  // (a device decision would otherwise be applied as a refusal). A decision with no options at all
  // takes its answer as words.
  const offered = /** @type {Record<string, any>[]} */ (question.options ?? []);
  if (parsed.option === null && offered.length > 0 && (parsed.ambiguous || !input.words)) {
    const listed = offered.map((o, i) => describeOption(o, i)).join(' | ');
    return fail(
      'answer-matches-no-option',
      `${parsed.ambiguous ? 'the words fit more than one option' : 'the answer names none of the options'} of ${input.decision}, so nothing was recorded. Answer with a letter or an option's label: ${listed}`,
      {
        decision: input.decision,
        options: offered.map((o, i) => ({
          letter: optionLetter(i),
          label: o.label,
          what_happens: o.what_happens,
        })),
      },
    );
  }
  const at = nowOf(deps);
  const answerText =
    parsed.option === null
      ? parsed.text
      : describeOption(question.options[parsed.option], parsed.option);
  /** @type {'yes' | 'narrowed' | 'just-this-one' | 'none-given'} */
  let generalization = parsed.generalization ?? 'none-given';
  const narrow =
    generalization === 'narrowed' || input.narrow
      ? { ...input.narrow, ...(parsed.narrowing ? { text: parsed.narrowing } : {}) }
      : null;
  if (input.narrow && generalization !== 'just-this-one') generalization = 'narrowed';

  /** @type {string[]} */
  const warnings = [];
  const others = (input.applies ?? []).filter((b) => !asked?.binds || !sameBinds(b, asked.binds));
  if (asked?.binds && others.length) {
    warnings.push(
      `another_question_under_this_id: ${others.length} more action(s) wait under ${input.decision} that this answer does not settle; ask them again`,
    );
  }
  /** @type {Record<string, any> | null} */
  let precedent = null;
  /** @type {import('./offer.mjs').Enforced} */
  let enforced;
  if (generalization === 'yes' || generalization === 'narrowed') {
    const offer = asked?.offer;
    if (!asked) {
      warnings.push(
        'no_route_record: this decision was not asked through hitld rights ask, so nothing was generalized',
      );
    } else if (changed) {
      warnings.push(
        'decision_changed: its decider, area, rule basis, classification or offer differ from what was asked, so nothing was generalized',
      );
    } else if (!offer) {
      warnings.push('no_precedent_offer: the question made none, so nothing was generalized');
    } else if ((deps.policy.precedent?.not_for_bases ?? []).includes(asked.basis ?? '')) {
      warnings.push(
        `a precedent never resolves ${asked.basis}: the answer stands for this case only`,
      );
    } else if (
      'error' in
      (enforced = enforceOffer(offer, {
        deciders,
        area: asked.area,
        basis: asked.basis,
        policy: deps.policy,
      }))
    ) {
      warnings.push(`offer-not-permitted: ${enforced.error}`);
    } else {
      // Re-clamped here from the recorded authority as well as at ask time.
      try {
        precedent = draftPrecedent({
          id: deps.precedents.nextId(),
          offer: enforced.offer,
          decider: ownerOnly(deciders) ? 'owner' : (input.by ?? enforced.decider),
          decisionId: input.decision,
          classification: asked.classification,
          narrow,
          policyHash: deps.policyHash ?? null,
          at,
        });
      } catch (e) {
        return fail('bad-narrowing', e instanceof Error ? e.message : String(e));
      }
      const errors = schemas().validateEntity('precedent', precedent);
      if (errors.length) return fail('invalid-precedent', formatErrors(errors));
    }
  }

  // Answers come only from the owner's own turns (Q21); an area owner's ID, once signed answers
  // exist, is checked against the deciders above.
  const patch = answeredFields({
    answer: answerText,
    at,
    via: input.via,
    by: input.by,
    rationale: parsed.rationale && parsed.option !== null ? parsed.rationale : null,
    precedent: precedent ? precedent.id : null,
  });
  const area = entity.area ?? asked?.area ?? UNASSIGNED;
  // How long the decider took: from the question being shown, else from its being asked (the
  // ledger first, then the trust record, which an earlier version wrote alone).
  const times = decisionTimes(deps.store, input.decision);
  const startedAt =
    times.sent ??
    times.asked ??
    readTrustEvents(deps.store).find((e) => e.kind === 'asked' && e.subject === input.decision)
      ?.at ??
    null;
  const waited = startedAt === null ? NaN : Date.parse(at) - Date.parse(startedAt);
  const latency = Number.isFinite(waited) && !input.latency_unknown ? Math.max(0, waited) : null;
  const recommended = question.recommendation
    ? optionIndex({ options: question.options ?? [] }, question.recommendation.option)
    : null;
  /** @type {boolean | null} */
  const tookRecommendation =
    recommended === null || parsed.option === null ? null : parsed.option === recommended;
  deps.tracker.update(input.decision, patch, versionOf(entity));
  deps.tracker.transition(
    input.decision,
    'done',
    `answered by ${entity.decider ?? 'the decider'}`,
    {},
  );
  /** @type {string | null} */
  let place = null;
  if (precedent) place = deps.precedents.put(precedent);

  recordTrustEvent(
    deps.store,
    {
      kind: 'answered',
      area,
      subject: input.decision,
      ...(entity.decider ? { decider: entity.decider } : {}),
      ...((entity.rights_basis ?? asked?.basis)
        ? { basis: entity.rights_basis ?? asked?.basis }
        : {}),
      generalization,
      ...(input.agrees_with?.length ? { agrees_with: input.agrees_with } : {}),
      ...(tookRecommendation === null ? {} : { took_recommendation: tookRecommendation }),
      ...(latency === null ? {} : { latency_ms: latency }),
    },
    at,
  );
  recordDecisionEvent(deps.store, 'answered', input.decision, at, {
    who: deps.who,
    text: answerText,
  });
  if (typeof input.worth_asking === 'boolean') {
    recordTrustEvent(
      deps.store,
      { kind: 'worth-asking', area, subject: input.decision, worth_asking: input.worth_asking },
      at,
    );
  }
  if (precedent) {
    recordTrustEvent(
      deps.store,
      { kind: 'precedent-created', area, subject: precedent.id, precedent: precedent.id },
      at,
    );
  }
  return {
    ok: true,
    decision: input.decision,
    answer: answerText,
    option: parsed.letter,
    check: asked?.check ?? null,
    binds: asked?.binds ?? null,
    took_recommendation: tookRecommendation,
    latency_ms: latency,
    generalization,
    precedent: precedent ? { id: precedent.id, rule: precedent.rule, stored_in: place } : null,
    warnings,
  };
}

/** How a choice the owner made in conversation reached the session. */
export const RECORD_CHANNELS = /** @type {const} */ (['question-tool', 'chat']);

/**
 * File a choice the owner made in conversation, in the harness's question tool or in chat, as a
 * decision and its answer in one step. It writes what `askQuestion` and then `answerDecision`
 * write: the decision item, the ask record with its check code, the ledger's asked, sent and
 * answered, and the trust record's asked and answered. So the choice counts in the attention
 * budget (sent as an interrupt), in decision latency and in the trust record like any other.
 *
 * Everything that can be refused is checked before anything is written: the channel, the time it
 * was shown, the question, the answer against its options, and the check code. A refusal leaves
 * no trace.
 * @param {Deps} deps
 * @param {Record<string, any>} given the question, as in schemas/question.schema.json
 * @param {{ answer: string, via: string, code?: string, shown_at?: string, worth_asking?: boolean }} input
 *   answer: the option picked (a letter or a label) or the owner's own words. via: question-tool
 *   or chat. code: the check code of the question as it was shown; when given, it must be the
 *   code of the question recorded. shown_at: when the question was put to the owner; without it,
 *   now, and no latency goes in the trust record.
 * @returns {Result}
 */
export function recordChoice(deps, given, input) {
  if (!RECORD_CHANNELS.includes(/** @type {any} */ (input.via))) {
    return fail('usage', `via must be ${RECORD_CHANNELS.join(' or ')}`);
  }
  const now = nowOf(deps);
  /** @type {string | undefined} */
  let shownAt;
  if (input.shown_at !== undefined) {
    const ms = Date.parse(input.shown_at);
    if (Number.isNaN(ms)) return fail('usage', 'shown_at is not a timestamp');
    if (ms > Date.parse(now)) return fail('usage', 'shown_at is later than now');
    shownAt = new Date(ms).toISOString();
  }
  const raw = fromLegacyQuestion(given);
  const invalid = schemas().validate('question', raw);
  if (invalid.length) {
    return fail('invalid-question', formatErrors(invalid), { errors: invalid });
  }
  const normalized = normalizeQuestion(raw);
  if (normalized.errors.length) {
    return fail('invalid-question', normalized.errors.join('; '), { errors: normalized.errors });
  }
  const question = normalized.question;
  const missing = missingFromQuestion(question);
  if (missing.length) {
    return fail(
      'incomplete-question',
      `a recorded choice keeps what the owner was shown; it lacks: ${missing.join(', ')}`,
      { missing },
    );
  }
  const parsed = parseAnswer(input.answer, question);
  if (parsed.option === null && (parsed.ambiguous || !parsed.text)) {
    return fail(
      'answer-matches-no-option',
      parsed.ambiguous
        ? "the words fit more than one option, so nothing was recorded. Give the option's letter or label"
        : 'the answer is empty, so nothing was recorded',
    );
  }
  // No precedent is matched for a recorded choice, so the context is not extended and the code is
  // the code of the question as given.
  const check = checkCode({
    question: question.question,
    context: question.context,
    options: question.options,
  });
  if (input.code !== undefined && normalizeCode(input.code) !== check) {
    return fail(
      'answer-question-changed',
      `the choice was shown with check code ${normalizeCode(input.code)}, and the question given has check code ${check}, so nothing was recorded. Record the question as it was shown`,
      { check, given: normalizeCode(input.code) },
    );
  }
  const asked = askQuestion(deps, question, { recorded: true, at: shownAt ?? now });
  if (!asked.ok) return asked;
  const answered = answerDecision(deps, {
    decision: asked.decision,
    answer: input.answer,
    via: input.via,
    code: check,
    words: true,
    latency_unknown: shownAt === undefined,
    ...(typeof input.worth_asking === 'boolean' ? { worth_asking: input.worth_asking } : {}),
  });
  // Answering an item just asked fails only on a broken precedent offer; the decision then stays
  // open, and `rights answer` takes it.
  if (!answered.ok) return { ...answered, decision: asked.decision, check };
  return { ...answered, recorded: input.via, asked_at: shownAt ?? now, route: asked.route };
}

/**
 * The owner reverses an application of a precedent (design part 4.3, Overrules). The precedent is
 * narrowed by an exception, by default to cases like the one reversed, or retired when nothing
 * tells those cases apart or the owner says so. The reversal is recorded.
 * @param {Deps} deps
 * @param {{
 *   decision: string,
 *   why: string,
 *   when?: Record<string, any>,
 *   retire?: boolean,
 * }} input
 *   decision: the decision item the precedent resolved.
 *   when: structured conditions for the exception, instead of the reversed case's attributes.
 * @returns {Result}
 */
export function overrule(deps, input) {
  const events = readTrustEvents(deps.store);
  const application = events.find((e) => e.kind === 'application' && e.subject === input.decision);
  if (!application) {
    return fail(
      'not-an-application',
      `${input.decision} was not resolved by a precedent, so there is nothing to overrule`,
    );
  }
  if (events.some((e) => e.kind === 'overrule' && e.subject === input.decision)) {
    return fail('already-overruled', `${input.decision} was already overruled`);
  }
  const p = deps.precedents.get(application.precedent);
  if (!p) return fail('no-precedent', `precedent ${application.precedent} is not in the store`);
  const at = nowOf(deps);
  const policyHash = deps.policyHash ?? null;
  // A decision more confidential than the precedent must not leak into it: neither its attributes
  // (the exception derived from its facts) nor the owner's reason. The precedent is public to
  // whoever may read it; the reversal and its reason are kept in the private trust record.
  /** @type {Record<string, any>} */
  let reversed;
  try {
    reversed = deps.tracker.get(input.decision);
  } catch (e) {
    return fail('not-found', e instanceof Error ? e.message : String(e));
  }
  const unsafe = safePaths(input.when?.paths ?? []).errors[0];
  if (unsafe) return fail('invalid-exception', `when.paths: ${unsafe}`);
  const sensitive = moreRestrictedThan(reversed.classification, p.classification);
  if (sensitive && input.when === undefined && input.retire !== true) {
    return fail(
      'sensitive-exception',
      `${input.decision} is ${reversed.classification} and ${p.id} is ${p.classification}, so the exception is not derived from the reversed case. Give --when with attributes fit for ${p.id}, or --retire`,
    );
  }
  const when = input.when ?? (sensitive ? null : exceptionFromFacts(application.facts ?? {}));
  const retire = input.retire === true || when === null;
  const publicWhy = sensitive ? undefined : input.why;
  const changed = retire
    ? retirePrecedent(p, { why: publicWhy, policyHash, at })
    : narrowPrecedent(p, {
        when: /** @type {Record<string, any>} */ (when),
        why: publicWhy,
        policyHash,
        at,
      });
  const errors = schemas().validateEntity('precedent', changed);
  if (errors.length) return fail('invalid-precedent', formatErrors(errors));
  deps.precedents.put(changed);
  recordTrustEvent(
    deps.store,
    {
      kind: 'overrule',
      area: application.area,
      subject: input.decision,
      precedent: p.id,
      note: input.why,
    },
    at,
  );
  recordTrustEvent(
    deps.store,
    {
      kind: retire ? 'precedent-retired' : 'precedent-narrowed',
      area: application.area,
      subject: p.id,
      precedent: p.id,
      note: input.why,
    },
    at,
  );
  return {
    ok: true,
    precedent: p.id,
    action: retire ? 'retired' : 'narrowed',
    ...(retire ? {} : { exception: { when, why: input.why } }),
    state: changed.state,
  };
}

/**
 * Record that the owner reversed a call the system made without a precedent: a logged call, a
 * triage route, a controller move. A reversal can become precedent like any other answer; that is
 * a question to ask, not something recorded here.
 *
 * A subject that is the ID of a logged call in the ledger (the one the digest lists) is a reversal
 * of that call: its kind and area are the call's, and it can be reversed once. A subject that is a
 * decision that took its default is a reversal of that default, on the same terms: the owner's
 * note says what they want instead, and the orchestrator undoes what the default started and
 * applies it.
 * @param {Deps} deps
 * @param {{ subject: string, subject_kind?: 'logged-call' | 'triage-route' | 'controller-move' | 'default' | 'other', area?: string, note?: string }} input
 * @returns {Result}
 */
export function recordReversal(deps, input) {
  const call = loggedCalls(deps.store).find((e) => e.id === input.subject);
  const trust = readTrustEvents(deps.store);
  const defaulted = trust.find((e) => e.kind === 'default' && e.subject === input.subject);
  const target = call?.id ?? (defaulted ? input.subject : null);
  if (target && trust.some((e) => e.kind === 'reversal' && e.subject === target)) {
    return fail('already-reversed', `${target} was already reversed`);
  }
  const line = recordTrustEvent(
    deps.store,
    {
      kind: 'reversal',
      area: input.area ?? call?.area ?? defaulted?.area ?? UNASSIGNED,
      subject: input.subject,
      subject_kind: input.subject_kind ?? (call ? 'logged-call' : defaulted ? 'default' : 'other'),
      ...(input.note ? { note: input.note } : {}),
    },
    nowOf(deps),
  );
  return {
    ok: true,
    recorded: line,
    ...(call ? { logged_call: call.text } : {}),
    ...(defaulted
      ? {
          default_reversed: input.subject,
          next: `${input.subject} took its default with no one answering. Undo what that default started and apply the owner's choice${input.note ? ` (their note: ${input.note})` : ''}`,
        }
      : {}),
  };
}

/**
 * Record a call made without asking (design part 4.2): a ledger event the digest lists with the
 * way to reverse it. The holder decides a two-way door that is in no way the owner's, logs it and
 * moves on; this is the log.
 * @param {Deps} deps @param {{ text: string, item?: string, dispatch?: string, area?: string, session?: string, host?: string }} input
 *   session, host: who made the call; by default the session and machine this runs in
 * @returns {Result}
 */
export function logCall(deps, input) {
  const text = String(input.text ?? '').trim();
  if (text === '') return fail('invalid-call', 'a logged call needs its text: what was decided');
  if (text.length > LOGGED_TEXT_MAX) {
    return fail(
      'invalid-call',
      `a logged call is a sentence, at most ${LOGGED_TEXT_MAX} characters; this one is ${text.length}`,
    );
  }
  try {
    const event = recordLoggedCall(
      deps.store,
      {
        ...input,
        text,
        ...((input.session ?? deps.who?.session)
          ? { session: input.session ?? deps.who?.session }
          : {}),
        ...((input.host ?? deps.who?.host) ? { host: input.host ?? deps.who?.host } : {}),
      },
      nowOf(deps),
    );
    return { ok: true, id: event.id, event, reverse_with: reverseCommand(event.id) };
  } catch (e) {
    return fail('invalid-call', e instanceof Error ? e.message : String(e));
  }
}

/** @param {string} id */
const reverseCommand = (id) => `hitld rights reverse ${id}`;

/**
 * The logged calls for the digest, each with whether the owner has reversed it and the command
 * that reverses it.
 * @param {Deps} deps @param {{ since?: string | null }} [filter] since: only those logged after it
 */
export function listLoggedCalls(deps, filter = {}) {
  const reversed = new Set(
    readTrustEvents(deps.store)
      .filter((e) => e.kind === 'reversal')
      .map((e) => e.subject),
  );
  return loggedCalls(deps.store, filter).map((e) => ({
    id: e.id,
    text: e.text,
    ...(e.item ? { item: e.item } : {}),
    ...(e.dispatch ? { dispatch: e.dispatch } : {}),
    ...(e.session ? { session: e.session } : {}),
    ...(e.host ? { host: e.host } : {}),
    area: e.area ?? UNASSIGNED,
    at: e.at,
    reversed: reversed.has(e.id),
    ...(reversed.has(e.id) ? {} : { reverse_with: reverseCommand(e.id) }),
  }));
}

/**
 * Record the one-tap "worth asking?" rating of an answered question, offered with each question
 * and never required. Without a decision it rates the one answered last, so "that was not worth
 * asking" right after an answer is a rating of that answer. A later rating of the same decision
 * replaces the earlier one in the counts.
 * @param {Deps} deps @param {{ decision?: string, worth: boolean }} input
 */
export function rateWorthAsking(deps, input) {
  const decision = input.decision ?? latestAnswered(deps.store);
  if (!decision) {
    return fail(
      'nothing-to-rate',
      'no decision has been answered yet, so there is nothing to rate',
    );
  }
  /** @type {Record<string, any>} */
  let entity;
  try {
    entity = deps.tracker.get(decision);
  } catch (e) {
    return fail('not-found', e instanceof Error ? e.message : String(e));
  }
  const line = recordTrustEvent(
    deps.store,
    {
      kind: 'worth-asking',
      area: entity.area ?? UNASSIGNED,
      subject: decision,
      worth_asking: input.worth,
    },
    nowOf(deps),
  );
  return { ok: true, decision, recorded: line };
}

/**
 * The applications of precedent: the decisions that cite one (derived, design part 3.2), with
 * whether the owner has since overruled each.
 * @param {Deps} deps
 * @param {{ since?: string | null, precedent?: string }} [filter] since: only those answered after it
 */
export function listApplications(deps, filter = {}) {
  const overruled = new Set(
    readTrustEvents(deps.store)
      .filter((e) => e.kind === 'overrule')
      .map((e) => e.subject),
  );
  const rules = new Map(deps.precedents.list().map((p) => [p.id, p]));
  return deps.tracker
    .query({ kind: 'decision', state: 'done' })
    .filter((d) => typeof d.resolved_by_precedent === 'string')
    .filter((d) => !filter.precedent || d.resolved_by_precedent === filter.precedent)
    .filter((d) => !filter.since || String(d.answered_at) > filter.since)
    .map((d) => {
      const p = rules.get(/** @type {string} */ (d.resolved_by_precedent));
      const cites = p && mayAppearIn(p.classification, d.classification);
      return {
        decision: d.id,
        title: d.title,
        precedent: d.resolved_by_precedent,
        ...(cites && p ? { rule: p.rule } : {}),
        answer: d.answer,
        at: d.answered_at,
        area: d.area ?? UNASSIGNED,
        overruled: overruled.has(d.id),
      };
    });
}

/**
 * Per precedent: applications, overrules, and the share overruled; flagged for the owner's review
 * when the share is above precedent.overrule_max with enough applications to mean something
 * (design part 4.3, Strength).
 * @param {Deps} deps
 */
export function precedentHealth(deps) {
  const { overrule_max: max = 0.2, review_min_applications: min = 3 } = deps.policy.precedent ?? {};
  const events = readTrustEvents(deps.store);
  const apps = listApplications(deps);
  return deps.precedents.list().map((p) => {
    const applications = apps.filter((a) => a.precedent === p.id).length;
    const overrules = new Set(
      events.filter((e) => e.kind === 'overrule' && e.precedent === p.id).map((e) => e.subject),
    ).size;
    const share = applications === 0 ? null : Math.round((overrules / applications) * 1000) / 1000;
    return {
      precedent: p.id,
      state: p.state,
      applications,
      overrules,
      overrule_share: share,
      needs_review: p.state !== 'retired' && applications >= min && share !== null && share > max,
    };
  });
}
