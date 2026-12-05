// Tracker-only merges without the owner (HITLD-871): the queue, and `hitld merge --tracker-only`,
// against a fake GitHub whose repository is a bare git remote. The command serves only an item-less
// work publish branch: a branch with a live dispatch is the queue's. A merge the owner did not
// approve carries, in the tracker, only a decision's recorded answer (its file what the rights
// flow's answer writer makes of main's) and a decision it adds whose whole file the rights flow and
// the tracker write again from its ask record and its recorded answer; the queue's claimed item
// changes only the keys the claim and close flow writes. Anything else waits for the owner; an item
// promoted out of proposed is refused. The command runs the queue's guards, takes the owner's yes
// only as `hitld merge approve` recorded it ahead, held as the queue holds one, and records the
// merge as the queue does; a queue pass keeps a publish branch's approval.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { compileTerms } from '../lib/guard/private-terms.mjs';
import { CLAIM_KEYS, delegatedTrackerScope, unverifiedAnswers } from '../lib/merge/answers.mjs';
import { fakeGitHub } from '../lib/merge/github.mjs';
import {
  approveAhead,
  emptyPullState,
  readPullState,
  runPullRequestQueue,
  updatePullState,
} from '../lib/merge/pull-request.mjs';
import { itemBranches, mergeTrackerOnly, queueBranch } from '../lib/merge/tracker-only.mjs';
import { answeredFields, askedDraft, checkCode } from '../lib/rights/flow.mjs';
import { readTrustEvents } from '../lib/rights/trust.mjs';
import { awaitingMerge } from '../lib/dispatch/plan.mjs';
import { appendEvent, readLedger } from '../lib/ledger/ledger.mjs';
import { openStore, privateStorePath } from '../lib/store/store.mjs';
import { resolveLayout, trackerDefaults } from '../lib/tracker/files/config.mjs';
import { allowedKeys, applyPatch, keyOrder, toStored } from '../lib/tracker/files/format.mjs';
import { renderItem } from '../lib/tracker/files/frontmatter.mjs';
import { draftStored, transitionChanges } from '../lib/tracker/files/tracker.mjs';
import { tempDir } from './helpers/tmp.mjs';
import { recordStatusLine } from '../harness/claude-code/statusline.mjs';
import { main } from '../lib/cli/main.mjs';
import { STATUS_INPUT, item, makeConsumer } from './orchestrator-fixture.mjs';

const ID = {
  GIT_AUTHOR_NAME: 'Agent',
  GIT_AUTHOR_EMAIL: 'agent@example.com',
  GIT_COMMITTER_NAME: 'Agent',
  GIT_COMMITTER_EMAIL: 'agent@example.com',
};
const OWNER = 'Owner Person <owner@example.com>';
const POLICY = { merge: { mode: 'owner', owner_paths: ['**', '!work/**', 'work/releases/**'] } };
const AT = '2026-11-20T08:00:00.000Z';
// What the rights flow recorded: D-1 answered "A. Yes" at AT, and D-2 (a recorded choice) too.
const ANSWERS = [
  { event: 'answered', decision: 'D-1', at: AT, text: 'A. Yes' },
  { event: 'answered', decision: 'D-2', at: AT, text: 'A. Yes' },
];
/** The tracker's layout in these repositories: the reference one, under the key D. */
const LAYOUT = resolveLayout(trackerDefaults(), {
  project: { key: 'D' },
  merge: { main_branch: 'main' },
});

/** The ask record of D-2, a choice the rights flow recorded, true to its own check code. */
const D2_ASKED = (() => {
  const rec = {
    deciders: ['owner'],
    area: null,
    basis: 'novelty',
    classification: 'public',
    offer: null,
    title: 'Decision D-2',
    question: 'Ship it this week?',
    context: 'The owner chose in conversation.',
    options: [
      { label: 'Yes', what_happens: 'it ships' },
      { label: 'No', what_happens: 'it waits' },
    ],
    recommendation: { option: 'A', why: 'It is ready.' },
  };
  return { ...rec, check: checkCode(rec) };
})();

/** Where the tracker writes D-2. */
const D2_PATH = `work/${LAYOUT.folders.item}/D-2-decision-d-2.md`;

/**
 * D-2 as the rights flow and the tracker write a recorded choice: the decision filed from its ask
 * record, answered (by default "A. Yes" at AT) via chat by the owner, set done.
 */
const recordedChoice = (answer_ = 'A. Yes', at = AT) => {
  const { data, body } = draftStored(askedDraft(D2_ASKED), LAYOUT, '2026-11-20');
  const answer = toStored(
    answeredFields({ answer: answer_, at, via: 'chat', by: 'owner' }),
    'decision',
    LAYOUT,
  ).stored;
  const stored = applyPatch(
    applyPatch({ ...data, id: 'D-2' }, answer, LAYOUT),
    transitionChanges('decision', 'done', null),
    LAYOUT,
  );
  return renderItem(stored, keyOrder('decision', LAYOUT), body);
};

/**
 * A file with one front matter key set (added, or its value replaced).
 * @param {string} text @param {string} key @param {string} value
 */
const setKey = (text, key, value) => {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m) throw new Error('no front matter');
  const lines = m[1].split('\n').filter((l) => !l.startsWith(`${key}:`));
  return `---\n${[...lines, `${key}: ${value}`].join('\n')}\n---\n${m[2]}`;
};

/** @param {string} cwd @param {...string} args */
const git = (cwd, ...args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...ID },
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

/** @param {string} root @param {Record<string, string>} files */
function put(root, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

/** @param {string} id @param {string} state @param {string} [done] @param {string} [extra] front matter lines */
const work = (id, state, done = `${id} works.`, extra = '') =>
  `---\nid: ${id}\ntitle: Item ${id}\nkind: work\nstate: ${state}\n${extra}---\n\n## Done when\n\n- ${done}\n`;

/** @param {string} id @param {string} [answer] @param {string} [question] */
const decision = (id, answer = '', question = 'Which?') =>
  `---\nid: ${id}\ntitle: Decision ${id}\nkind: decision\nstate: ${answer ? 'done' : 'planned'}\ndecider: owner\n${answer}---\n\n## Question\n\n${question}\n`;

/** @param {string} text @param {string} [by] @param {string} [more] */
const answered = (text, by = 'owner', more = '') =>
  `answer: "${text}"\nanswered_at: ${AT}\nanswered_via: main-session\nanswered_by: ${by}\n${more}`;

const milestone = (/** @type {string} */ text) =>
  `---\nid: M-1\ntitle: A milestone\nkind: milestone\nstate: planned\n---\n\n${text}\n`;

/**
 * A clone of a bare remote standing in for GitHub. Main holds W-1 to W-3 planned, P-1 proposed,
 * an open decision D-1 and a milestone M-1. `state` is the queue's state the command reads: the
 * owner's sign-off is known, and approvals are recorded with `approve`.
 * @param {{ checks?: Record<string, import('../lib/merge/github.mjs').Check[]> }} [o]
 */
function setup(o = {}) {
  const base = realpathSync(tempDir('hitld-tracker-only-'));
  const remote = join(base, 'remote.git');
  const root = join(base, 'repo');
  git(base, 'init', '-q', '--bare', '-b', 'main', remote);
  git(base, 'clone', '-q', remote, root);
  git(root, 'checkout', '-q', '-b', 'main');
  git(root, 'config', 'user.name', 'Orchestrator');
  git(root, 'config', 'user.email', 'orchestrator@example.com');
  put(root, {
    'shared.txt': 'one\n',
    'work/items/W-1.md': work('W-1', 'planned'),
    'work/items/W-2.md': work('W-2', 'planned'),
    'work/items/W-3.md': work('W-3', 'planned'),
    'work/items/P-1.md': work('P-1', 'proposed'),
    'work/items/D-1.md': decision('D-1'),
    'work/milestones/M-1.md': milestone('First.'),
  });
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'start');
  git(root, 'push', '-q', 'origin', 'main');
  const checks = o.checks ?? {};
  const github = fakeGitHub({
    remote,
    checks: ({ branch }) => checks[branch] ?? [{ name: 'test', state: 'success' }],
  });
  const state = emptyPullState();
  state.owner_signoff = OWNER;
  /**
   * A branch with these files, pushed, with its pull request open.
   * @param {string} name @param {Record<string, string>} files
   * @param {{ link?: string, message?: string }} [b] link: a symbolic link added at that path
   */
  const branch = (name, files, b = {}) => {
    git(root, 'checkout', '-q', '-B', name, 'main');
    put(root, files);
    if (b.link) {
      mkdirSync(dirname(join(root, b.link)), { recursive: true });
      // An absolute target inside this test's directory: a relative one would be read against the
      // process's working directory, which may sit under the real home (a CI checkout does).
      symlinkSync(join(root, 'shared.txt'), join(root, b.link));
    }
    git(root, 'add', '-A');
    git(
      root,
      'commit',
      '-q',
      '-m',
      b.message ?? `Tracker: ${name}`,
      '-m',
      'Agent-Role: chief-of-staff',
    );
    git(root, 'push', '-q', '-f', 'origin', name);
    git(root, 'checkout', '-q', 'main');
    return github.createPull({ head: name, base: 'main', title: `Tracker: ${name}`, body: '' });
  };
  /** The owner's yes to a pull request's head, as hitld merge approve --head records it. */
  const approve = (/** @type {{ number: number }} */ pr, /** @type {string} */ name) => {
    const pull = github.findPull(name, 'main');
    const r = approveAhead({
      state,
      branch: name,
      head: git(remote, 'rev-parse', name),
      pull,
      signedOffBy: OWNER,
      by: 'chief-of-staff',
      at: AT,
    });
    assert.equal(r.refused, null);
    assert.equal(pull?.number, pr.number);
  };
  /**
   * @param {number} number
   * @param {{ live?: Record<string, { item: string, dispatch: string }>, classification?: any,
   *   trackerCheck?: (dir: string) => string[], delegatedBy?: string | null,
   *   asked?: Record<string, any> }} [x] live: the live dispatch on a branch
   */
  const merge = (number, x = {}) =>
    mergeTrackerOnly({
      repoRoot: root,
      number,
      github,
      settings: {
        mainBranch: 'main',
        remote: 'origin',
        checks: ['test'],
        workDir: 'work',
        answers: ANSWERS,
        delegatedBy: x.delegatedBy === undefined ? 'D-159' : x.delegatedBy,
        asked: (id) => x.asked?.[id] ?? null,
        layout: LAYOUT,
        ...(x.classification ? { classification: x.classification } : {}),
        ...(x.trackerCheck ? { trackerCheck: x.trackerCheck } : {}),
      },
      policy: POLICY,
      queueBranch: (b) => x.live?.[b] ?? null,
      state,
    });
  /** The scope rule's findings for one branch's files, as paths. */
  const scope = (
    /** @type {string} */ name,
    /** @type {Record<string, string>} */ files,
    /** @type {{ claimed?: string | null, dispatch?: string | null, events?: Record<string, any>[], asked?: Record<string, any> }} */ c = {},
  ) => {
    branch(name, files);
    const head = git(root, 'rev-parse', name);
    const r = delegatedTrackerScope({
      dir: root,
      base: git(root, 'merge-base', 'main', head),
      head,
      paths: Object.keys(files),
      claimed: c.claimed ?? null,
      dispatch: c.dispatch ?? null,
      events: c.events ?? ANSWERS,
      layout: LAYOUT,
      asked: (id) => (c.asked ?? { 'D-2': D2_ASKED })[id] ?? null,
    });
    return {
      waits: r.waits.map((x) => x.path),
      refused: r.refused.map((x) => x.path),
      why: r.waits.map((x) => x.why),
    };
  };
  const mainMessage = () => git(remote, 'log', '-1', '--format=%B', 'main');
  const done = () => rmSync(base, { recursive: true, force: true });
  return { root, remote, github, checks, state, branch, approve, merge, scope, mainMessage, done };
}

test('the scope rule for a branch no dispatch claimed: a recorded answer and a recorded choice pass; anything else waits; a promotion is refused', () => {
  const t = setup();
  try {
    const choice = recordedChoice();
    const cases = {
      answer: { 'work/items/D-1.md': decision('D-1', answered('A. Yes')) },
      answerRationale: {
        'work/items/D-1.md': decision('D-1', answered('A. Yes', 'owner', 'rationale: "Do X."\n')),
      },
      answerPrecedent: {
        'work/items/D-1.md': decision('D-1', answered('A. Yes', 'owner', 'precedent: P-7\n')),
      },
      answerByStranger: { 'work/items/D-1.md': decision('D-1', answered('A. Yes', 'C-9')) },
      question: { 'work/items/D-1.md': decision('D-1', answered('A. Yes'), 'Another question?') },
      another: { 'work/items/W-2.md': work('W-2', 'planned', 'Something else entirely.') },
      added: { 'work/items/W-9.md': work('W-9', 'planned') },
      milestone: { 'work/milestones/M-1.md': milestone('Rewritten.') },
      view: { 'work/views/ready.md': '# Ready\n' },
      choice: { [D2_PATH]: choice },
      choiceElsewhere: { 'work/items/D-2.md': choice },
      choiceBody: { [D2_PATH]: `${choice}\nAlso: do something else.\n` },
      choiceNotOwner: { [D2_PATH]: setKey(choice, 'answered_by', 'chief-of-staff') },
      choiceOtherAnswer: { [D2_PATH]: setKey(choice, 'answer', '"B. No: it waits"') },
      choiceDefault: { [D2_PATH]: setKey(choice, 'answered_via', 'default') },
      newDecision: { 'work/items/D-3.md': decision('D-3', answered('A. Yes')) },
      promoted: { 'work/items/P-1.md': work('P-1', 'planned') },
    };
    /** @type {Record<string, { waits: string[], refused: string[] }>} */
    const got = {};
    for (const [name, files] of Object.entries(cases)) {
      const r = t.scope(`t/${name}`, files);
      got[name] = { waits: r.waits, refused: r.refused };
    }
    /** @param {string} path */
    const waits = (path) => ({ waits: [path], refused: [] });
    assert.deepEqual(got, {
      answer: { waits: [], refused: [] },
      answerRationale: waits('work/items/D-1.md'),
      answerPrecedent: waits('work/items/D-1.md'),
      answerByStranger: waits('work/items/D-1.md'),
      question: waits('work/items/D-1.md'),
      another: waits('work/items/W-2.md'),
      added: waits('work/items/W-9.md'),
      milestone: waits('work/milestones/M-1.md'),
      view: waits('work/views/ready.md'),
      choice: { waits: [], refused: [] },
      choiceElsewhere: waits('work/items/D-2.md'),
      choiceBody: waits(D2_PATH),
      choiceNotOwner: waits(D2_PATH),
      choiceOtherAnswer: waits(D2_PATH),
      choiceDefault: waits(D2_PATH),
      newDecision: waits('work/items/D-3.md'),
      promoted: { waits: [], refused: ['work/items/P-1.md'] },
    });
  } finally {
    t.done();
  }
});

test('an added decision: a field of any kind beyond the file the rights flow writes again from its ask record waits', () => {
  const t = setup();
  try {
    const choice = recordedChoice();
    // The cases the earlier rounds' probes found, and more: each is one key added or changed.
    const extra = {
      constraint_of: '[M-1 c1]',
      needs: '[W-2]',
      resolved_by_precedent: 'P-1',
      classification: 'internal',
      decider: 'chief-of-staff',
      area: 'cache',
      rationale: '"Executors also delete the cache."',
      precedent: 'P-2',
      owner: 'C-3',
      project: 'P-9',
      reason: '"none"',
      title: '"Ship it now?"',
      state: 'planned',
      unknown_key: 'anything',
    };
    for (const [key, value] of Object.entries(extra)) {
      const r = t.scope(`x/${key}`, { [D2_PATH]: setKey(choice, key, value) });
      assert.deepEqual(r.waits, [D2_PATH], key);
      assert.match(r.why[0], /not a choice the rights flow recorded/, key);
    }
    const ok = t.scope('x/none', { [D2_PATH]: choice });
    assert.deepEqual(ok.waits, []);
  } finally {
    t.done();
  }
});

test('the answer is written again from the recorded text: an answered event with no text, or a file answer other than the text, waits; an ask record with no deciders waits', () => {
  const t = setup();
  try {
    const noText = [{ event: 'answered', decision: 'D-1', at: AT }];
    const a = t.scope(
      'n/no-text',
      { 'work/items/D-1.md': decision('D-1', answered('A. Yes')) },
      {
        events: noText,
      },
    );
    assert.deepEqual(a.waits, ['work/items/D-1.md']);
    assert.match(a.why[0], /no answer to it with its text is recorded/);
    const other = t.scope('n/other-text', {
      'work/items/D-1.md': decision('D-1', answered('B. No')),
    });
    assert.deepEqual(other.waits, ['work/items/D-1.md']);
    assert.match(other.why[0], /its answer is not what answering it writes/);
    // An ask record from before the deciders were recorded: it waits, saying why, and nothing
    // throws. Answered by someone other than the owner, so the deciders would be read (HITLD-1128).
    const { deciders: _, ...old } = D2_ASKED;
    const r = t.scope(
      'n/old-record',
      { [D2_PATH]: setKey(recordedChoice(), 'answered_by', 'chief-of-staff') },
      { asked: { 'D-2': old } },
    );
    assert.deepEqual(r.waits, [D2_PATH]);
    assert.match(r.why[0], /the ask record names no deciders/);
  } finally {
    t.done();
  }
});

test('every answer check reads the same standing answer, and none passes where the lookups before HITLD-1128 waited', () => {
  const t = setup();
  try {
    const LATER = '2026-11-21T08:00:00.000Z';
    const LATEST = '2026-11-22T08:00:00.000Z';
    const A = 'A. Yes';
    const B = 'B. No: it waits';
    /** Each answer a file could carry: its text and its answered_at. */
    const answers = /** @type {[string, string][]} */ ([
      [A, AT],
      [B, AT],
      [A, LATER],
      [B, LATER],
    ]);
    /** @param {[string, string]} x */
    const key = ([text, at]) => `${text}@${at}`;
    // One branch per decision and answer: D-1 answered on main's open decision, D-2 added.
    /** @type {Record<string, { head: string, base: string, path: string }>} */
    const heads = {};
    answers.forEach(([text, at], n) => {
      const files = {
        'D-1': [
          'work/items/D-1.md',
          decision('D-1', answered(text).replace(`answered_at: ${AT}`, `answered_at: ${at}`)),
        ],
        'D-2': [D2_PATH, recordedChoice(text, at)],
      };
      for (const [d, [path, text_]] of Object.entries(files)) {
        t.branch(`d/${d}/${n}`, { [path]: text_ });
        const head = git(t.root, 'rev-parse', `d/${d}/${n}`);
        heads[`${d}|${key([text, at])}`] = {
          head,
          base: git(t.root, 'merge-base', 'main', head),
          path,
        };
      }
    });
    /** @typedef {(h: { head: string, base: string, path: string }, events: Record<string, any>[]) => boolean} Pass */
    /** @type {Pass} */
    const unverified = (h, events) =>
      unverifiedAnswers({ dir: t.root, ...h, paths: [h.path], events }).length === 0;
    /** @type {Pass} */
    const scoped = (h, events) => {
      const r = delegatedTrackerScope({
        dir: t.root,
        ...h,
        paths: [h.path],
        claimed: null,
        events,
        layout: LAYOUT,
        asked: (id) => (id === 'D-2' ? D2_ASKED : null),
      });
      return r.waits.length === 0 && r.refused.length === 0;
    };
    // The lookups each check ran on main before HITLD-1128, written out: which answer each read.
    /** @typedef {(events: Record<string, any>[], id: string, at: string) => Record<string, any> | undefined} Before */
    /** @type {Record<string, Before>} */
    const before = {
      unverified: (events, id, at) =>
        events
          .filter(
            (e) =>
              e.event === 'answered' && typeof e.decision === 'string' && e.corrects === undefined,
          )
          .find((e) => e.decision === id && e.at === at),
      onlyAnswered: (events, id, at) =>
        events.find((e) => e.event === 'answered' && e.decision === id && e.at === at),
      recordedChoice: (events, id, at) => {
        const e = events.findLast(
          (x) => x.event === 'answered' && x.decision === id && x.corrects === undefined,
        );
        return e?.at === at ? e : undefined;
      },
    };
    /** The checks: the decision each reads, how it is run, and its lookup before HITLD-1128. */
    const checks = /** @type {[string, string, Pass, Before][]} */ ([
      ['unverifiedAnswers D-1', 'D-1', unverified, before.unverified],
      ['onlyAnswered D-1', 'D-1', scoped, before.onlyAnswered],
      ['unverifiedAnswers D-2', 'D-2', unverified, before.unverified],
      ['notTheRecordedChoice D-2', 'D-2', scoped, before.recordedChoice],
    ]);
    /**
     * @param {string} d @param {string} name @param {string} text @param {string} at
     * @param {Record<string, any>} [more]
     */
    const ev = (d, name, text, at, more = {}) => ({
      id: `${name}-${d}`,
      event: 'answered',
      decision: d,
      at,
      text,
      ...more,
    });
    /** @param {string} d @param {string} target */
    const stray = (d, target) => ({
      id: `s-${d}`,
      event: 'logged',
      text: 'stray',
      corrects: `${target}-${d}`,
    });
    /**
     * Each ledger, for one decision, and the answer that stands in it (null: none, so every
     * check waits).
     * @type {Record<string, [(d: string) => Record<string, any>[], string | null]>}
     */
    const cases = {
      neverCorrected: [(d) => [ev(d, 'x', A, AT)], key([A, AT])],
      noId: [(d) => [{ event: 'answered', decision: d, at: AT, text: A }], key([A, AT])],
      twoPlainAnswers: [(d) => [ev(d, 'x', A, AT), ev(d, 'y', B, LATER)], key([B, LATER])],
      correctionBeforeItsTarget: [
        (d) => [ev(d, 'c', B, LATER, { corrects: `x-${d}` }), ev(d, 'x', A, AT)],
        key([A, AT]),
      ],
      corrected: [(d) => [ev(d, 'x', A, AT), ev(d, 'c', B, LATER, { corrects: `x-${d}` })], null],
      correctionChain: [
        (d) => [
          ev(d, 'x', A, AT),
          ev(d, 'c1', B, LATER, { corrects: `x-${d}` }),
          ev(d, 'c2', A, LATEST, { corrects: `c1-${d}` }),
        ],
        null,
      ],
      onlyThroughACorrection: [(d) => [ev(d, 'x', A, AT, { corrects: `z-${d}` })], null],
      laterAnswerCorrected: [
        (d) => [
          ev(d, 'x', A, AT),
          ev(d, 'y', B, LATER),
          ev(d, 'c', B, LATEST, { corrects: `y-${d}` }),
        ],
        null,
      ],
      sameAtStrayCorrection: [(d) => [ev(d, 'x', A, AT), ev(d, 'y', B, AT), stray(d, 'x')], null],
      sameAtCorrectionFirst: [
        (d) => [ev(d, 'x', A, AT, { corrects: `z-${d}` }), ev(d, 'y', B, AT)],
        null,
      ],
      sameAtCorrectedFirst: [(d) => [ev(d, 'x', B, AT), ev(d, 'y', A, AT), stray(d, 'x')], null],
    };
    for (const [name, [ledger, stands]] of Object.entries(cases)) {
      const events = [...ledger('D-1'), ...ledger('D-2')];
      for (const [check, d, pass, lookup] of checks) {
        const passed = answers.filter((x) => pass(heads[`${d}|${key(x)}`], events));
        // Never looser than before: each answer it passes, the lookup before read with that text.
        for (const [text, at] of passed) {
          assert.equal(lookup(events, d, at)?.text, text, `${name}: ${check} passes ${text}@${at}`);
        }
        assert.deepEqual(passed.map(key), stands === null ? [] : [stands], `${name}: ${check}`);
      }
    }
    // Why a check waits, when the answer it names was superseded.
    const corrected = [...cases.corrected[0]('D-1'), ...cases.corrected[0]('D-2')];
    const why = (/** @type {string} */ path, /** @type {string} */ k) => {
      const h = heads[k];
      return delegatedTrackerScope({
        dir: t.root,
        ...h,
        paths: [path],
        claimed: null,
        events: corrected,
        layout: LAYOUT,
        asked: (id) => (id === 'D-2' ? D2_ASKED : null),
      }).waits.map((x) => x.why);
    };
    assert.match(
      why('work/items/D-1.md', `D-1|${key([A, AT])}`)[0],
      /no answer to it with its text is recorded/,
    );
    assert.match(
      why(D2_PATH, `D-2|${key([A, AT])}`)[0],
      /no answer to it with its text is recorded/,
    );
    const h = heads[`D-1|${key([A, AT])}`];
    assert.deepEqual(
      unverifiedAnswers({ dir: t.root, ...h, paths: [h.path], events: corrected }).map(
        (x) => x.why,
      ),
      [`no answer to D-1 at ${AT} is recorded`],
    );
  } finally {
    t.done();
  }
});

test("the queue's claimed item: only the keys the claim and close flow writes change, over the whole key space, an unknown key included", () => {
  const t = setup();
  try {
    const closed = work('W-1', 'done', undefined, 'claimed_by: D-1\n');
    const claim = { claimed: 'W-1', dispatch: 'D-1' };
    // Within its claim and close: closed, claimed by its dispatch, with a release note.
    assert.deepEqual(t.scope('k/ok', { 'work/items/W-1.md': closed }, claim).waits, []);
    assert.deepEqual(
      t.scope(
        'k/note',
        { 'work/items/W-1.md': setKey(closed, 'release_note', '"A one-line note."') },
        claim,
      ).waits,
      [],
    );
    const everyLayout = resolveLayout(
      {
        ...trackerDefaults(),
        optional_keys: trackerDefaults().optional_keys ?? [],
      },
      { project: { key: 'D' }, merge: { main_branch: 'main' } },
    );
    const keys = [
      ...new Set([
        ...allowedKeys('work', everyLayout),
        // Keys the earlier rounds' probes changed on a claimed item, and one the format lacks.
        'estimate_tokens',
        'release',
        'released_in',
        'contributes_to',
        'classification',
        'holds',
        'touches',
        'unknown_key',
      ]),
    ].filter((k) => !CLAIM_KEYS.includes(k));
    assert.ok(keys.includes('constraint_of') && keys.includes('project'));
    for (const key of keys) {
      const r = t.scope(`k/${key}`, { 'work/items/W-1.md': setKey(closed, key, 'changed') }, claim);
      assert.deepEqual(r.waits, ['work/items/W-1.md'], key);
    }
    // Within CLAIM_KEYS, only as the flow writes them: no other state, no other claimant.
    const bad = {
      dropped: setKey(closed, 'state', 'dropped'),
      otherClaimant: setKey(closed, 'claimed_by', 'D-9'),
      body: closed.replace('W-1 works.', 'W-1 works, and something else.'),
    };
    for (const [name, text] of Object.entries(bad)) {
      const r = t.scope(`k/${name}`, { 'work/items/W-1.md': text }, claim);
      assert.deepEqual(r.waits, ['work/items/W-1.md'], name);
    }
  } finally {
    t.done();
  }
});

test('the queue: a delegated merge changes only its own item within its claim and close; anything more waits for the owner, and a promotion goes back', async () => {
  const t = setup();
  try {
    /** @param {string} id @param {Record<string, string>} files @param {string} [extra] */
    const executor = (id, files, extra = '') => {
      const name = `hitld/${id}`;
      git(t.root, 'checkout', '-q', '-B', name, 'main');
      put(t.root, { [`work/items/${id}.md`]: work(id, 'done', undefined, extra), ...files });
      git(t.root, 'add', '-A');
      git(t.root, 'commit', '-q', '-m', id, '-m', `Work-Item: ${id}\nAgent-Role: executor`);
      git(t.root, 'push', '-q', '-f', 'origin', name);
      git(t.root, 'checkout', '-q', 'main');
      return { item: id, branch: name };
    };
    const settings = {
      mainBranch: 'main',
      remote: 'origin',
      checks: ['test'],
      checkTimeoutMinutes: 60,
      generated: [],
      delegatedBy: 'D-159',
      layout: LAYOUT,
      itemAt: () => ({ state: 'done', title: 'Item', body: '' }),
    };
    const own = executor('W-1', {});
    const other = executor('W-2', { 'work/items/W-3.md': work('W-3', 'planned', 'Rewritten.') });
    const promote = executor('W-3', { 'work/items/P-1.md': work('P-1', 'planned') });
    const r = await runPullRequestQueue({
      repoRoot: t.root,
      entries: [own, other, promote],
      settings,
      policy: POLICY,
      github: t.github,
      state: t.state,
    });
    assert.deepEqual(
      r.merged.map((m) => [m.item, m.delegated_by]),
      [['W-1', 'D-159']],
    );
    assert.deepEqual(
      r.awaiting_owner.map((x) => [x.item, (x.outside_claim ?? []).map((f) => f.path)]),
      [['W-2', ['work/items/W-3.md']]],
    );
    assert.deepEqual(
      r.rejected.map((x) => [x.item, x.reason, x.files]),
      [['W-3', 'owner_state', ['work/items/P-1.md']]],
    );
    assert.match(String(r.rejected[0].message), /P-1 goes from proposed to planned/);

    // Its own item's constraint_of, or a claimant other than its dispatch, waits for the owner.
    git(t.root, 'fetch', '-q', 'origin');
    const reordered = executor('W-2', {}, 'constraint_of: [M-1 c1]\nclaimed_by: D-9\n');
    const again = await runPullRequestQueue({
      repoRoot: t.root,
      entries: [{ ...reordered, dispatch: 'D-2' }],
      settings,
      policy: POLICY,
      github: t.github,
      state: emptyPullState(),
    });
    assert.deepEqual(
      again.awaiting_owner.flatMap((x) => (x.outside_claim ?? []).map((f) => f.why)),
      [
        "W-2, the claimed item, changes beyond its claim and close: its constraint_of changes; it is claimed by D-9, and the branch is D-2's",
      ],
    );
  } finally {
    t.done();
  }
});

test("a queue pass with nothing waiting drops approvals recorded ahead only for the queue's own branches", async () => {
  const t = setup();
  try {
    const pub = t.branch('tracker/pub', { 'work/items/W-2.md': work('W-2', 'planned', 'New.') });
    const own = t.branch('hitld/W-1', { 'work/items/W-1.md': work('W-1', 'done') });
    t.approve(pub, 'tracker/pub');
    t.approve(own, 'hitld/W-1');
    const events = [
      { event: 'dispatched', dispatch: 'D-1', item: 'W-1', branch: 'hitld/W-1', at: AT },
    ];
    const r = await runPullRequestQueue({
      repoRoot: t.root,
      entries: [],
      settings: {
        mainBranch: 'main',
        remote: 'origin',
        checks: ['test'],
        checkTimeoutMinutes: 60,
        generated: [],
        itemAt: () => null,
      },
      policy: POLICY,
      github: t.github,
      state: t.state,
      owns: (b) => queueBranch(events, b) !== null,
    });
    assert.deepEqual(
      r.ahead.expired.map((x) => x.branch),
      ['hitld/W-1'],
    );
    assert.deepEqual(Object.keys(r.state.approved_ahead ?? {}), ['tracker/pub']);
  } finally {
    t.done();
  }
});

test('queueBranch: a dispatch in flight on the branch, or one queued to merge from it; none once it ends', () => {
  const dispatched = { event: 'dispatched', dispatch: 'D-1', item: 'W-1', branch: 'hitld/W-1' };
  assert.deepEqual(queueBranch([dispatched], 'hitld/W-1'), { dispatch: 'D-1', item: 'W-1' });
  assert.equal(queueBranch([dispatched], 'tracker/pub'), null);
  const reported = { event: 'reported', dispatch: 'D-1', item: 'W-1' };
  const verified = {
    id: 'v-1',
    event: 'verified',
    item: 'W-1',
    result: 'pass',
    branch: 'hitld/W-1',
  };
  // Reported and queued to merge: still the queue's.
  assert.deepEqual(queueBranch([dispatched, reported, verified], 'hitld/W-1'), {
    dispatch: 'D-1',
    item: 'W-1',
  });
  // Merged: no longer anyone's dispatch.
  assert.equal(
    queueBranch([dispatched, reported, verified, { event: 'merged', item: 'W-1' }], 'hitld/W-1'),
    null,
  );
  assert.equal(
    queueBranch([dispatched, { event: 'abandoned', dispatch: 'D-1' }], 'hitld/W-1'),
    null,
  );
});

test('itemBranches: the branches of the dispatches in flight on an item, the one it is queued to merge from, and the latest dispatch not yet ended; none once it merges or no dispatch holds it', () => {
  const dispatched = { event: 'dispatched', dispatch: 'D-1', item: 'W-1', branch: 'hitld/W-1' };
  assert.deepEqual([...itemBranches([dispatched], 'W-1')], ['hitld/W-1']);
  assert.deepEqual([...itemBranches([dispatched], 'W-2')], []);
  const reported = { event: 'reported', dispatch: 'D-1', item: 'W-1' };
  const verified = {
    id: 'v-1',
    event: 'verified',
    item: 'W-1',
    result: 'pass',
    branch: 'hitld/W-1',
  };
  // Dispatched again on a second branch while the first is queued: both are its own.
  const again = { event: 'dispatched', dispatch: 'D-2', item: 'W-1', branch: 'hitld/W-1-2' };
  assert.deepEqual([...itemBranches([dispatched, reported, verified, again], 'W-1')].sort(), [
    'hitld/W-1',
    'hitld/W-1-2',
  ]);
  const merged = { event: 'merged', item: 'W-1' };
  assert.deepEqual([...itemBranches([dispatched, reported, verified, merged], 'W-1')], []);
  assert.deepEqual(
    [...itemBranches([dispatched, { event: 'abandoned', dispatch: 'D-1', item: 'W-1' }], 'W-1')],
    [],
  );
  // Reported, or interrupted, and not verified yet: the dispatch's branch is still the item's.
  assert.deepEqual([...itemBranches([dispatched, reported], 'W-1')], ['hitld/W-1']);
  const interrupted = { event: 'interrupted', dispatch: 'D-1', item: 'W-1' };
  assert.deepEqual([...itemBranches([dispatched, interrupted], 'W-1')], ['hitld/W-1']);
  // The branch a dispatch started on counts when the dispatched event named none.
  const bare = { event: 'dispatched', dispatch: 'D-3', item: 'W-3' };
  const started = { event: 'started', dispatch: 'D-3', branch: 'hitld/W-3' };
  const done = { event: 'reported', dispatch: 'D-3', item: 'W-3' };
  assert.deepEqual([...itemBranches([bare, started, done], 'W-3')], ['hitld/W-3']);
  // Unclaimed or reverted ends it.
  for (const end of [
    { event: 'unclaimed', item: 'W-1' },
    { event: 'reverted', item: 'W-1' },
  ]) {
    assert.deepEqual([...itemBranches([dispatched, reported, end], 'W-1')], []);
  }
});

test('--tracker-only: a recorded answer and a recorded choice merge under the delegation, with the owner sign-off and Delegated-by', () => {
  const t = setup();
  try {
    const pr = t.branch('tracker/answer', {
      'work/items/D-1.md': decision('D-1', answered('A. Yes')),
    });
    const r = t.merge(pr.number);
    assert.equal(r.refused, null, JSON.stringify(r.refused));
    assert.equal(r.merged?.delegated_by, 'D-159');
    assert.equal(r.merged?.approval, null);
    assert.deepEqual(r.merged?.closed, []);
    const message = t.mainMessage();
    assert.match(message, /^Tracker: tracker\/answer \(#1\)/);
    assert.match(message, /^Agent-Role: chief-of-staff$/m);
    assert.match(
      message,
      /^Signed-off-by: Owner Person <owner@example\.com>\nDelegated-by: D-159$/m,
    );
    assert.doesNotMatch(message, /Work-Item/);
    assert.match(String(r.merged?.reverse), /^git revert --no-edit /);

    // A choice the chief of staff recorded and published: the file the writer makes again.
    git(t.root, 'fetch', '-q', 'origin');
    git(t.root, 'reset', '-q', '--hard', 'origin/main');
    const choice = t.branch('tracker/choice', { [D2_PATH]: recordedChoice() });
    const none = t.merge(choice.number).refused;
    assert.equal(none?.code, 'waits-for-owner');
    assert.match(String(none?.message), /no question under its ID is recorded as asked/);
    const c = t.merge(choice.number, { asked: { 'D-2': D2_ASKED } });
    assert.equal(c.refused, null, JSON.stringify(c.refused));
    assert.equal(c.merged?.delegated_by, 'D-159');
  } finally {
    t.done();
  }
});

test('--tracker-only: a branch with a live dispatch is the queue’s, and refused', () => {
  const t = setup();
  try {
    const own = t.branch('hitld/W-1', {
      'work/items/W-1.md': work('W-1', 'done', undefined, 'claimed_by: D-1\n'),
    });
    const r = t.merge(own.number, { live: { 'hitld/W-1': { item: 'W-1', dispatch: 'D-1' } } });
    assert.equal(r.refused?.code, 'dispatch-branch');
    assert.match(String(r.refused?.message), /the merge queue serves it/);
    // With no live dispatch, the same change is a change to another item: it waits.
    const w = t.merge(own.number).refused;
    assert.equal(w?.code, 'waits-for-owner');
    assert.match(String(w?.message), /no dispatch claimed an item on this branch/);
    assert.equal(t.github.merges.length, 0);
  } finally {
    t.done();
  }
});

test('--tracker-only: another item, a forged answer or a link waits; only the owner recorded yes for that head merges it, and it does not merge another pull request or head', () => {
  const t = setup();
  try {
    const other = t.branch('tracker/other', { 'work/items/W-3.md': work('W-3', 'planned', 'Hm.') });
    const waits = t.merge(other.number).refused;
    assert.equal(waits?.code, 'waits-for-owner');
    assert.deepEqual(
      waits?.findings?.map((f) => f.path),
      ['work/items/W-3.md'],
    );
    assert.match(
      String(waits?.message),
      /hitld merge approve --only tracker\/other --head [0-9a-f]{40}/,
    );

    const forged = t.branch('tracker/forged', {
      'work/items/D-1.md': decision('D-1', answered('B. No')),
    });
    const f = t.merge(forged.number).refused;
    assert.equal(f?.code, 'waits-for-owner');
    assert.deepEqual(
      f?.findings?.map((x) => x.why),
      ['its answer differs from the one recorded'],
    );

    const link = t.branch('tracker/link', {}, { link: 'work/items/L-1.md' });
    const l = t.merge(link.number).refused;
    assert.equal(l?.code, 'waits-for-owner');
    assert.ok(l?.findings?.some((x) => x.why === 'a symbolic link is added, changed or removed'));

    // The owner's yes, recorded for the head, then the branch moves: the yes does not hold.
    t.approve(other, 'tracker/other');
    t.branch('tracker/other', {
      'work/items/W-3.md': work('W-3', 'planned', 'Something the owner never saw.'),
    });
    const moved = t.merge(other.number).refused;
    assert.equal(moved?.code, 'waits-for-owner');
    assert.match(String(moved?.message), /was of another head: the branch moved since/);

    // An approval of one pull request does not merge another one from the same branch name.
    t.approve(other, 'tracker/other');
    const pull = t.github.pulls.find((x) => x.number === other.number);
    if (pull) pull.state = 'closed';
    const reopened = t.github.createPull({
      head: 'tracker/other',
      base: 'main',
      title: 'again',
      body: '',
    });
    assert.equal(t.merge(reopened.number).refused?.code, 'waits-for-owner');
    if (pull) pull.state = 'open';
    const p2 = t.github.pulls.find((x) => x.number === reopened.number);
    if (p2) p2.state = 'closed';

    // For the head as it is: it merges with their sign-off and no delegation, and the approval is
    // reported for the caller to remove.
    const yes = t.merge(other.number);
    assert.equal(yes.refused, null, JSON.stringify(yes.refused));
    assert.equal(yes.merged?.delegated_by, null);
    assert.equal(yes.merged?.approved_by_owner, true);
    assert.equal(yes.merged?.approval?.number, other.number);
    assert.match(t.mainMessage(), /^Signed-off-by: Owner Person <owner@example\.com>$/m);
    assert.doesNotMatch(t.mainMessage(), /Delegated-by/);
  } finally {
    t.done();
  }
});

test('--tracker-only: a promotion out of proposed is refused under the delegation, and merges with the owner recorded yes', () => {
  const t = setup();
  try {
    const pr = t.branch('tracker/promote', { 'work/items/P-1.md': work('P-1', 'planned') });
    const r = t.merge(pr.number).refused;
    assert.equal(r?.code, 'owner-only-state');
    assert.match(String(r?.message), /P-1 goes from proposed to planned/);
    t.approve(pr, 'tracker/promote');
    const ok = t.merge(pr.number);
    assert.equal(ok.refused, null);
  } finally {
    t.done();
  }
});

test('--tracker-only: code, a fork, the quarantine file, a duplicate ID, a private term and checks not green are refused', () => {
  const t = setup({
    checks: { 'tracker/red': [{ name: 'test', state: 'failure' }], 'tracker/slow': [] },
  });
  try {
    const answer = () => ({ 'work/items/D-1.md': decision('D-1', answered('A. Yes')) });
    const code = t.branch('tracker/code', { ...answer(), 'a.txt': 'a\n' });
    const c = t.merge(code.number).refused;
    assert.equal(c?.code, 'not-tracker-only');
    assert.deepEqual(c?.files, ['a.txt']);

    const quarantine = t.branch('tracker/quarantine', {
      '.human-in-the-lead/quarantine.json': '{}\n',
    });
    assert.equal(t.merge(quarantine.number).refused?.code, 'not-tracker-only');

    const fork = t.branch('tracker/fork', answer());
    const p = t.github.pulls.find((x) => x.number === fork.number);
    if (p) p.head_repo = 'stranger/project';
    assert.equal(t.merge(fork.number).refused?.code, 'foreign-head');

    const dup = t.branch('tracker/dup', answer());
    const d = t.merge(dup.number, { trackerCheck: () => ['D-1 is in two files'] }).refused;
    assert.equal(d?.code, 'duplicate-id');

    const term = 'Example Partner Co';
    const named = t.branch('tracker/term', {
      'work/items/D-1.md': decision('D-1', answered('A. Yes'), `For ${term}?`),
    });
    const n = t.merge(named.number, {
      classification: {
        ceiling: 'public',
        defaultClassification: 'public',
        privatePaths: [],
        terms: compileTerms([{ term, kind: 'name', id: 'PT-1' }]),
      },
    }).refused;
    assert.equal(n?.code, 'classification');
    assert.doesNotMatch(JSON.stringify(n), new RegExp(term));

    const red = t.branch('tracker/red', answer());
    assert.equal(t.merge(red.number).refused?.code, 'checks-failed');
    const slow = t.branch('tracker/slow', answer());
    assert.equal(t.merge(slow.number).refused?.code, 'checks-pending');

    // No sign-off of the owner's known yet, or no delegation: it is put to the owner.
    const own = t.branch('tracker/own', answer());
    assert.equal(t.merge(own.number, { delegatedBy: null }).refused?.code, 'no-signoff');
    t.state.owner_signoff = null;
    assert.equal(t.merge(own.number).refused?.code, 'no-signoff');
    // Nothing above merged.
    assert.equal(t.github.merges.length, 0);
  } finally {
    t.done();
  }
});

test('the command: the chief of staff only, no lease, a dispatch branch refused, the owner yes only as recorded, used once and removed from the state as it is, and recorded as the queue records a merge', async () => {
  const c = makeConsumer({
    policy: {
      merge: {
        mode: 'owner',
        via: 'pull-request',
        owner_paths: ['**', '!work/**'],
        pull_request: { checks: ['test'], delegated_by: 'W-159' },
        full_suite: ['node --test "test/*.test.js"'],
      },
    },
    files: {
      'work/projects/W-20-the-project.md': item(
        { id: 'W-20', title: 'The project', kind: 'project', state: 'planned', owner: 'owner' },
        '\n## Summary\n\n',
      ),
    },
  });
  try {
    const remote = join(c.base, 'remote.git');
    git(c.base, 'init', '-q', '--bare', '-b', 'main', remote);
    git(c.root, 'remote', 'add', 'origin', remote);
    git(c.root, 'push', '-q', 'origin', 'main');
    const github = fakeGitHub({ remote, checks: () => [{ name: 'test', state: 'success' }] });
    const store = openStore(privateStorePath('orch-fixture', { env: c.env, repoRoot: c.root }));
    /** Run between the command's read of the queue's state and its write: another session's. */
    let meanwhile = () => {};
    const gh = {
      ...github,
      /** @type {typeof github.mergePull} */
      mergePull: (n, m) => {
        const r = github.mergePull(n, m);
        meanwhile();
        return r;
      },
    };
    /** @param {string[]} argv @param {Record<string, string>} [env] */
    const hitld = async (argv, env = { HITLD_ROLE: 'chief-of-staff' }) => {
      let out = '';
      const exit = await main(argv, {
        out: (s) => (out += s),
        err: () => {},
        cwd: c.root,
        env: { ...c.env, ...env },
        github: () => gh,
      });
      return { exit, result: JSON.parse(out) };
    };
    recordStatusLine(STATUS_INPUT(c.root), { cwd: c.root, env: c.env });
    assert.equal((await hitld(['run', 'start'], {})).exit, 0);
    const start = await hitld(['dispatch', 'start', 'W-1'], {});
    assert.equal(start.exit, 0, JSON.stringify(start.result));
    const branch = start.result.branch;
    /** @param {string} name @param {Record<string, string>} files */
    const push = (name, files) => {
      git(c.root, 'switch', '-q', '-C', name, 'main');
      put(c.root, files);
      git(c.root, 'add', '-A');
      git(c.root, 'commit', '-q', '--no-verify', '-m', name);
      git(c.root, 'push', '-q', '-f', 'origin', name);
      git(c.root, 'switch', '-q', 'main');
      return github.createPull({ head: name, base: 'main', title: name, body: '' }).number;
    };
    const own = push(branch, {
      'work/items/W-1-add-numbers.md': item({
        id: 'W-1',
        title: 'Add numbers',
        kind: 'work',
        state: 'done',
        touches: ['src/calc.js'],
        claimed_by: start.result.dispatch,
      }),
    });
    const other = push('tracker/other', {
      'work/items/W-2-another-thing.md': item({
        id: 'W-2',
        title: 'Rewritten',
        kind: 'work',
        state: 'planned',
        touches: ['src/other.js'],
      }),
    });

    // The executor guard is checked first; a --role does not stand in for the session's role.
    const executor = await hitld(['merge', '--tracker-only', String(other)], {
      HITLD_ROLE: 'executor',
      HITLD_DISPATCH: start.result.dispatch,
    });
    assert.equal(executor.result.error, 'not-permitted');
    assert.match(executor.result.message, /runs for a dispatch/);
    const flagged = await hitld(
      ['merge', '--tracker-only', String(other), '--role', 'chief-of-staff'],
      { HITLD_ROLE: 'executor' },
    );
    assert.equal(flagged.result.error, 'not-permitted', JSON.stringify(flagged.result));
    const mismatch = await hitld(
      ['merge', '--tracker-only', String(other), '--role', 'chief-of-staff'],
      { HITLD_ROLE: 'orchestrator' },
    );
    assert.equal(mismatch.result.error, 'not-permitted');
    // An orchestrator, or a session that names no role, may not: the right is the chief of staff's.
    for (const env of /** @type {Record<string, string>[]} */ ([
      { HITLD_ROLE: 'orchestrator' },
      {},
    ])) {
      const r = await hitld(['merge', '--tracker-only', String(other)], env);
      assert.equal(r.result.error, 'not-permitted', JSON.stringify(r.result));
      assert.match(r.result.message, /the chief of staff's right/);
    }
    const byFlag = await hitld(
      ['merge', '--tracker-only', String(other), '--role', 'chief-of-staff'],
      {},
    );
    assert.notEqual(byFlag.result.error, 'not-permitted');

    // A bare --signoff is no yes of the owner's: refused, nothing merged.
    const bare = await hitld(['merge', '--tracker-only', String(other), '--signoff', OWNER]);
    assert.equal(bare.result.error, 'usage', JSON.stringify(bare.result));
    // The dispatch's branch is the queue's.
    const dispatchBranch = await hitld(['merge', '--tracker-only', String(own)]);
    assert.equal(dispatchBranch.result.error, 'dispatch-branch', JSON.stringify(dispatchBranch));
    assert.equal(github.merges.length, 0);

    // A choice recorded with the rights flow's own writer, published on an item-less branch.
    const q = {
      title: 'Ship it this week?',
      question: 'Ship it this week?',
      context: 'The owner chose in conversation.',
      options: [
        { label: 'Yes', what_happens: 'it ships' },
        { label: 'No', what_happens: 'it waits' },
      ],
      recommendation: { option: 'A', why: 'It is ready.' },
      triggers: [{ basis: 'novelty', reason: 'no rule covers it' }],
      item_kind: 'work',
      classification: 'public',
      parent: 'W-20',
    };
    const filed = await hitld(
      ['rights', 'record', '--question', JSON.stringify(q), '--answer', 'A', '--via', 'chat'],
      {},
    );
    assert.equal(filed.exit, 0, JSON.stringify(filed.result));
    const decided = String(filed.result.decision);
    git(c.root, 'switch', '-q', '-c', 'tracker/choice', 'main');
    git(c.root, 'add', '-A');
    git(c.root, 'commit', '-q', '--no-verify', '-m', `Publish ${decided}`);
    git(c.root, 'push', '-q', 'origin', 'tracker/choice');
    git(c.root, 'switch', '-q', 'main');
    const choice = github.createPull({
      head: 'tracker/choice',
      base: 'main',
      title: 'choice',
      body: '',
    }).number;
    // No sign-off of the owner's is known yet: put to the owner.
    const first = await hitld(['merge', '--tracker-only', String(choice)]);
    assert.equal(first.result.error, 'no-signoff', JSON.stringify(first.result));

    const waits = await hitld(['merge', '--tracker-only', `#${other}`]);
    assert.equal(waits.result.error, 'waits-for-owner', JSON.stringify(waits.result));
    assert.deepEqual(
      waits.result.findings.map((/** @type {any} */ f) => f.item),
      ['W-2'],
    );
    // The owner's own yes, recorded for that head.
    const head = git(remote, 'rev-parse', 'tracker/other');
    const approved = await hitld([
      'merge',
      'approve',
      '--only',
      'tracker/other',
      '--head',
      head,
      '--signoff',
      OWNER,
    ]);
    assert.equal(approved.exit, 0, JSON.stringify(approved.result));
    // A pass of the queue with nothing waiting keeps it: the branch is not the queue's.
    const pass = await hitld(['merge'], {});
    assert.equal(pass.exit, 0, JSON.stringify(pass.result));
    assert.ok(readPullState(store).approved_ahead?.['tracker/other']);

    // Another session writes the queue's state while the merge runs: through the short lock,
    // which the merge does not hold across GitHub's merge, so it does not wait; its write stays.
    meanwhile = () => {
      updatePullState(
        store,
        (s) => {
          s.approved_ahead = {
            ...s.approved_ahead,
            'tracker/later': {
              number: 99,
              head: 'f'.repeat(40),
              signed_off_by: OWNER,
              at: AT,
              by: 'chief-of-staff',
            },
          };
        },
        { timeoutMs: 1000 },
      );
    };
    const yes = await hitld(['merge', '--tracker-only', String(other)]);
    meanwhile = () => {};
    assert.equal(yes.exit, 0, JSON.stringify(yes.result));
    assert.equal(yes.result.merged.approved_by_owner, true);
    assert.match(git(remote, 'log', '-1', '--format=%B', 'main'), /^Signed-off-by: Owner/m);
    const after = readPullState(store);
    assert.equal(after.approved_ahead?.['tracker/other'], undefined);
    assert.ok(after.approved_ahead?.['tracker/later']);
    const events = readLedger(store).events;
    assert.equal(
      events.filter(
        (e) => e.event === 'merge-approved' && (e.branches ?? []).includes('tracker/other'),
      ).length,
      1,
    );
    // It set no item done: no item to record merged, and the trust record has the merge.
    assert.equal(
      events.filter((e) => e.event === 'merged' && e.branch === 'tracker/other').length,
      0,
    );
    assert.ok(
      readTrustEvents(store).some((e) => e.kind === 'merge-approval' && e.subject === `#${other}`),
    );
    // The used approval does not merge a new head on that branch, in a new pull request.
    git(c.root, 'fetch', '-q', 'origin');
    git(c.root, 'merge', '-q', '--ff-only', 'origin/main');
    const again = push('tracker/other', {
      'work/items/W-2-another-thing.md': item({
        id: 'W-2',
        title: 'Rewritten again',
        kind: 'work',
        state: 'planned',
        touches: ['src/other.js'],
      }),
    });
    assert.equal(
      (await hitld(['merge', '--tracker-only', String(again)])).result.error,
      'waits-for-owner',
    );

    // That yes recorded the owner's sign-off, so the recorded choice now merges under the
    // delegation: the file the rights flow wrote is the one it writes again.
    const delegated = await hitld(['merge', '--tracker-only', String(choice)]);
    assert.equal(delegated.exit, 0, JSON.stringify(delegated.result));
    assert.equal(delegated.result.merged.delegated_by, 'W-159');
    assert.match(git(remote, 'log', '-1', '--format=%B', 'main'), /^Delegated-by: W-159$/m);

    // A dispatch queued to merge an item from its own branch: a publish branch the owner approved
    // sets that item done, and another no dispatch holds. The merge records the second merged,
    // and not the first: its own branch has not merged, so it stays awaiting merge (HITLD-1126).
    appendEvent(store, {
      event: 'verified',
      item: 'W-3',
      result: 'pass',
      branch: 'old/W-3',
      at: new Date().toISOString(),
    });
    assert.ok(awaitingMerge(readLedger(store).events).some((w) => w.item === 'W-3'));
    // A third, W-5, whose dispatch reported on its own branch and is not verified yet: in flight
    // no more and not queued, its branch is still its own, so it is not recorded merged either.
    appendEvent(store, {
      event: 'dispatched',
      dispatch: 'D-901',
      item: 'W-5',
      branch: 'old/W-5',
      at: new Date().toISOString(),
    });
    appendEvent(store, {
      event: 'reported',
      dispatch: 'D-901',
      item: 'W-5',
      at: new Date().toISOString(),
    });
    git(c.root, 'fetch', '-q', 'origin');
    git(c.root, 'merge', '-q', '--ff-only', 'origin/main');
    const closing = push('tracker/close', {
      'work/items/W-3-after-one.md': item({
        id: 'W-3',
        title: 'After one',
        kind: 'work',
        state: 'done',
        needs: ['W-1'],
        touches: ['src/calc.js'],
      }),
      'work/items/W-4-by-hand.md': item({
        id: 'W-4',
        title: 'By hand',
        kind: 'work',
        state: 'done',
        touches: ['src/other.js'],
      }),
      'work/items/W-5-reported.md': item({
        id: 'W-5',
        title: 'Reported',
        kind: 'work',
        state: 'done',
        touches: ['src/other.js'],
      }),
    });
    const closeHead = git(remote, 'rev-parse', 'tracker/close');
    const ok = await hitld([
      'merge',
      'approve',
      '--only',
      'tracker/close',
      '--head',
      closeHead,
      '--signoff',
      OWNER,
    ]);
    assert.equal(ok.exit, 0, JSON.stringify(ok.result));
    const closed = await hitld(['merge', '--tracker-only', String(closing)]);
    assert.equal(closed.exit, 0, JSON.stringify(closed.result));
    assert.deepEqual(closed.result.merged.closed, ['W-3', 'W-4', 'W-5']);
    assert.deepEqual(closed.result.not_recorded, [
      { item: 'W-3', branches: ['old/W-3'] },
      { item: 'W-5', branches: ['old/W-5'] },
    ]);
    const later = readLedger(store).events;
    assert.equal(later.filter((e) => e.event === 'merged' && e.item === 'W-3').length, 0);
    assert.equal(later.filter((e) => e.event === 'merged' && e.item === 'W-5').length, 0);
    assert.ok(awaitingMerge(later).some((w) => w.item === 'W-3' && w.branch === 'old/W-3'));
    assert.ok(
      later.some((e) => e.event === 'merged' && e.item === 'W-4' && e.branch === 'tracker/close'),
    );
    // The trust record keeps the merge: W-4 by name, W-3's part under the pull request.
    const trust = readTrustEvents(store).filter((e) => e.kind === 'merge-approval');
    assert.ok(trust.some((e) => e.subject === 'W-4'));
    assert.ok(!trust.some((e) => e.subject === 'W-3'));
    assert.ok(trust.some((e) => e.subject === `#${closing}`));
  } finally {
    rmSync(c.base, { recursive: true, force: true });
  }
});
