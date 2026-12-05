// Owner merge mode (design parts 14.2 and 6.6): finished branches wait for the owner, but only
// after the queue has checked them. The steps:
//
//   1. route     a branch that changes nothing under merge.owner_paths or merge.owner_areas goes
//                through the queue as in queue mode; the rest wait for the owner (all of them
//                when both settings are empty). owner_paths is read in order, the last glob a
//                file matches deciding, and a glob that starts with "!" takes the files it
//                matches back out: ["**", "!work/**"] holds everything but the tracker. An
//                entry that names a folder ("core/" or "core") holds everything under it
//                A branch its paths let through is judged again in the queue, on the commit
//                it would fast-forward (ownerCheck, decision HITLD-1302): one that changes a
//                file under the owner's paths, adds or changes any decision, or changes the
//                tracker beyond its own item's claim and close waits for the owner after all,
//                and one that promotes an item out of proposed is sent back. A judgment that
//                cannot be completed holds the branch for the owner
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
import { posix } from 'node:path';
import { allWithin, globsOverlap, inlineGlobs, sample } from '../dispatch/item.mjs';
import { builtinProfiles, resolveProfiles } from '../ecosystems/profiles.mjs';
import { matchesAny } from '../precedent/glob.mjs';
import { diffSurface, emptySurface } from '../release/delta.mjs';
import { schemaFields } from '../release/surface.mjs';
import { UNASSIGNED } from '../rights/trust.mjs';
import { parseItem } from '../tracker/files/frontmatter.mjs';
import { claimedBeyond } from './answers.mjs';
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
 * @property {string[]} [held] why the queue held it for the owner when its paths alone would not
 *   have (ownerCheck)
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

/**
 * The files a branch changes since it left main (a three-dot diff).
 * @param {string} repoRoot @param {string} main @param {string} branch @returns {string[]}
 */
export function changedOnBranch(repoRoot, main, branch) {
  return git(repoRoot, ['diff', '--name-only', `refs/heads/${main}...refs/heads/${branch}`])
    .out.split('\n')
    .filter(Boolean);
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

/** The most output the owner check's file listing may have; a larger one holds the branch. */
const LISTING_MAX_BYTES = 256 * 1024 * 1024;

/** The states an item reaches from `proposed` only by the owner's decision. */
const PROMOTED = ['planned', 'in-progress', 'done'];

/**
 * The files `git diff` lists between two commits, a rename or a copy as both of its paths, each
 * name as git stores it; null when git fails, is stopped, or lists more than LISTING_MAX_BYTES.
 * @param {string} dir @param {string} from @param {string} to @returns {string[] | null}
 */
function listChanged(dir, from, to) {
  const r = spawnSync('git', ['diff', '--name-only', '--no-renames', '-z', from, to], {
    cwd: dir,
    encoding: 'utf8',
    maxBuffer: LISTING_MAX_BYTES,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  if (r.error || r.signal || r.status !== 0) return null;
  return (r.stdout ?? '').split('\0').filter(Boolean);
}

/**
 * A file at a commit as a tracker item: its front matter (null when it has none) and body; null
 * when the file is not there. Throws when git fails otherwise.
 * @param {string} dir @param {string} commit @param {string} path
 * @returns {{ data: Record<string, any> | null, body: string } | null}
 */
function itemAt(dir, commit, path) {
  const there = spawnSync('git', ['cat-file', '-e', `${commit}:${path}`], { cwd: dir });
  if (there.status !== 0) return null;
  const r = spawnSync('git', ['show', `${commit}:${path}`], {
    cwd: dir,
    encoding: 'utf8',
    maxBuffer: LISTING_MAX_BYTES,
  });
  if (r.error || r.status !== 0) throw new Error(`git show ${commit}:${path} failed`);
  return parseItem(r.stdout);
}

/**
 * The queue's owner check in owner mode without pull requests (decision HITLD-1302), run on each
 * branch its paths let through, as rebased: from the files the commit the queue would
 * fast-forward changes against the tip it is rebased onto, read in full and a rename as both of
 * its paths, the branch waits for the owner when it changes a file under merge.owner_paths or
 * merge.owner_areas, adds, changes or removes any decision, or changes anything in the tracker
 * beyond its own item's claim and close (and the close of an item its Closes: trailers name).
 * Generated tracker files are left out: the queue writes them again. No answer is checked against
 * a record on this path: a changed decision is the owner's to see. One that promotes an item out
 * of proposed is refused. Anything that keeps the judgment from completing holds the branch.
 * The tracker folder is matched as normalized ('./work' is 'work'; '.' puts every file in the
 * tracker, so every file not an item waits) and without regard to case, so a branch cannot step
 * around it by spelling it otherwise. The queue runs it again on the whole batch, from main to the
 * commit main would move to (`entries`, each branch's own item counting as its own), and requires
 * the files it judged (`judged`) to be the files that land (HITLD-1127).
 * @param {{ policy: Policy, workDir?: string, generated?: string[] }} o generated: the globs of
 *   files the queue regenerates
 * @returns {import('./queue.mjs').OwnerCheck}
 */
export function ownerCheck(o) {
  const folder = posix
    .normalize(o.workDir ?? 'work')
    .replace(/\/+$/, '')
    .toLowerCase();
  const prefix = folder === '.' || folder === '' ? '' : `${folder}/`;
  const generated = o.generated ?? [];
  return ({ dir, tip, head, entry, closed, entries }) => {
    /** @type {string[]} */
    const waits = [];
    /** @type {string[]} */
    const refused = [];
    /** @type {string[] | null} */
    let judged = null;
    const owners = entries ?? [entry];
    try {
      const paths = listChanged(dir, tip, head);
      if (paths === null) {
        return { waits: ['the files it changes cannot be read in full'], refused, judged };
      }
      judged = paths;
      if (waitsForOwner(paths, o.policy)) {
        waits.push('it changes a file under merge.owner_paths or merge.owner_areas');
      }
      for (const path of paths) {
        if (!path.toLowerCase().startsWith(prefix)) continue;
        const before = itemAt(dir, tip, path);
        const after = itemAt(dir, head, path);
        const b = before?.data ?? null;
        const a = after?.data ?? null;
        // A file the queue regenerates is its own, unless it is a decision on either side.
        const decides = b?.kind === 'decision' || a?.kind === 'decision';
        if (matchesAny(generated, path) && !decides) continue;
        const id = (a ?? b)?.id !== undefined ? String((a ?? b)?.id) : null;
        const name = id ?? path;
        if (b && a && b.state === 'proposed' && PROMOTED.includes(String(a.state))) {
          refused.push(
            `${name} goes from proposed to ${a.state}: promoting an item is the owner's decision`,
          );
          continue;
        }
        if (b?.kind === 'decision' || a?.kind === 'decision') {
          waits.push(`it ${!b ? 'adds' : !a ? 'removes' : 'changes'} decision ${name}`);
          continue;
        }
        const owner = id === null ? undefined : owners.find((e) => e.item === id);
        const own = id !== null && (owner !== undefined || closed.includes(id));
        if (own && b?.kind === 'work' && a?.kind === 'work' && b.id === a.id && before && after) {
          const beyond = claimedBeyond(
            { data: b, body: before.body },
            { data: a, body: after.body },
            owner?.dispatch ?? null,
          );
          if (beyond.length)
            waits.push(`${name} changes beyond its claim and close: ${beyond.join('; ')}`);
          continue;
        }
        waits.push(
          !b && !a
            ? `it changes ${path}, a tracker file other than an item`
            : !b
              ? `it adds ${name}`
              : !a
                ? `it removes ${name}`
                : `it changes ${name}, which is not its own item`,
        );
      }
    } catch (e) {
      waits.push(`its changes could not be checked: ${/** @type {Error} */ (e).message}`);
    }
    return { waits, refused, judged };
  };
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
 * queue, and check the rest without moving main. Only the branches that pass are presented. The
 * queue judges each branch it would merge again as rebased (ownerCheck): one it holds is checked
 * with the owner's branches and presented, with why.
 * @param {{ repoRoot: string, entries: Entry[], settings: Settings, policy: Policy,
 *   exec?: Exec, security?: SecurityGate, scanners?: string[],
 *   regenerateViews?: (dir: string) => void, events?: Record<string, any>[], now?: () => Date,
 *   changed?: Map<string, string[]> }} o `changed`: each branch's files as changedOnBranch gives
 *   them, when the caller has them already
 * @returns {Promise<{ queued: QueueResult | null, checked: QueueResult | null, presentation: Presentation | null }>}
 */
export async function presentToOwner(o) {
  const main = o.settings.mainBranch;
  const now = o.now ?? (() => new Date());
  const toOwner = o.entries.filter((e) =>
    waitsForOwner(
      o.changed?.get(e.branch) ?? changedOnBranch(o.repoRoot, main, e.branch),
      o.policy,
    ),
  );
  const toQueue = o.entries.filter((e) => !toOwner.includes(e));
  const common = {
    repoRoot: o.repoRoot,
    settings: o.settings,
    exec: o.exec,
    security: o.security,
    regenerateViews: o.regenerateViews,
  };
  const check = ownerCheck({
    policy: o.policy,
    workDir: o.settings.workDir,
    generated: o.settings.generated.flatMap((g) => g.globs),
  });
  const queued = toQueue.length
    ? await runMergeQueue({ ...common, entries: toQueue, ownerCheck: check })
    : null;
  if (queued?.incident) {
    return { queued, checked: null, presentation: null };
  }
  /** @type {Map<string, string[]>} */
  const heldWhy = new Map((queued?.held ?? []).map((h) => [h.item, h.why]));
  const forOwner = [...toOwner, ...toQueue.filter((e) => heldWhy.has(e.item))];
  const checked = forOwner.length
    ? await runMergeQueue({ ...common, entries: forOwner, hold: true })
    : null;
  const ready = checked && !checked.incident ? checked.ready : null;
  if (!ready) return { queued, checked, presentation: null };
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
    const why = heldWhy.get(t.item);
    return why ? { ...evidence, held: why } : evidence;
  });
  return {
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
          held: [],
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

/** Whether a merge-approval is written as the owner's own: no decider (before HITLD-1112) or owner. */
const writtenAsOwners = (/** @type {Record<string, any>} */ e) =>
  e.decider === undefined || e.decider === 'owner';

/** The approval a correction names: the same area, item and merged commit. */
const approvalKey = (/** @type {Record<string, any>} */ e) =>
  `${e.area}\0${e.subject}\0${e.commit ?? ''}`;

/**
 * How each merge-approval counts (decisions HITLD-1096, HITLD-1113), by its place in the trust log;
 * null for any other kind. The log is append-only, so an approval recorded as the owner's that was
 * in fact given by another role under the owner's delegation is corrected by a later merge-approval
 * for the same area, item and commit with that role as decider (reclassifyEvents); the original
 * line stays as written. Such an original reads as delegated, and its correction as correction,
 * counted once at the original's place. Any other approval reads as its decider says.
 * @param {readonly Record<string, any>[]} trust
 * @returns {('owner' | 'delegated' | 'correction' | null)[]}
 */
export function approvalClasses(trust) {
  /** @type {Map<string, number>} the last approval by another role, per key */
  const lastOther = new Map();
  for (const [i, e] of trust.entries()) {
    if (e.kind === 'merge-approval' && !writtenAsOwners(e)) lastOther.set(approvalKey(e), i);
  }
  /** @type {Set<string>} */
  const corrected = new Set();
  return trust.map((e, i) => {
    if (e.kind !== 'merge-approval') return null;
    const k = approvalKey(e);
    if (writtenAsOwners(e)) {
      if ((lastOther.get(k) ?? -1) < i) return 'owner';
      corrected.add(k);
      return 'delegated';
    }
    return corrected.delete(k) ? 'correction' : 'delegated';
  });
}

/**
 * The correction events that reclassify approvals recorded as the owner's but given by another
 * role under the owner's delegation (decision HITLD-1096): for each item named, each merge-approval
 * recorded as the owner's at or after `since` (and before `until`, when given) and not corrected
 * yet, one merge-approval for the same area, item and commit with `decider` as decider and the
 * delegating decision as basis. Run again, it finds nothing new. An item with no such approval in
 * the window, corrected or not, is listed in `missing`.
 * @param {readonly Record<string, any>[]} trust
 * @param {{ items: string[], since: string, until?: string, basis: string, decider?: string }} o
 * @returns {{ events: Record<string, any>[], missing: string[] }} events for recordTrustEvent,
 *   without schema_version and at
 */
export function reclassifyEvents(trust, o) {
  const decider = o.decider ?? 'chief-of-staff';
  const wanted = new Set(o.items);
  const since = Date.parse(o.since);
  const until = o.until === undefined ? Infinity : Date.parse(o.until);
  const classes = approvalClasses(trust);
  /** @type {Set<string>} */
  const found = new Set();
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {Record<string, any>[]} */
  const events = [];
  for (const [i, e] of trust.entries()) {
    const t = Date.parse(e.at);
    if (!writtenAsOwners(e) || !wanted.has(e.subject) || !(t >= since && t < until)) continue;
    // One corrected already is found, and needs nothing more.
    if (classes[i] === 'delegated') found.add(e.subject);
    if (classes[i] !== 'owner') continue;
    found.add(e.subject);
    const k = approvalKey(e);
    if (seen.has(k)) continue;
    seen.add(k);
    events.push({
      kind: 'merge-approval',
      area: e.area,
      subject: e.subject,
      decider,
      basis: o.basis,
      ...(typeof e.commit === 'string' ? { commit: e.commit } : {}),
      ...(typeof e.as_presented === 'boolean' ? { as_presented: e.as_presented } : {}),
      note: `correction (HITLD-1096): the approval recorded at ${e.at} as the owner's was given by the ${decider} under ${o.basis}; the original line stands as written`,
    });
  }
  return { events, missing: o.items.filter((x) => !found.has(x)) };
}

/**
 * The dry run of a one-time reclassification (decision HITLD-1298): the corrections reclassifyEvents
 * would give for the items over consecutive windows, each under the decision that delegated the
 * approvals in it (the first decision until the second narrowed it, say), and the items no window
 * found. It appends nothing: the caller records each event with recordTrustEvent once it has read
 * the plan (describeCorrections).
 * @param {readonly Record<string, any>[]} trust
 * @param {{ items: string[], windows: { basis: string, since: string, until?: string }[], decider?: string }} o
 * @returns {{ events: Record<string, any>[], missing: string[] }}
 */
export function reclassifyPlan(trust, o) {
  const runs = o.windows.map((w) =>
    reclassifyEvents(trust, {
      items: o.items,
      since: w.since,
      ...(w.until !== undefined ? { until: w.until } : {}),
      basis: w.basis,
      ...(o.decider ? { decider: o.decider } : {}),
    }),
  );
  return {
    events: runs.flatMap((r) => r.events),
    missing: o.items.filter((x) => runs.every((r) => r.missing.includes(x))),
  };
}

/**
 * A plan as lines to read before appending it: one per correction (item, area, commit, basis), then
 * the items no approval was found for.
 * @param {{ events: Record<string, any>[], missing: string[] }} plan @returns {string}
 */
export function describeCorrections(plan) {
  return [
    `${plan.events.length} correction${plan.events.length === 1 ? '' : 's'} to append:`,
    ...plan.events.map(
      (e) =>
        `  ${e.subject} in ${e.area}${e.commit ? ` at ${String(e.commit).slice(0, 12)}` : ''}: ${e.decider} under ${e.basis}`,
    ),
    `not found: ${plan.missing.length ? plan.missing.join(', ') : 'none'}`,
  ].join('\n');
}

/**
 * Merge approvals counted apart (decision HITLD-1096): the owner's own, and those given under the
 * owner's delegation, of which `reclassified` were recorded as the owner's and corrected since.
 * Each is counted once per item and commit, whatever the number of areas it changed.
 * @param {readonly Record<string, any>[]} trust
 * @returns {{ owner: number, delegated: number, reclassified: number }}
 */
export function approvalCounts(trust) {
  const classes = approvalClasses(trust);
  /** @type {Record<'owner' | 'delegated' | 'reclassified', Set<string>>} */
  const sets = { owner: new Set(), delegated: new Set(), reclassified: new Set() };
  for (const [i, e] of trust.entries()) {
    const c = classes[i];
    if (c !== 'owner' && c !== 'delegated') continue;
    const k = `${e.subject}\0${e.commit ?? ''}`;
    sets[c].add(k);
    if (c === 'delegated' && writtenAsOwners(e)) sets.reclassified.add(k);
  }
  return {
    owner: sets.owner.size,
    delegated: sets.delegated.size,
    reclassified: sets.reclassified.size,
  };
}

/**
 * The owner's merge approvals per area: how many, how many as presented, how many reverted since,
 * the median latency, and the clean run: the latest approvals in a row that were taken as
 * presented and not reverted. Only the owner's own approvals count (decision HITLD-1096): an
 * approval recorded with another decider (the chief of staff's under the owner's delegation), or
 * one recorded as the owner's that a later correction reclassified (approvalClasses), is counted
 * apart, as delegated_approvals. A revert of a merge made without asking under the owner's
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
  const classes = approvalClasses(trust);
  for (const [i, e] of trust.entries()) {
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
    // A correction is counted where the approval it corrects was recorded (HITLD-1113).
    if (classes[i] === 'correction') continue;
    // An approval someone other than the owner gave is not the owner's evidence (HITLD-1096),
    // nor is one recorded as the owner's that a correction since says was delegated.
    if (classes[i] === 'delegated') {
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
