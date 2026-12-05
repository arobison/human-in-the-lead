// Owner merge mode (design parts 14.2 and 6.6): finished branches wait for the owner, but only
// after the queue has checked them. The steps:
//
//   1. route     a branch that changes nothing under merge.owner_paths or merge.owner_areas goes
//                through the queue as in queue mode; the rest wait for the owner (all of them
//                when both settings are empty). owner_paths is read in order, the last glob a
//                file matches deciding, and a glob that starts with "!" takes the files it
//                matches back out: ["**", "!work/**"] holds everything but the tracker. An
//                entry that names a folder ("core/" or "core") holds everything under it. A
//                branch its paths let through still waits when its tracker changes are not ones a
//                merge without the owner may carry: a decision answer the rights flow did not
//                record, or anything beyond the branch's own item, its recorded answers and its
//                recorded choices (answers.mjs, as a pull request and the tracker-only merge check
//                them, HITLD-1127); one that promotes an item out of proposed is sent back
//   2. check     the queue rebases the owner's branches, runs the commit guard, the fast checks,
//                the scanners and the full suite, and holds the tested commit (queue.mjs, hold);
//                a branch that fails is sent back and never shown
//   3. present   the green branches, each with evidence the executor did not write: the checks
//                passed, the files changed against touches, sensitive paths hit, the
//                public-surface delta and the deviations found; a directed read only where a
//                trigger of design 6.6 fires; and one question for the batch
//   4. approve   the owner's answer: all, or a list, recorded as a merge-approved ledger event
//                bound to the presentation (by the session the owner said it in, which may be the
//                chief of staff's) and applied by the session holding the lease. All, with main
//                unmoved, moves main to the tested commit; a list is checked again on its own,
//                since its stack differs
//   5. record    each approval is a trust event (latency, approved as presented or not), and a
//                later revert another; after a run of clean merges in an area, the queue is
//                proposed there, and the owner decides

import { spawnSync } from 'node:child_process';
import { allWithin, globsOverlap, inlineGlobs, sample } from '../dispatch/item.mjs';
import { builtinProfiles, resolveProfiles } from '../ecosystems/profiles.mjs';
import { matchesAny } from '../precedent/glob.mjs';
import { diffSurface, emptySurface } from '../release/delta.mjs';
import { schemaFields } from '../release/surface.mjs';
import { UNASSIGNED } from '../rights/trust.mjs';
import { delegatedTrackerScope, unverifiedAnswers } from './answers.mjs';
import { advanceTo, runMergeQueue } from './queue.mjs';

/**
 * @typedef {{ item: string, branch: string | null }} Waiting
 * @typedef {{ item: string, branch: string | null, result: string | null, fast_check: string, waiting_since: string | null, waited_ms: number | null }} OwnerWaiting
 * @typedef {import('./queue.mjs').Entry} Entry
 * @typedef {import('./queue.mjs').Settings} Settings
 * @typedef {import('./queue.mjs').Tested} Tested
 * @typedef {import('./queue.mjs').Exec} Exec
 * @typedef {Awaited<ReturnType<typeof runMergeQueue>>} QueueResult
 * @typedef {import('./security.mjs').SecurityGate} SecurityGate
 * @typedef {import('../tracker/files/releases.mjs').DeltaEntry} DeltaEntry
 * @typedef {Record<string, any>} Policy
 * @typedef {import('../ecosystems/profiles.mjs').Profile} Profile
 *
 * @typedef {{ trigger: string, read: string, files: string[], diff: string, question: string }} DirectedRead
 *
 * @typedef {object} Evidence what the owner is shown for one green branch
 * @property {string} item
 * @property {string} branch
 * @property {string} branch_sha the branch tip that was checked
 * @property {string} commit the branch rebased, as tested
 * @property {string} parent what it was rebased onto
 * @property {string[]} areas the areas of the files it changes
 * @property {{ classification: 'passed', fast_checks: string[], scanners: string[], suite: string[] }} checks
 *   what passed, by command or scanner name
 * @property {string[]} changed the files the rebased branch changes
 * @property {string[] | null} outside_touches changed files no `touches` glob covers (tracker
 *   edits and generated files aside); null when the item has no touches
 * @property {string[]} sensitive changed files under dispatch.sensitive_globs
 * @property {{ files: string[], schema_changes: DeltaEntry[] }} public_surface
 * @property {string[]} deviations what the system found that the brief did not ask for
 * @property {DirectedRead[]} reads
 * @property {string} [dispatch]
 * @property {string[]} [closed] the items the branch's `Closes:` trailers close in the same merge
 * @property {{ decision: string, path: string, why: string }[]} [answer_unverified] the decision
 *   answers it changes that no recorded answer matches: why it waits, when its paths alone would
 *   not have held it (HITLD-1127)
 * @property {import('./answers.mjs').ScopeFinding[]} [outside_claim] the tracker changes it makes
 *   beyond its own item, its recorded answers and its recorded choices: why it waits, as above
 *
 * @typedef {object} TrackerRecords what the rights flow recorded, which the tracker check of a
 *   branch its paths do not hold reads (answers.mjs, HITLD-1127). Without them nothing is
 *   recorded: every changed answer and every added decision waits for the owner
 * @property {Record<string, any>[]} [answers] recordedAnswers: the ledger's effective events and
 *   each precedent's application
 * @property {(id: string) => import('../rights/flow.mjs').AskedRecord | null} [asked] a decision's
 *   ask record, when the ledger records it asked
 * @property {import('../tracker/files/config.mjs').Layout | null} [layout] the tracker's layout,
 *   which an added decision's file is written again with
 *
 * @typedef {{ answer_unverified: { decision: string, path: string, why: string }[],
 *   outside_claim: import('./answers.mjs').ScopeFinding[] }} TrackerHeld why the tracker check
 *   holds a branch for the owner
 *
 * @typedef {object} Presentation the batch put to the owner, kept at PRESENTED_KEY
 * @property {1} schema_version
 * @property {string} at
 * @property {string} base main when the batch was checked
 * @property {string} commit the held, tested commit holding every branch below
 * @property {string} question
 * @property {Evidence[]} branches
 *
 * @typedef {{ area: string, clean_run: number, approvals: number, change: Record<string, unknown>, question: string }} Proposal
 * @typedef {{ approvals: number, as_presented: number, reverted: number, median_latency_ms: number | null, clean_run: number,
 *   delegated: number, delegated_reverted: number, delegated_approvals?: number }} AreaApprovals
 *   delegated: merges made without asking under the owner's delegation
 *   (merge.pull_request.delegated_by); delegated_approvals: approvals the chief of staff gave under
 *   it (HITLD-872), which count in neither approvals, the latency nor the clean run (HITLD-1096); a
 *   revert of either resets the clean run
 */

/** The private store key of the batch last put to the owner. */
export const PRESENTED_KEY = 'merge/presented.json';
/** The private store key of the queue proposals made, by area: the approvals count at the time. */
export const PROPOSED_KEY = 'merge/proposed.json';

/** @param {string} cwd @param {string[]} args */
function git(cwd, args) {
  const r = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  return { ok: r.status === 0, out: (r.stdout ?? '').trim() };
}

/** The commit a branch points at, or null. @param {string} repoRoot @param {string} branch */
export function branchTip(repoRoot, branch) {
  const r = git(repoRoot, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]);
  return r.ok ? r.out : null;
}

/**
 * Every branch's tip from one `git for-each-ref`, to check several branches without a process
 * each. A branch that is not there has no tip (null), as with branchTip.
 * @param {string} repoRoot @returns {(branch: string) => string | null}
 */
export function branchTips(repoRoot) {
  const r = git(repoRoot, ['for-each-ref', '--format=%(objectname) %(refname)', 'refs/heads/']);
  /** @type {Map<string, string>} */
  const tips = new Map();
  for (const line of r.out.split('\n')) {
    const at = line.indexOf(' refs/heads/');
    if (at > 0) tips.set(line.slice(at + ' refs/heads/'.length), line.slice(0, at));
  }
  return (branch) => (r.ok ? (tips.get(branch) ?? null) : branchTip(repoRoot, branch));
}

/** The most output a file listing may have: one larger fails, and a branch it lists waits. */
const LISTING_MAX_BYTES = 256 * 1024 * 1024;

/**
 * The files `git diff` lists for these revisions: a rename or a copy as both of its paths, as the
 * pull-request queue reads them (changedFiles), so a file moved out of the tracker or an owner path
 * still counts where it came from; each name as git stores it, never quoted. Null when git fails,
 * is stopped, or lists more than LISTING_MAX_BYTES: a list that may be short is never returned.
 * @param {string} repoRoot @param {string[]} revs @returns {string[] | null}
 */
function diffPaths(repoRoot, revs) {
  // Not through git(), which trims: a name may start with a space.
  const r = spawnSync('git', ['diff', '--name-only', '--no-renames', '-z', ...revs], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: LISTING_MAX_BYTES,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  if (r.error || r.status !== 0 || r.signal) return null;
  return (r.stdout ?? '').split('\0').filter(Boolean);
}

/**
 * The files a branch changes since it left main (a three-dot diff), as diffPaths lists them; null
 * when they cannot be read in full, or there is no merge base to diff from.
 * @param {string} repoRoot @param {string} main @param {string} branch @returns {string[] | null}
 */
export function changedOnBranch(repoRoot, main, branch) {
  return diffPaths(repoRoot, [`refs/heads/${main}...refs/heads/${branch}`]);
}

/**
 * The areas files fall in, from policy.rights.areas; a file in none counts as "unassigned".
 * @param {string[]} files @param {Policy} policy @returns {string[]}
 */
export function areasOf(files, policy) {
  /** @type {Set<string>} */
  const out = new Set();
  const areas = /** @type {{ name: string, paths?: string[] }[]} */ (policy.rights?.areas ?? []);
  for (const f of files) {
    const hit = areas.filter((a) => matchesAny(a.paths ?? [], f));
    if (!hit.length) out.add(UNASSIGNED);
    for (const a of hit) out.add(a.name);
  }
  return [...out].sort();
}

/** @param {Policy} policy @returns {string[]} */
const ownerPaths = (policy) => policy.merge?.owner_paths ?? [];
/** @param {Policy} policy @returns {string[]} */
const ownerAreas = (policy) => policy.merge?.owner_areas ?? [];

/**
 * Whether owner mode covers every path: merge.owner_paths and merge.owner_areas both empty.
 * @param {Policy} policy
 */
const everywhere = (policy) => !ownerPaths(policy).length && !ownerAreas(policy).length;

/**
 * The globs one merge.owner_paths entry (without its "!") stands for (HITLD-1053). An entry that
 * ends in "/" names folders and covers everything under them: "core/" is "core/**". An entry with
 * no glob character names a file or a folder and covers it and everything under it: "core" is
 * "core" and "core/**". Any other entry is a glob, read as written: "work/*" holds the files
 * directly in work/ and nothing deeper.
 * @param {string} entry @returns {string[]}
 */
export function ownerPathGlobs(entry) {
  const base = entry.replace(/\/+$/, '');
  if (!base) return [entry];
  if (base !== entry) return [`${base}/**`];
  return /[*?]/.test(entry) ? [entry] : [entry, `${entry}/**`];
}

/**
 * Whether a file is under merge.owner_paths: read in order, the last entry that matches it
 * decides, and an entry that starts with "!" takes the files it matches back out. An entry names a
 * glob, or a folder that covers everything under it (ownerPathGlobs). A file no entry matches is
 * not under them.
 * @param {string} file @param {string[]} globs
 */
export function underOwnerPaths(file, globs) {
  let under = false;
  for (const g of globs) {
    const out = g.startsWith('!');
    if (matchesAny(ownerPathGlobs(out ? g.slice(1) : g), file)) under = !out;
  }
  return under;
}

/**
 * The merge.owner_paths entries that match no file of the repository (HITLD-1053): a mistyped
 * entry holds nothing for the owner and says nothing, so `hitld check policy` names each, with
 * what to write instead. An entry that takes files out ("!") is named too, since it takes out
 * nothing. Each file is tested as underOwnerPaths reads the entry.
 * @param {string[]} entries @param {readonly string[]} files the repository's files
 * @returns {{ entry: string, message: string }[]}
 */
export function unmatchedOwnerPaths(entries, files) {
  /** @type {{ entry: string, message: string }[]} */
  const out = [];
  for (const entry of entries) {
    const bare = entry.startsWith('!') ? entry.slice(1) : entry;
    const globs = ownerPathGlobs(bare);
    if (files.some((f) => matchesAny(globs, f))) continue;
    out.push({
      entry,
      message: `merge.owner_paths entry ${JSON.stringify(entry)} matches no file in the repository, so it ${entry.startsWith('!') ? 'takes nothing out' : 'holds nothing for the owner'}; ${insteadOf(bare, files)}`,
    });
  }
  return out;
}

/**
 * What to write in place of an owner_paths entry that matches nothing: the folder form of a glob
 * whose folder holds files only deeper down, the spelling of a path that differs only in case, or
 * else the forms an entry takes.
 * @param {string} bare the entry without its "!" @param {readonly string[]} files
 */
function insteadOf(bare, files) {
  const forms =
    'write a path that exists: a folder as "dir/" (everything under it), a file as "dir/file", or a glob such as "dir/**"';
  const folder = /^(.*?)\/\*$/.exec(bare.replace(/\/+$/, ''));
  if (folder && !/[*?]/.test(folder[1]) && files.some((f) => f.startsWith(`${folder[1]}/`))) {
    return `"*" holds only the files directly in ${folder[1]}/; write "${folder[1]}/" to hold everything under it`;
  }
  const lower = bare.replace(/\/+$/, '').toLowerCase();
  if (lower && !/[*?]/.test(lower)) {
    for (const f of files) {
      const l = f.toLowerCase();
      if (l === lower || l.startsWith(`${lower}/`)) {
        const spelled = f.slice(0, lower.length);
        return `paths are case-sensitive: the repository spells it ${JSON.stringify(spelled)}`;
      }
    }
  }
  return forms;
}

/**
 * Whether a branch that changes these files waits for the owner (step 1). Every branch does when
 * merge.owner_paths and merge.owner_areas are both empty; otherwise one that changes a file under
 * owner_paths (underOwnerPaths), or in an area named in owner_areas ("unassigned" for files in no
 * area).
 * @param {string[]} files @param {Policy} policy
 */
export function waitsForOwner(files, policy) {
  if (everywhere(policy)) return true;
  if (files.some((f) => underOwnerPaths(f, ownerPaths(policy)))) return true;
  const named = ownerAreas(policy);
  return areasOf(files, policy).some((a) => named.includes(a));
}

/**
 * Step 1 in owner mode: which waiting branches wait for the owner, which go through the queue, and
 * which are sent back. A branch waits for the owner when its paths say so (waitsForOwner). One its
 * paths let through gets the tracker check a pull request gets before it merges without the owner
 * (pull-request.mjs), the one the tracker-only merge runs too (HITLD-1127): from the diff between
 * its merge base with main and its tip, each decision answer it changes must be one the rights
 * flow recorded (unverifiedAnswers), and in the tracker it may change only its own item by the
 * claim and close flow, a decision on main only by its recorded answer, and add a decision only as
 * the file the rights flow writes from its ask record and its recorded answer
 * (delegatedTrackerScope). One that does not hold waits for the owner, with why; one that promotes
 * an item out of proposed is sent back, as the pull-request queue sends it back. One whose tip or
 * merge base cannot be read waits for the owner. One that holds goes to the queue pinned to the
 * tip that was checked (Entry commit). Every file list is read here, from the merge base to that
 * tip, never taken from a caller who read it earlier; one that cannot be read in full waits for the
 * owner. Wherever the check cannot be completed, the branch waits for the owner, never the queue.
 * @param {{ repoRoot: string, main: string, entries: Entry[], policy: Policy, workDir?: string,
 *   records?: TrackerRecords }} o
 * @returns {{ toOwner: Entry[], toQueue: Entry[], refused: import('./queue.mjs').Rejected[],
 *   held: Map<string, TrackerHeld> }} held: by branch, why the tracker check holds it
 */
export function routeToOwner(o) {
  /** @type {Entry[]} */
  const toOwner = [];
  /** @type {Entry[]} */
  const toQueue = [];
  /** @type {import('./queue.mjs').Rejected[]} */
  const refused = [];
  /** @type {Map<string, TrackerHeld>} */
  const held = new Map();
  const events = o.records?.answers ?? [];
  /** A branch the check cannot be completed on waits for the owner. @param {Entry} e @param {string} why */
  const unchecked = (e, why) => {
    held.set(e.branch, {
      answer_unverified: [],
      outside_claim: [{ path: '', item: null, why }],
    });
    toOwner.push(e);
  };
  for (const e of o.entries) {
    const head = branchTip(o.repoRoot, e.branch);
    const base = head ? git(o.repoRoot, ['merge-base', `refs/heads/${o.main}`, head]) : null;
    // A branch whose tip or merge base cannot be read cannot be checked (a branch with no history
    // in common with main has no merge base): it waits for the owner, never the queue, whose
    // rebase would replay it onto main.
    if (!head || !base?.ok) {
      unchecked(
        e,
        head
          ? `${e.branch} shares no history with ${o.main}, so its changes cannot be checked`
          : `${e.branch} cannot be read, so its changes cannot be checked`,
      );
      continue;
    }
    // The files of exactly the tip checked and pinned below, read now.
    const changed = diffPaths(o.repoRoot, [base.out, head]);
    if (changed === null) {
      unchecked(
        e,
        `the files ${e.branch} changes cannot be read in full, so they cannot be checked`,
      );
      continue;
    }
    if (waitsForOwner(changed, o.policy)) {
      toOwner.push(e);
      continue;
    }
    const diff = { dir: o.repoRoot, base: base.out, head, paths: changed };
    const unverified = unverifiedAnswers({ ...diff, events });
    const scope = delegatedTrackerScope({
      ...diff,
      workDir: o.workDir ?? 'work',
      claimed: e.item,
      dispatch: e.dispatch ?? null,
      unverified: unverified.map((x) => x.path),
      events,
      layout: o.records?.layout ?? null,
      ...(o.records?.asked ? { asked: o.records.asked } : {}),
    });
    if (scope.refused.length) {
      const why = scope.refused.map((x) => x.why);
      refused.push({
        item: e.item,
        branch: e.branch,
        reason: 'owner_state',
        files: scope.refused.map((x) => x.path),
        output: why.join('\n'),
        ...(e.dispatch ? { dispatch: e.dispatch } : {}),
        message: `Your branch makes a change in the tracker that only the owner's decision makes: ${why.join('; ')}. Take it out of the branch; if the item should be promoted, say so under questions.`,
      });
      continue;
    }
    if (unverified.length || scope.waits.length) {
      held.set(e.branch, { answer_unverified: unverified, outside_claim: scope.waits });
      toOwner.push(e);
      continue;
    }
    // The tip checked is the only one the queue merges: a branch that moved since is sent back.
    toQueue.push({ ...e, commit: head });
  }
  return { toOwner, toQueue, refused, held };
}

/**
 * The file names of the new-dependency trigger of design 6.6: a change to a file of one of these
 * names, in any folder, fires it. They are the manifests and lockfiles of every ecosystem profile,
 * the built-in ones and the project's own in policy.json `ecosystems.profiles` (HITLD-921), so the
 * trigger keeps no list of its own: pnpm's workspace manifest and lockfile, for one, come from the
 * pnpm profile. Every profile counts, not only those `ecosystems.use` maps to a path, since a
 * project that names no profile still has dependencies.
 * @param {Policy} policy @param {Map<string, Profile>} [base] the built-in profiles
 * @returns {Set<string>}
 */
export function dependencyFileNames(policy, base = builtinProfiles()) {
  const names = new Set();
  for (const p of resolveProfiles(policy.ecosystems, base).values()) {
    for (const n of [...p.manifests, ...p.lockfiles]) names.add(n);
  }
  return names;
}

/** @param {string} repoRoot @param {string} commit @param {string} path @returns {any} */
function jsonAt(repoRoot, commit, path) {
  const r = git(repoRoot, ['show', `${commit}:${path}`]);
  if (!r.ok) return null;
  try {
    const s = JSON.parse(r.out);
    return s && typeof s === 'object' && !Array.isArray(s) ? s : null;
  } catch {
    return null;
  }
}

/**
 * The public-surface delta of one tested branch: the changed files under merge.public_globs, and,
 * for the JSON schemas among them, the fields added, removed or changed (release/delta.mjs). Read
 * from git as data: nothing on the branch runs.
 * @param {string} repoRoot @param {Tested} t @param {string[]} globs
 */
function publicSurface(repoRoot, t, globs) {
  const files = t.changed.filter((f) => matchesAny(globs, f));
  /** @type {DeltaEntry[]} */
  const schemaChanges = [];
  for (const f of files.filter((x) => x.endsWith('.json'))) {
    const before = emptySurface();
    const after = emptySurface();
    const a = jsonAt(repoRoot, t.parent, f);
    const b = jsonAt(repoRoot, t.commit, f);
    if (a) before.schemas[f] = { version: null, fields: schemaFields(a) };
    if (b) after.schemas[f] = { version: null, fields: schemaFields(b) };
    schemaChanges.push(...diffSurface(before, after));
  }
  return { files, schema_changes: schemaChanges };
}

/**
 * The evidence for one green branch (step 3), from the queue's own record of it and from git:
 * none of it comes from the executor's report.
 * @param {{ repoRoot: string, tested: Tested, branchSha: string, touches?: string[],
 *   reportedCommit?: string | null, settings: Settings, scanners?: string[], policy: Policy }} o
 * @returns {Evidence}
 */
export function evidenceFor(o) {
  const t = o.tested;
  const p = o.policy;
  // Tracker edits (the tracker's own folder included) and generated files are expected on any
  // branch.
  const expected = [
    ...inlineGlobs(p, o.settings.workDir),
    ...o.settings.generated.flatMap((g) => g.globs),
  ];
  const touches = o.touches ?? [];
  const outside = touches.length
    ? t.changed.filter((f) => !matchesAny(touches, f) && !matchesAny(expected, f))
    : null;
  const sensitive = t.changed.filter((f) => matchesAny(p.dispatch?.sensitive_globs ?? [], f));
  const surface = publicSurface(o.repoRoot, t, p.merge?.public_globs ?? []);
  const dependencyNames = dependencyFileNames(p);
  const manifests = t.changed.filter((f) => dependencyNames.has(f.split('/').at(-1) ?? ''));
  const areas = areasOf(t.changed, p);
  /** @type {string[]} */
  const deviations = [];
  if (outside?.length) {
    deviations.push(`changes files outside its touches: ${outside.join(', ')}`);
  }
  if (!touches.length) deviations.push('the item declares no touches to compare with');
  if (o.reportedCommit && !o.branchSha.startsWith(o.reportedCommit)) {
    deviations.push(
      `the branch tip ${o.branchSha.slice(0, 12)} is not the commit the report named (${o.reportedCommit.slice(0, 12)})`,
    );
  }
  /** @param {string[]} files */
  const diff = (files) =>
    `git diff ${t.parent.slice(0, 12)} ${t.commit.slice(0, 12)} -- ${files.join(' ')}`;
  /** @type {DirectedRead[]} */
  const reads = [];
  /** @param {string} trigger @param {string} read @param {string[]} files @param {string} question */
  const read = (trigger, read, files, question) =>
    reads.push({ trigger, read, files, diff: diff(files), question });
  if (sensitive.length) {
    read(
      'security-sensitive paths',
      'the changed region',
      sensitive,
      'Does this widen what anything can access?',
    );
  }
  if (surface.files.length) {
    read(
      'public surface change',
      'the public signatures and docs, not the implementation',
      surface.files,
      'Is this the commitment we want?',
    );
  }
  if (manifests.length) {
    read(
      'new dependency',
      "the manifest change and the package's provenance",
      manifests,
      'Do we accept this dependency?',
    );
  }
  const ui = areas.filter((a) => (p.dispatch?.owner_review_areas ?? []).includes(a));
  if (ui.length) {
    read(
      'owner-reviewed UI work',
      'the running UI, not the code',
      t.changed.filter((f) => areasOf([f], p).some((a) => ui.includes(a))),
      'Is this what you want people to see?',
    );
  }
  return {
    item: t.item,
    branch: t.branch,
    branch_sha: o.branchSha,
    commit: t.commit,
    parent: t.parent,
    areas,
    checks: {
      classification: 'passed',
      fast_checks: [...o.settings.fastChecks],
      scanners: [...(o.scanners ?? [])],
      suite: [...o.settings.fullSuite],
    },
    changed: t.changed,
    outside_touches: outside,
    sensitive,
    public_surface: surface,
    deviations,
    reads,
    ...(t.dispatch ? { dispatch: t.dispatch } : {}),
    ...(t.closed?.length ? { closed: t.closed } : {}),
  };
}

/** The one question for a batch (step 3). @param {number} n */
export const batchQuestion = (n) =>
  n === 1 ? 'Merge it? yes, or no' : `Merge all ${n}? yes, or list the ones to merge`;

/**
 * Steps 1 to 3: route the waiting branches, merge those outside the owner's paths through the
 * queue, and check the rest without moving main. Only the branches that pass are presented.
 * Step 1 is routeToOwner: a branch its paths let through still waits when its tracker changes do
 * not hold, and one that promotes an item out of proposed is sent back (`refused`, a result with
 * only those rejections, recorded as the queue's are; null when there are none).
 * @param {{ repoRoot: string, entries: Entry[], settings: Settings, policy: Policy,
 *   exec?: Exec, security?: SecurityGate, scanners?: string[],
 *   regenerateViews?: (dir: string) => void, events?: Record<string, any>[], now?: () => Date,
 *   records?: TrackerRecords }} o `records`: what the rights flow recorded, for the tracker check
 * @returns {Promise<{ refused: QueueResult | null, queued: QueueResult | null, checked: QueueResult | null, presentation: Presentation | null }>}
 */
export async function presentToOwner(o) {
  const main = o.settings.mainBranch;
  const now = o.now ?? (() => new Date());
  const route = routeToOwner({
    repoRoot: o.repoRoot,
    main,
    entries: o.entries,
    policy: o.policy,
    ...(o.settings.workDir ? { workDir: o.settings.workDir } : {}),
    ...(o.records ? { records: o.records } : {}),
  });
  const { toOwner, toQueue } = route;
  const refused = route.refused.length ? sentBackOnly(o.repoRoot, main, route.refused) : null;
  const common = {
    repoRoot: o.repoRoot,
    settings: o.settings,
    exec: o.exec,
    security: o.security,
    regenerateViews: o.regenerateViews,
  };
  const queued = toQueue.length ? await runMergeQueue({ ...common, entries: toQueue }) : null;
  if (queued?.incident) {
    return { refused, queued, checked: null, presentation: null };
  }
  const checked = toOwner.length
    ? await runMergeQueue({ ...common, entries: toOwner, hold: true })
    : null;
  const ready = checked && !checked.incident ? checked.ready : null;
  if (!ready) return { refused, queued, checked, presentation: null };
  const byItem = new Map(o.entries.map((e) => [e.item, e]));
  const events = o.events ?? [];
  const tip = branchTips(o.repoRoot);
  const branches = ready.branches.map((t) => {
    const evidence = evidenceFor({
      repoRoot: o.repoRoot,
      tested: t,
      branchSha: tip(t.branch) ?? '',
      touches: byItem.get(t.item)?.touches,
      reportedCommit:
        events.filter((e) => e.event === 'reported' && e.item === t.item).at(-1)?.commit ?? null,
      settings: o.settings,
      scanners: o.scanners,
      policy: o.policy,
    });
    // Why the tracker check holds it, when its paths alone would not have (HITLD-1127).
    const why = route.held.get(t.branch);
    if (why?.answer_unverified.length) evidence.answer_unverified = why.answer_unverified;
    if (why?.outside_claim.length) evidence.outside_claim = why.outside_claim;
    return evidence;
  });
  return {
    refused,
    queued,
    checked,
    presentation: {
      schema_version: 1,
      at: now().toISOString(),
      base: ready.base,
      commit: ready.commit,
      question: batchQuestion(branches.length),
      branches,
    },
  };
}

/**
 * A queue result that only sends branches back, checked by nothing and merging nothing: main
 * stays where it is.
 * @param {string} repoRoot @param {string} main @param {import('./queue.mjs').Rejected[]} rejected
 * @returns {QueueResult}
 */
function sentBackOnly(repoRoot, main, rejected) {
  const at = branchTip(repoRoot, main) ?? '';
  return {
    merged: [],
    rejected,
    flakes: [],
    failures: [],
    excused: [],
    burn_ins: [],
    setup: { runs: [], reused: 0 },
    suite_runs: 0,
    bisection_runs: 0,
    batches: 0,
    main: { before: at, after: at },
    incident: null,
    ready: null,
  };
}

/**
 * Whether a stored presentation still describes what would be checked now: main has not moved,
 * the same branches wait, and none of them has moved since it was checked.
 * @param {Presentation | null} p @param {Entry[]} entries @param {string} repoRoot @param {string} main
 * @returns {p is Presentation}
 */
export function presentationCurrent(p, entries, repoRoot, main) {
  if (!p) return false;
  const tip = branchTips(repoRoot);
  if (tip(main) !== p.base) return false;
  if (entries.length !== p.branches.length) return false;
  return entries.every((e) =>
    p.branches.some(
      (b) => b.item === e.item && b.branch === e.branch && tip(e.branch) === b.branch_sha,
    ),
  );
}

/**
 * The stored presentation; null when there is none or it cannot be read.
 * @param {import('../store/store.mjs').PrivateStore} store @returns {Presentation | null}
 */
export function readPresentation(store) {
  try {
    const p = JSON.parse(store.read(PRESENTED_KEY) ?? 'null');
    return p && p.schema_version === 1 && Array.isArray(p.branches) ? p : null;
  } catch {
    return null;
  }
}

/**
 * The presented branches an approval picks out, checked: `all` is the whole batch; otherwise each
 * name must pick out one presented branch. A branch that moved since it was checked is refused,
 * since the owner was shown other code. Used both when the approval is recorded and when it is
 * applied, so the two cannot disagree.
 * @param {{ repoRoot: string, presentation: Presentation, all?: boolean, names?: string[],
 *   events?: Record<string, any>[] }} o
 * @returns {{ chosen: Evidence[], refused: { unknown: string[], ambiguous: string[], mismatched: string[], moved: string[] } | null }}
 */
export function selectPresented(o) {
  const p = o.presentation;
  const names = o.names ?? [];
  const pick = o.all
    ? { chosen: p.branches, unknown: [], ambiguous: [], mismatched: [] }
    : chooseNamed(p.branches, names, o.events ?? []);
  const unknown = !o.all && !names.length ? ['(none named)'] : pick.unknown;
  const tip = branchTips(o.repoRoot);
  const moved = pick.chosen.filter((b) => tip(b.branch) !== b.branch_sha).map((b) => b.branch);
  const refused =
    unknown.length || pick.ambiguous.length || pick.mismatched.length || moved.length
      ? { unknown, ambiguous: pick.ambiguous, mismatched: pick.mismatched, moved }
      : null;
  return { chosen: pick.chosen, refused };
}

/**
 * The owner's recorded approval of a presentation that has not been applied yet: the last
 * merge-approved ledger event naming this presentation (its time and tested commit). The
 * chief of staff records it from the owner's own message; the session holding the lease applies
 * it with hitld merge. Applying it clears the presentation, so an approval is applied once.
 * @param {Record<string, any>[]} events @param {Presentation | null} p
 * @returns {Record<string, any> | null}
 */
export function recordedApproval(events, p) {
  if (!p) return null;
  return (
    events.findLast(
      (e) => e.event === 'merge-approved' && e.presented_at === p.at && e.commit === p.commit,
    ) ?? null
  );
}

/**
 * Step 4: merge what the owner approved. `all` is the whole batch as presented; otherwise each
 * name must pick out one presented branch. A branch that moved since it was checked is refused:
 * the owner was shown other code. All, with main unmoved, moves main to the held, tested commit
 * and runs no check again. A list, or a moved main, runs the queue again on just the approved
 * branches, so main still moves only to a tested commit.
 * @param {{ repoRoot: string, presentation: Presentation, all?: boolean, names?: string[],
 *   entries: Entry[], settings: Settings, exec?: Exec, security?: SecurityGate,
 *   regenerateViews?: (dir: string) => void, events?: Record<string, any>[] }} o
 * @returns {Promise<{ refused: { unknown: string[], ambiguous: string[], mismatched: string[], moved: string[] } | null,
 *   result: QueueResult | null, as_presented: boolean, rechecked: boolean }>}
 */
export async function approvePresented(o) {
  const p = o.presentation;
  const main = o.settings.mainBranch;
  const pick = selectPresented(o);
  if (pick.refused) {
    return { refused: pick.refused, result: null, as_presented: false, rechecked: false };
  }
  const asPresented = pick.chosen.length === p.branches.length;
  if (asPresented && branchTip(o.repoRoot, main) === p.base) {
    const advanced = advanceTo({
      repoRoot: o.repoRoot,
      mainBranch: main,
      base: p.base,
      commit: p.commit,
      lastBranchCommit: p.branches.at(-1)?.commit ?? p.commit,
      security: o.security,
    });
    if (advanced.ok) {
      return {
        refused: null,
        as_presented: true,
        rechecked: false,
        result: {
          merged: p.branches.map((b) => ({
            item: b.item,
            branch: b.branch,
            commit: b.commit,
            ...(b.dispatch ? { dispatch: b.dispatch } : {}),
            ...(b.closed?.length ? { closed: b.closed } : {}),
          })),
          rejected: [],
          flakes: [],
          failures: [],
          excused: [],
          burn_ins: [],
          // Advancing to a held batch runs nothing: it was tested, and set up, when it was held.
          setup: { runs: [], reused: 0 },
          suite_runs: 0,
          bisection_runs: 0,
          batches: 0,
          main: { before: p.base, after: p.commit },
          incident: null,
          ready: null,
        },
      };
    }
  }
  const chosen = new Set(pick.chosen.map((b) => b.item));
  const result = await runMergeQueue({
    repoRoot: o.repoRoot,
    entries: o.entries.filter((e) => chosen.has(e.item)),
    settings: o.settings,
    exec: o.exec,
    security: o.security,
    regenerateViews: o.regenerateViews,
  });
  return { refused: null, as_presented: asPresented, rechecked: true, result };
}

/**
 * Step 5: one trust event per approved branch that merged, per area it changes. latency_ms runs
 * from the presentation to the approval; as_presented says whether the owner took the batch as
 * shown or named a list.
 * @param {Presentation} p @param {{ item: string, commit: string }[]} merged
 * @param {boolean} asPresented @param {Date} at
 * @returns {Record<string, any>[]} events for recordTrustEvent, without schema_version and at
 */
export function approvalEvents(p, merged, asPresented, at) {
  const latency = Math.max(0, at.getTime() - Date.parse(p.at));
  return merged.flatMap((m) => {
    const b = p.branches.find((x) => x.item === m.item);
    return (b?.areas.length ? b.areas : [UNASSIGNED]).map((area) => ({
      kind: 'merge-approval',
      area,
      subject: m.item,
      decider: 'owner',
      commit: m.commit,
      ...(Number.isFinite(latency) ? { latency_ms: latency } : {}),
      as_presented: asPresented,
    }));
  });
}

/**
 * The trust events for a revert of an item the owner approved, or one the system merged without
 * asking under the owner's delegation: one per area its merge counted in, not yet marked reverted.
 * None when neither is recorded for the item.
 * @param {Record<string, any>[]} trust the trust events so far @param {string} item
 * @returns {Record<string, any>[]}
 */
export function revertEvents(trust, item) {
  const areas = new Set(
    trust
      .filter(
        (e) => (e.kind === 'merge-approval' || e.kind === 'merge-delegated') && e.subject === item,
      )
      .map((e) => e.area),
  );
  const done = new Set(
    trust.filter((e) => e.kind === 'merge-reverted' && e.subject === item).map((e) => e.area),
  );
  return [...areas]
    .filter((a) => !done.has(a))
    .map((area) => ({ kind: 'merge-reverted', area, subject: item }));
}

/**
 * The owner's merge approvals per area: how many, how many as presented, how many reverted since,
 * the median latency, and the clean run: the latest approvals in a row that were taken as
 * presented and not reverted. Only the owner's own approvals count (decision HITLD-1096): an
 * approval recorded with another decider (the chief of staff's under the owner's delegation) is
 * counted apart, as delegated_approvals. A revert of a merge made without asking under the owner's
 * delegation, or of one the chief of staff approved, counts against the area too: the run starts
 * again from the revert.
 * @param {Record<string, any>[]} trust
 * @returns {Record<string, AreaApprovals>}
 */
export function approvalSummary(trust) {
  const reverted = new Set(
    trust.filter((e) => e.kind === 'merge-reverted').map((e) => `${e.area}\0${e.subject}`),
  );
  /** @type {Record<string, AreaApprovals & { latencies: number[] }>} */
  const out = {};
  /** @param {string} area */
  const of = (area) =>
    (out[area] ??= {
      approvals: 0,
      as_presented: 0,
      reverted: 0,
      median_latency_ms: null,
      clean_run: 0,
      delegated: 0,
      delegated_reverted: 0,
      delegated_approvals: 0,
      latencies: [],
    });
  /** @type {Set<string>} */
  const delegated = new Set();
  for (const e of trust) {
    if (e.kind === 'merge-delegated') {
      of(e.area).delegated++;
      delegated.add(`${e.area}\0${e.subject}`);
      continue;
    }
    if (e.kind === 'merge-reverted' && delegated.has(`${e.area}\0${e.subject}`)) {
      const a = of(e.area);
      a.delegated_reverted++;
      a.clean_run = 0;
      continue;
    }
    if (e.kind !== 'merge-approval') continue;
    // An approval someone other than the owner gave is not the owner's evidence (HITLD-1096).
    if (e.decider !== undefined && e.decider !== 'owner') {
      const d = of(e.area);
      d.delegated_approvals = (d.delegated_approvals ?? 0) + 1;
      delegated.add(`${e.area}\0${e.subject}`);
      continue;
    }
    const a = of(e.area);
    const back = reverted.has(`${e.area}\0${e.subject}`);
    a.approvals++;
    if (e.as_presented) a.as_presented++;
    if (back) a.reverted++;
    if (typeof e.latency_ms === 'number') a.latencies.push(e.latency_ms);
    a.clean_run = e.as_presented && !back ? a.clean_run + 1 : 0;
  }
  return Object.fromEntries(
    Object.entries(out).map(([area, { latencies, ...a }]) => {
      const sorted = [...latencies].sort((x, y) => x - y);
      const mid = Math.floor(sorted.length / 2);
      const median = !sorted.length
        ? null
        : sorted.length % 2
          ? sorted[mid]
          : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
      return [area, { ...a, median_latency_ms: median }];
    }),
  );
}

/**
 * The owner_paths globs that reach into an area (for "unassigned", those no area's paths overlap),
 * and owner_paths as a yes to letting the queue take the area would leave them: a glob inside the
 * area goes; one that reaches past it (["**"], say) stays, and the area's own paths are added after
 * it as exclusions ("!<glob>"), so only that area stops waiting. Exclusions with no glob left to
 * take files out of are dropped.
 * @param {string} area @param {Policy} policy @returns {{ reaching: string[], next: string[] }}
 */
function ownerPathsIn(area, policy) {
  const areas = /** @type {{ name: string, paths?: string[] }[]} */ (policy.rights?.areas ?? []);
  const paths = ownerPaths(policy);
  const including = paths.filter((g) => !g.startsWith('!'));
  /** @type {string[]} */
  let next;
  /** @type {string[]} */
  let reaching;
  // An entry is compared by the globs it stands for, so "core/" reaches the area core/** does.
  /** @param {string} g @param {string} x */
  const overlaps = (g, x) => ownerPathGlobs(g).some((o) => globsOverlap(o, x));
  if (area === UNASSIGNED) {
    reaching = including.filter(
      (g) => !areas.some((a) => (a.paths ?? []).some((x) => overlaps(g, x))),
    );
    next = paths.filter((g) => !reaching.includes(g));
  } else {
    const own = areas.find((a) => a.name === area)?.paths ?? [];
    reaching = including.filter((g) => own.some((x) => overlaps(g, x)));
    const inside = reaching.filter((g) => allWithin(ownerPathGlobs(g), own));
    next = paths.filter((g) => !inside.includes(g));
    if (reaching.length > inside.length) {
      for (const x of own) if (!next.includes(`!${x}`)) next.push(`!${x}`);
    }
  }
  if (!next.some((g) => !g.startsWith('!'))) next = [];
  return { reaching, next };
}

/**
 * Proposals to let the queue merge an area without asking (step 5): one for each area owner mode
 * covers whose clean run has reached merge.propose_queue_after, unless one was made for it within
 * that many approvals. Each carries the policy change a yes would make. The system never makes
 * it: the owner decides (design part 4.6).
 * @param {Record<string, AreaApprovals>} summary @param {Policy} policy
 * @param {Record<string, number>} [proposed] per area, the approvals count when last proposed
 * @returns {Proposal[]}
 */
export function queueProposals(summary, policy, proposed = {}) {
  const after = policy.merge?.propose_queue_after ?? 20;
  const areas = /** @type {{ name: string, paths?: string[] }[]} */ (policy.rights?.areas ?? []);
  /** @type {Proposal[]} */
  const out = [];
  for (const [area, s] of Object.entries(summary)) {
    if (s.clean_run < after) continue;
    if (proposed[area] !== undefined && s.approvals - proposed[area] < after) continue;
    const covered = everywhere(policy)
      ? [...areas.map((a) => a.name), UNASSIGNED]
      : ownerAreas(policy);
    const { reaching, next: nextPaths } = ownerPathsIn(area, policy);
    if (!covered.includes(area) && !reaching.length) continue;
    // An area none of whose files waits needs no proposal (the tracker, under ["**", "!work/**"]).
    const own = areas.find((a) => a.name === area);
    if (
      own &&
      !covered.includes(area) &&
      !(
        /** @type {string[]} */ (own.paths ?? []).some((g) =>
          underOwnerPaths(sample(g), ownerPaths(policy)),
        )
      )
    ) {
      continue;
    }
    const nextAreas = covered.filter((a) => a !== area);
    /** @type {Record<string, unknown>} */
    const change =
      !nextAreas.length && !nextPaths.length
        ? { 'merge.mode': 'queue' }
        : { 'merge.owner_areas': nextAreas, 'merge.owner_paths': nextPaths };
    const edits = Object.entries(change)
      .map(([k, v]) => `${k} to ${JSON.stringify(v)}`)
      .join(' and ');
    out.push({
      area,
      clean_run: s.clean_run,
      approvals: s.approvals,
      change,
      question: `The last ${s.clean_run} merges in ${area} were approved as presented and none was reverted. Let the merge queue merge ${area} without asking you? It still checks every branch first. Yes sets ${edits} in policy.json.`,
    });
  }
  return out;
}

/**
 * Branches waiting for the owner: the item, the report's result, the check result so far and how
 * long each has waited (since its verification passed). A branch in the current presentation
 * passed the queue's checks; any other has not been checked yet.
 * @param {Waiting[]} waiting @param {Record<string, any>[]} events @param {number} [now]
 * @param {Presentation | null} [presented]
 * @returns {OwnerWaiting[]}
 */
export function waitingForOwner(waiting, events, now = Date.now(), presented = null) {
  return waiting.map((w) => {
    const verified = events.filter((e) => e.item === w.item && e.event === 'verified').at(-1);
    const reported = events.filter((e) => e.item === w.item && e.event === 'reported').at(-1);
    const since = typeof verified?.at === 'string' ? verified.at : null;
    const t = since ? Date.parse(since) : NaN;
    return {
      item: w.item,
      branch: w.branch,
      result: reported?.result ?? null,
      fast_check: presented?.branches.some((b) => b.item === w.item && b.branch === w.branch)
        ? 'passed'
        : 'not run',
      waiting_since: since,
      waited_ms: Number.isNaN(t) ? null : Math.max(0, now - t),
    };
  });
}

/**
 * The waiting entries the owner named, by branch or item. A name must pick out exactly one
 * entry: one that matches none is unknown, one that matches several (an entry's branch equal to
 * another's item, say) is ambiguous, and an entry whose branch is not the branch its item was
 * dispatched on is refused. The caller merges nothing when any of the three lists is not empty.
 * @template {Waiting} T
 * @param {T[]} waiting @param {string[]} names
 * @param {Record<string, any>[]} [events] the ledger, for the branch each item was dispatched on
 * @returns {{ chosen: T[], unknown: string[], ambiguous: string[], mismatched: string[] }}
 */
export function chooseNamed(waiting, names, events = []) {
  const chosen = new Set();
  /** @type {string[]} */
  const unknown = [];
  /** @type {string[]} */
  const ambiguous = [];
  /** @type {string[]} */
  const mismatched = [];
  for (const n of names) {
    const hits = waiting.filter((x) => x.branch === n || x.item === n);
    if (hits.length === 0) unknown.push(n);
    else if (hits.length > 1) ambiguous.push(n);
    else {
      const w = hits[0];
      const dispatched = events
        .filter(
          (e) => e.event === 'dispatched' && e.item === w.item && typeof e.branch === 'string',
        )
        .at(-1);
      if (dispatched && dispatched.branch !== w.branch) mismatched.push(n);
      else chosen.add(w);
    }
  }
  return { chosen: waiting.filter((w) => chosen.has(w)), unknown, ambiguous, mismatched };
}

/** @param {number | null} ms @returns {string} */
export function waited(ms) {
  if (ms == null) return 'unknown time';
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'under a minute';
  if (m < 120) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h} h` : `${Math.floor(h / 24)} days`;
}
