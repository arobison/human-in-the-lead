// Decision answers a pull request changes, checked against what `hitld rights answer` recorded
// (HITLD-150, decision HITLD-310). A decision's answer lives in its tracker item, so a pull request
// that changes only work/ could write one, and under the owner's delegation it would merge without
// asking. Before such a merge, each decision whose answer fields the diff changes is checked: the
// answer must be one the rights flow recorded, at the same time: an `answered` ledger event
// (`rights answer`, `rights record`, or a default applied), with the same text where the event
// holds it, or a precedent's application (`rights ask`), with the same precedent. One that is not
// waits for the owner.
// The changes are read from the diff alone: the item at the merge base and at the head.

import { spawnSync } from 'node:child_process';
import { canonicalJson } from '../policy/policy.mjs';
import { RECORD_CHANNELS, answeredFields, askedDraft, checkCode } from '../rights/flow.mjs';
import { applyPatch, toStored } from '../tracker/files/format.mjs';
import { parseItem, slugify } from '../tracker/files/frontmatter.mjs';
import { draftStored, transitionChanges } from '../tracker/files/tracker.mjs';

/** The front matter fields that make up a decision's answer. */
export const ANSWER_FIELDS = ['answer', 'answered_at', 'answered_via', 'answered_by'];

/**
 * A file at a commit, read as an item: its front matter (null when it has none) and its body; null
 * when the file is not there.
 * @param {string} dir @param {string} commit @param {string} path
 * @returns {{ data: Record<string, string | string[]> | null, body: string } | null}
 */
function itemAt(dir, commit, path) {
  const r = spawnSync('git', ['show', `${commit}:${path}`], { cwd: dir, encoding: 'utf8' });
  if (r.status !== 0) return null;
  const { data, body } = parseItem(r.stdout);
  return { data, body };
}

/**
 * A file's front matter at a commit; null when the file is not there or has none.
 * @param {string} dir @param {string} commit @param {string} path
 * @returns {Record<string, string | string[]> | null}
 */
function dataAt(dir, commit, path) {
  return itemAt(dir, commit, path)?.data ?? null;
}

/**
 * The answered events that still stand: each one no later event corrects (HITLD-1128). The
 * ledger's effective events keep an answered event a correction names, since a correction counts
 * there only when it names the same item or dispatch, and an answered event carries neither; an
 * answer a correction superseded is not the record, so a file naming it waits. Any later event
 * naming it counts. A stray correction can only make a merge wait for the owner: no check falls
 * back to an earlier answer in place of the one it supersedes.
 * @param {Record<string, any>[]} events
 * @returns {Record<string, any>[]}
 */
export function standingAnswers(events) {
  const corrected = new Set();
  /** @type {Record<string, any>[]} */
  const out = [];
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.event === 'answered' && !(e.id !== undefined && corrected.has(e.id))) out.push(e);
    if (e.corrects !== undefined) corrected.add(e.corrects);
  }
  return out.reverse();
}

/**
 * A decision's answer fields, or null when the data is not a decision item.
 * @param {Record<string, string | string[]> | null} data
 */
function answerOf(data) {
  if (!data || data.kind !== 'decision') return null;
  return Object.fromEntries(ANSWER_FIELDS.map((k) => [k, data[k] ?? null]));
}

/**
 * The decisions whose answer the diff from base to head changes and that no recorded answer
 * matches, each with why. A change counts when a file is a decision item on either side and its
 * answer fields differ: an answer added, rewritten or removed, or a decision turned into another
 * kind. It is verified only when the head holds an answer, the ledger holds an `answered` event for
 * that decision at its `answered_at` (a default for a default), with the same text when the event
 * records one, and the base did not already hold an answer from that same time (rights answer
 * never answers a decision twice).
 * @param {{ dir: string, base: string, head: string, paths: string[], events: Record<string, any>[] }} o
 *   events: the ledger's effective events (corrections applied), and each precedent application as
 *   an answered event with via "precedent" (recordedAnswers)
 * @returns {{ decision: string, path: string, why: string }[]}
 */
export function unverifiedAnswers(o) {
  /** @type {{ decision: string, path: string, why: string }[]} */
  const out = [];
  const answered = standingAnswers(o.events).filter(
    (e) => typeof e.decision === 'string' && e.corrects === undefined,
  );
  for (const path of o.paths) {
    if (!path.endsWith('.md')) continue;
    const before = dataAt(o.dir, o.base, path);
    const after = dataAt(o.dir, o.head, path);
    const was = answerOf(before);
    const now = answerOf(after);
    if (!was && !now) continue;
    if (JSON.stringify(was) === JSON.stringify(now)) continue;
    const id = String((after ?? before)?.id ?? path);
    /** @param {string} why */
    const refuse = (why) => out.push({ decision: id, path, why });
    if (!now || now.answer === null) {
      refuse(was?.answer ? 'its answer is removed' : 'its answer fields change with no answer');
      continue;
    }
    if (typeof now.answer !== 'string' || typeof now.answered_at !== 'string') {
      refuse('its answer has no answered_at');
      continue;
    }
    if (was && was.answer !== null && was.answered_at === now.answered_at) {
      refuse('an answer already given is rewritten');
      continue;
    }
    const hit = answered.find((e) => e.decision === id && e.at === now.answered_at);
    if (!hit) {
      refuse(`no answer to ${id} at ${now.answered_at} is recorded`);
      continue;
    }
    const via = ['default', 'precedent'].includes(String(now.answered_via))
      ? now.answered_via
      : undefined;
    if (hit.via !== via) {
      refuse('how it was answered differs from the record');
      continue;
    }
    if (typeof hit.text === 'string' && hit.text !== now.answer) {
      refuse('its answer differs from the one recorded');
      continue;
    }
    if (hit.via === 'precedent' && after?.resolved_by_precedent !== hit.precedent) {
      refuse('the precedent it cites is not the one applied');
    }
  }
  return out;
}

/**
 * What the rights flow recorded of answers, for unverifiedAnswers: the ledger's effective events,
 * and each precedent's application from the trust record as an answered event.
 * @param {Record<string, any>[]} ledger effective ledger events @param {Record<string, any>[]} trust
 * @returns {Record<string, any>[]}
 */
export function recordedAnswers(ledger, trust) {
  // A precedent an answer made: the trust record writes its precedent-created event at the time
  // of the answered one (answerDecision), so an answered decision's precedent can be checked.
  const answeredAt = new Set(
    trust.filter((e) => e.kind === 'answered').map((e) => `${e.subject}@${e.at}`),
  );
  /** @type {Map<string, string>} */
  const madeAt = new Map(
    trust
      .filter((e) => e.kind === 'precedent-created' && typeof e.subject === 'string')
      .map((e) => [String(e.at), String(e.subject)]),
  );
  return [
    ...ledger
      .filter((e) => e.event === 'answered')
      .map((e) =>
        answeredAt.has(`${e.decision}@${e.at}`) && madeAt.has(String(e.at))
          ? { ...e, made_precedent: madeAt.get(String(e.at)) }
          : e,
      ),
    ...trust
      .filter((e) => e.kind === 'application' && typeof e.subject === 'string')
      .map((e) => ({
        event: 'answered',
        decision: e.subject,
        at: e.at,
        via: 'precedent',
        precedent: e.precedent,
      })),
  ];
}

// What a merge the owner did not approve may change in the tracker (HITLD-871). The answer check
// above reads four fields of a decision, so on its own it let a branch whose files are all under
// the tracker's folder rewrite a decision's question or options, another item's Done-when, or add
// items whose bodies become later executors' briefs, and merge under the owner's delegation. Such a
// merge may change three things in the tracker, each held to an allow-list or to the file the
// system's own writer makes, never to a list of fields it may not touch:
//   - the file of the item the queue's branch claimed: only the keys the claim and close flow
//     writes (CLAIM_KEYS), in the states that flow sets, and every other key and the body as they
//     were. Only the queue serves a claimed item: `hitld merge --tracker-only` refuses a branch
//     with a live dispatch;
//   - a decision already on main, only by being answered: the file is the one the rights flow's
//     answer writer (answeredFields, then the tracker's change to done) makes from the file on main
//     and the answer the ledger recorded, and nothing else;
//   - a decision it adds, when the whole file is the one the rights flow and the tracker write
//     (askedDraft, draftStored, answeredFields) from the question the private store recorded
//     asking (the ask record, true to its own check code) and the answer the ledger recorded: a
//     choice the chief of staff recorded and published. Any field of any kind beyond that file
//     makes it wait.
// Anything else in the tracker waits for the owner: a decision changed any other way or added
// otherwise, another item, a milestone, a project, a view, any other tracker file. A change no
// merge without the owner may carry, whichever file holds it, is refused: an item promoted out of
// `proposed`, which only the owner's decision does.

/** The states an item reaches from `proposed` only by the owner's decision. */
const PROMOTED = ['planned', 'in-progress', 'done'];

/**
 * The keys of the claimed item the claim and close flow writes (claimItem, closeItem, and the
 * release note the executor contract asks for in the same change). Every other key, an unknown one
 * included, and the body stay as main has them.
 */
export const CLAIM_KEYS = ['state', 'claimed_by', 'release_note'];

/** The state changes the claim and close flow makes to the claimed item, from main's state. */
const CLAIM_FLOW = /** @type {Record<string, string[]>} */ ({
  planned: ['in-progress', 'done'],
  'in-progress': ['done'],
});

/** The channels an answer the rights flow writes comes through, for one a branch adds. */
const ANSWER_CHANNELS = ['main-session', ...RECORD_CHANNELS];

/** Whitespace collapsed: a body Prettier wrapped reads the same. @param {string} t */
const squash = (t) => t.replace(/\s+/g, ' ').trim();

/**
 * The keys whose values differ between two front matters, in order.
 * @param {Record<string, unknown>} x @param {Record<string, unknown>} y @returns {string[]}
 */
function differing(x, y) {
  const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].sort();
  return keys.filter((k) => canonicalJson(x[k] ?? null) !== canonicalJson(y[k] ?? null));
}

/**
 * Why the claimed item's file changes beyond its claim and close: a key outside CLAIM_KEYS, a
 * state the flow does not set, a claimant other than the dispatch, or its body.
 * @param {{ data: Record<string, any>, body: string }} before
 * @param {{ data: Record<string, any>, body: string }} after
 * @param {string | null} dispatch the dispatch the queue's entry names, when it names one
 * @returns {string[]}
 */
export function claimedBeyond(before, after, dispatch) {
  const b = before.data;
  const a = after.data;
  const out = differing(b, a)
    .filter((k) => !CLAIM_KEYS.includes(k))
    .map((k) => `its ${k} changes`);
  if (b.state !== a.state && !(CLAIM_FLOW[String(b.state)] ?? []).includes(String(a.state))) {
    out.push(
      `its state goes from ${b.state} to ${a.state}, which the claim and close flow never does`,
    );
  }
  if (canonicalJson(b.claimed_by ?? null) !== canonicalJson(a.claimed_by ?? null)) {
    if (b.claimed_by !== undefined || typeof a.claimed_by !== 'string') {
      out.push('its claimant changes or goes');
    } else if (dispatch && a.claimed_by !== dispatch) {
      out.push(`it is claimed by ${a.claimed_by}, and the branch is ${dispatch}'s`);
    }
  }
  if (a.release_note !== undefined && typeof a.release_note !== 'string') {
    out.push('its release_note is not one line of text');
  }
  if (squash(before.body) !== squash(after.body)) out.push('its body changes');
  return out;
}

/**
 * The precedent an answer made, from the trust record: its precedent-created event, written with
 * the answered one at the same time.
 * @param {Record<string, any>} e an answered event (recordedAnswers)
 */
const madePrecedent = (e) => (typeof e.made_precedent === 'string' ? e.made_precedent : null);

/**
 * The answer the ledger recorded for a decision: its latest answered event that is not itself a
 * correction, or null when a later correction supersedes that event (standingAnswers). It never
 * falls back to an earlier answer.
 * @param {Record<string, any>[]} events @param {string} id
 */
const recordedAnswer = (events, id) => {
  const hit = events.findLast(
    (e) => e.event === 'answered' && e.decision === id && e.corrects === undefined,
  );
  return hit && standingAnswers(events).includes(hit) ? hit : null;
};

/**
 * Why a decision's file changes by more than being answered, or null when it changes only so: the
 * file at the head is the one the rights flow's answer writer makes from the file at the base and
 * the recorded answer (the answer, its time and channel as unverifiedAnswers checked them; who
 * answered, the owner or a decider of it; a precedent the answer made, as the trust record has it;
 * no rationale, which no record holds), set done; the body as it was.
 * @param {{ data: Record<string, any>, body: string }} before
 * @param {{ data: Record<string, any>, body: string }} after
 * @param {Record<string, any>[]} events recordedAnswers
 * @returns {string | null}
 */
export function onlyAnswered(before, after, events) {
  const b = before.data;
  const a = after.data;
  if (b.answer !== undefined && b.answer !== null) return 'it already held an answer';
  if (a.state !== 'done') return 'it is not done';
  if (typeof a.answer !== 'string' || typeof a.answered_at !== 'string') return 'it has no answer';
  const hit = standingAnswers(events).find(
    (e) => e.decision === String(a.id) && e.at === a.answered_at && e.corrects === undefined,
  );
  // The answer is written again from the ledger's text, never taken from the file: an answered
  // event that holds no text cannot be checked, and waits.
  if (!hit || typeof hit.text !== 'string') return 'no answer to it with its text is recorded';
  const deciders = String(b.decider ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  const by = a.answered_by === 'owner' || deciders.includes(a.answered_by) ? a.answered_by : null;
  /** @type {Record<string, unknown>} */
  const patch =
    a.answered_via === 'default'
      ? // A default applied (rights sweep): no one answered.
        { answer: hit.text, answered_at: a.answered_at, answered_via: 'default' }
      : answeredFields({
          answer: hit.text,
          at: a.answered_at,
          via: typeof a.answered_via === 'string' ? a.answered_via : null,
          by,
          precedent: madePrecedent(hit),
        });
  const expected = withChanges(withChanges(b, patch), transitionChanges('decision', 'done', null));
  const off = differing(expected, a);
  if (off.length)
    return `its ${off.join(', ')} ${off.length > 1 ? 'are' : 'is'} not what answering it writes`;
  if (squash(before.body) !== squash(after.body)) return 'its body changes';
  return null;
}

/**
 * A front matter with changes applied as the tracker applies them (a null removes a key), without
 * the layout's list keys: an answer and a state change write only strings.
 * @param {Record<string, unknown>} data @param {Record<string, unknown>} changes
 */
function withChanges(data, changes) {
  const out = { ...data };
  for (const [k, v] of Object.entries(changes)) {
    if (v === null || v === undefined) delete out[k];
    else out[k] = v;
  }
  return out;
}

/**
 * Why a decision the branch adds is not a choice the rights flow recorded, or null when it is: the
 * whole file at the head, its path included, is the one the rights flow and the tracker write from
 * the decision's ask record and the answer the ledger recorded, normalized (front matter as data,
 * body with whitespace collapsed). Anything more, a field of any kind, makes it wait. Two values
 * come from the file, each held to a closed form: `created`, a date (the ask record holds none),
 * and `answered_via`, one of the channels the rights flow answers through (the ledger's answered
 * event does not name it).
 * @param {{ path: string, id: string, after: { data: Record<string, any>, body: string },
 *   events: Record<string, any>[], rec: import('../rights/flow.mjs').AskedRecord | null,
 *   layout: import('../tracker/files/config.mjs').Layout | null, workDir: string }} o
 * @returns {string | null}
 */
export function notTheRecordedChoice(o) {
  const a = o.after.data;
  if (!o.layout)
    return "the tracker's layout is not known here, so its file cannot be written again";
  if (!o.rec) return 'no question under its ID is recorded as asked';
  const rec = o.rec;
  if (!rec.check || checkCode(rec) !== rec.check) {
    return 'the recorded question does not match its own check code';
  }
  if (!rec.title || !rec.question || !rec.context || !rec.options || !rec.recommendation) {
    return 'the ask record does not hold the whole question';
  }
  // An ask record from before the deciders were recorded cannot be written again.
  if (!Array.isArray(rec.deciders) || !rec.deciders.every((d) => typeof d === 'string')) {
    return 'the ask record names no deciders';
  }
  const hit = recordedAnswer(o.events, o.id);
  if (!hit || typeof hit.text !== 'string' || typeof hit.at !== 'string') {
    return 'no answer to it with its text is recorded';
  }
  if (!ANSWER_CHANNELS.includes(String(a.answered_via))) {
    return `it is answered via ${a.answered_via ?? 'nothing'}, not a channel the rights flow records an answer through (${ANSWER_CHANNELS.join(', ')})`;
  }
  const created = String(a.created ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(created)) return 'its created date is not a date';
  const by =
    a.answered_by === 'owner' || rec.deciders.includes(a.answered_by) ? a.answered_by : null;
  /** @type {{ data: Record<string, unknown>, body: string }} */
  let file;
  try {
    file = draftStored(
      askedDraft({
        title: rec.title,
        classification: rec.classification,
        area: rec.area,
        question: rec.question,
        context: rec.context,
        options: rec.options,
        recommendation: rec.recommendation,
        offer: rec.offer,
        deciders: rec.deciders,
        basis: rec.basis,
        ...(rec.reversibility ? { reversibility: rec.reversibility } : {}),
        ...(rec.default_if_unanswered ? { default_if_unanswered: rec.default_if_unanswered } : {}),
        ...(rec.opened_from ? { opened_from: rec.opened_from } : {}),
        ...(rec.parent ? { parent: rec.parent } : {}),
      }),
      o.layout,
      created,
    );
  } catch (e) {
    return `its file cannot be written again from the ask record: ${/** @type {Error} */ (e).message}`;
  }
  const answer = toStored(
    answeredFields({
      answer: hit.text,
      at: hit.at,
      via: String(a.answered_via),
      by,
      precedent: madePrecedent(hit),
    }),
    'decision',
    o.layout,
  ).stored;
  const expected = applyPatch(
    applyPatch({ ...file.data, id: o.id }, answer, o.layout),
    transitionChanges('decision', 'done', null),
    o.layout,
  );
  const n = o.id.startsWith(`${o.layout.key}-`) ? o.id.slice(o.layout.key.length + 1) : '';
  const path = `${o.workDir}/${o.layout.folders.item}/${o.layout.key}-${n}-${slugify(String(rec.title))}.md`;
  if (!/^[1-9][0-9]*$/.test(n) || o.path !== path) {
    return `its path is not the one the tracker writes for it (${path})`;
  }
  const off = differing(expected, a);
  if (off.length) {
    return `its ${off.join(', ')} ${off.length > 1 ? 'are' : 'is'} not what the rights flow writes from the question recorded asking it and its recorded answer`;
  }
  if (squash(file.body) !== squash(o.after.body)) {
    return 'its body is not the question recorded asking it';
  }
  return null;
}

/**
 * @typedef {{ path: string, item: string | null, why: string }} ScopeFinding a tracker file a
 *   merge without the owner may not change as it does, with the item it holds and why
 */

/**
 * The tracker changes a merge made without the owner may not carry (the rule above), from the diff
 * alone: each file at the merge base and at the head. `waits`: each makes the merge wait for the
 * owner. `refused`: each refuses it outright, whoever would merge it without the owner's decision.
 * A file the answer check already holds back (`unverified`, by path) is left to it.
 * @param {{ dir: string, base: string, head: string, paths: string[], workDir?: string,
 *   claimed: string | null, dispatch?: string | null, unverified?: string[],
 *   events?: Record<string, any>[],
 *   asked?: (id: string) => import('../rights/flow.mjs').AskedRecord | null,
 *   layout?: import('../tracker/files/config.mjs').Layout | null }} o claimed: the item the queue's
 *   branch was dispatched for, from the ledger, never from the branch; null for a branch no
 *   dispatch claimed (a published tracker change). dispatch: that dispatch, which the item's
 *   claimant must name. events: the answers recorded (recordedAnswers). asked: a decision's ask
 *   record, from the private store, when the ledger records it asked. layout: the tracker's, which
 *   an added decision's file is written again with; without it, an added decision waits
 * @returns {{ waits: ScopeFinding[], refused: ScopeFinding[] }}
 */
export function delegatedTrackerScope(o) {
  const workDir = (o.workDir ?? 'work').replace(/\/+$/, '');
  const prefix = `${workDir}/`;
  const held = new Set(o.unverified ?? []);
  const events = o.events ?? [];
  /** @type {ScopeFinding[]} */
  const waits = [];
  /** @type {ScopeFinding[]} */
  const refused = [];
  for (const path of o.paths) {
    if (!path.startsWith(prefix)) continue;
    const before = itemAt(o.dir, o.base, path);
    const after = itemAt(o.dir, o.head, path);
    const b = before?.data ?? null;
    const a = after?.data ?? null;
    const id = (a ?? b)?.id !== undefined ? String((a ?? b)?.id) : null;
    const name = id ?? path;
    if (b && a && b.state === 'proposed' && PROMOTED.includes(String(a.state))) {
      refused.push({
        path,
        item: id,
        why: `${name} goes from proposed to ${a.state}: promoting an item is the owner's decision, and none is behind this change`,
      });
      continue;
    }
    if (held.has(path)) continue;
    /** @param {string} why */
    const wait = (why) => waits.push({ path, item: id, why });
    const own =
      o.claimed !== null &&
      b?.id === o.claimed &&
      a?.id === o.claimed &&
      b?.kind === 'work' &&
      a?.kind === 'work';
    if (own) {
      const beyond = claimedBeyond(
        /** @type {{ data: Record<string, any>, body: string }} */ (before),
        /** @type {{ data: Record<string, any>, body: string }} */ (after),
        o.dispatch ?? null,
      );
      if (beyond.length) {
        wait(`${name}, the claimed item, changes beyond its claim and close: ${beyond.join('; ')}`);
      }
      continue;
    }
    if (b?.kind === 'decision' && a?.kind === 'decision') {
      const why = onlyAnswered(
        /** @type {{ data: Record<string, any>, body: string }} */ (before),
        /** @type {{ data: Record<string, any>, body: string }} */ (after),
        events,
      );
      if (why === null) continue;
      wait(`decision ${name} changes beyond the answer that was recorded: ${why}`);
    } else if (!b && a?.kind === 'decision' && after && id) {
      const why = notTheRecordedChoice({
        path,
        id,
        after: /** @type {{ data: Record<string, any>, body: string }} */ (after),
        events,
        rec: o.asked?.(id) ?? null,
        layout: o.layout ?? null,
        workDir,
      });
      if (why === null) continue;
      wait(`decision ${name} is added, and it is not a choice the rights flow recorded: ${why}`);
    } else if ([b?.kind, a?.kind].includes('decision')) {
      wait(`decision ${name} is removed or is no longer an item`);
    } else if ([b?.kind, a?.kind].includes('milestone')) {
      wait(`milestone ${name} changes`);
    } else if (!b && !a) {
      wait('a tracker file other than an item changes');
    } else if (!b) {
      wait(`item ${name} is added`);
    } else if (!a) {
      wait(`item ${name} is removed`);
    } else {
      wait(
        o.claimed === null
          ? `item ${name} changes, and no dispatch claimed an item on this branch`
          : `item ${name} changes, and the branch claimed ${o.claimed}`,
      );
    }
  }
  return { waits, refused };
}
