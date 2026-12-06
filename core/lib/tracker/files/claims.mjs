// Claims, closing and unclaiming (design part 3.4, "Claims and closing").
//
// - A claim is the first commit of the executor's branch: it changes only the item file, to
//   `state: in-progress` and `claimed_by: <dispatch ID>`, with the message `claim: <ID>`. Only a
//   work item is claimed: decisions, external items and milestones have no in-progress state.
// - The branch is where the claim lives. The main branch never shows a work item in-progress, so
//   which items are claimed is read from branches: local ones, remote-tracking ones and the ref
//   prefixes where a second machine's bundles are fetched.
// - Closing rides with the work: a commit on the same branch sets `state: done`. Merging the
//   branch closes the item.
// - An abandoned claim is given up (unclaimed) by the orchestrator with a commit on the main
//   branch whose message starts `unclaim:`, naming the branch and the claim commit and recording
//   why. The commit may be empty: main already shows the item planned. A claim whose commit an
//   unclaim commit names stops counting. Commits from before HITLD-82 start `release:`; the scan
//   still reads them.
// - Claim branches made before HITLD-82 hold the old keys (`status: In progress`, `claimed:`);
//   the branches are read through `fromLegacy` (tree.mjs), so those claims still count.
//
// Claim and close commits carry `Work-Item:`, `Dispatch:` and, when HITLD_ROLE is executor,
// `Agent-Role: executor` (HITLD-1037); the executor's own commits add the other `Agent-*`
// trailers (the owner's answer to Q5, 2026-11-14) (design part 22). Nothing here pushes.

import { applyPatch } from './format.mjs';
import { findEntry, writeKeys, writeStored } from './edit.mjs';
import { git, idNumber, loadPlaces, refPlaces } from './tree.mjs';
import { CodedError } from '../../cli/errors.mjs';
import { DISPATCH_ID } from '../../ledger/ids.mjs';
import { checkCommits, readBranchCommits } from '../../dco/check.mjs';
import { tipsFor } from '../../ledger/merged-tips.mjs';

/**
 * @typedef {import('./config.mjs').Layout} Layout
 * @typedef {import('./tree.mjs').Entry} Entry
 *
 * @typedef {object} Claim
 * @property {string} claimant the `claimed_by` value: a dispatch ID, a session or a person's handle
 * @property {string} branch the ref's short name, such as `exec/app-5` or `origin/exec/app-5`
 * @property {string} ref the full ref
 * @property {string | null} commit the claim commit, when it can be found
 * @property {string | null} at when that commit was made (ISO 8601)
 * @property {'local' | 'remote' | 'bundle'} source
 *
 * @typedef {object} ClaimedItem
 * @property {string} id
 * @property {string} title
 * @property {Claim[]} claims
 * @property {boolean} double more than one claimant, or the same claimant on more than one branch
 */

/** @param {Layout} layout @param {string} ref @returns {Claim['source']} */
function sourceOf(layout, ref) {
  if (layout.bundleRefs.some((p) => ref.startsWith(p))) return 'bundle';
  return ref.startsWith('refs/remotes/') ? 'remote' : 'local';
}

/** The main branch's ref, or null when it does not exist yet. @param {string} root @param {Layout} layout */
export function mainRef(root, layout) {
  const ref = `refs/heads/${layout.mainBranch}`;
  return git(root, ['rev-parse', '--verify', '-q', ref], { allowFail: true }).trim() ? ref : null;
}

/**
 * Claim commits that an unclaim commit on the main branch has retired, by their hashes. A commit
 * from before HITLD-82 starts `release:` and counts the same.
 * @param {string} root @param {Layout} layout
 * @returns {Set<string>}
 */
export function unclaimedClaims(root, layout) {
  const main = mainRef(root, layout);
  if (!main) return new Set();
  const log = git(root, ['log', main, '-E', '--grep=^(unclaim|release): ', '--format=%B%x1e'], {
    allowFail: true,
  });
  return new Set([...log.matchAll(/^Claim-Commit: ([0-9a-f]{7,64})\s*$/gm)].map((m) => m[1]));
}

/**
 * The claim commit on a ref for each item asked about: the first commit since the main branch
 * that touches the item's file with a message line `claim: <ID>`, or failing that the oldest
 * commit touching its file. One `git log` per ref, however many items it claims, since starting a
 * process is slow on some machines.
 * @param {string} root @param {string | null} main the main branch's ref
 * @param {{ ref: string, id: string, path: string }[]} wanted
 * @returns {Map<string, { commit: string, at: string }>} keyed by `${ref}\0${id}`
 */
function claimCommits(root, main, wanted) {
  /** @type {Map<string, { commit: string, at: string }>} */
  const found = new Map();
  /** @type {Map<string, { id: string, path: string }[]>} */
  const byRef = new Map();
  for (const w of wanted) byRef.set(w.ref, [...(byRef.get(w.ref) ?? []), w]);
  for (const [ref, items] of byRef) {
    const range = main ? [`${main}..${ref}`] : [ref];
    const paths = [...new Set(items.map((w) => w.path))];
    const log = git(
      root,
      [
        'log',
        ...range,
        '--reverse',
        '--format=%x1e%H %cI%x1f%B%x1f',
        '--name-only',
        '--',
        ...paths,
      ],
      { allowFail: true },
    );
    // Oldest first: "\x1e<commit> <date>\x1f<message>\x1f" and the paths it touched, one a line.
    const commits = log
      .split('\x1e')
      .slice(1)
      .map((chunk) => {
        const [head = '', message = '', names = ''] = chunk.split('\x1f');
        const [commit, at] = head.trim().split(' ');
        return {
          commit,
          at,
          lines: message.split('\n').map((l) => l.trimEnd()),
          paths: new Set(names.split('\n').map((p) => p.trim())),
        };
      });
    for (const { id, path } of items) {
      const touching = commits.filter((c) => c.paths.has(path));
      const c = touching.find((t) => t.lines.includes(`claim: ${id}`)) ?? touching[0];
      if (c) found.set(`${ref}\0${id}`, { commit: c.commit, at: c.at });
    }
  }
  return found;
}

/**
 * Claims read from branches: every item that is in-progress on a ref other than the main branch
 * where the main branch's copy differs (it shows it planned). Claims an unclaim commit has retired
 * do not count, and neither do those on a ref the merge recorded as merged (`merged`, HITLD-1327):
 * its head is a recorded tip, or an ancestor of one of the same branch, under a main commit that
 * is in the main branch; a squash or a replay leaves the ref's own commits out of main.
 * @param {string} root @param {Layout} layout
 * @param {{ cache?: Map<string, import('./tree.mjs').Entry[]>,
 *   merged?: import('../../ledger/merged-tips.mjs').MergedTip[] }} [options] cache: refs already
 *   read by the same command (see loadPlaces); merged: the tips the merge recorded (ledger)
 * @returns {ClaimedItem[]}
 */
export function findClaims(root, layout, { cache, merged = [] } = {}) {
  const main = mainRef(root, layout);
  const refs = refPlaces(root, layout).filter(
    (p) => p.ref !== main && !(p.ref ?? '').endsWith(`/${layout.mainBranch}`),
  );
  // The main branch and every other ref, read together.
  const placed = loadPlaces(
    root,
    layout,
    [...(main ? [{ where: layout.mainBranch, ref: main }] : []), ...refs],
    { cache },
  );
  const mainItems = main
    ? new Map((placed.shift()?.items ?? []).map((e) => [String(e.data?.id), e.data]))
    : new Map();
  const unclaimed = unclaimedClaims(root, layout);
  // Items in-progress on a ref where the main branch's copy differs.
  const candidates = placed.flatMap(({ ref, items }) =>
    items
      .filter((it) => {
        const d = it.data;
        if (!d?.id || d.state !== 'in-progress' || d.kind === 'project' || d.kind === 'milestone') {
          return false;
        }
        const here = mainItems.get(String(d.id));
        return !(here && here.state === d.state && here.claimed_by === d.claimed_by); // not news
      })
      .map((it) => ({ ref: String(ref), it })),
  );
  const done = main
    ? mergedRefs(root, layout, main, [...new Set(candidates.map((c) => c.ref))], merged)
    : new Set();
  const commits = claimCommits(
    root,
    main,
    candidates.map(({ ref, it }) => ({ ref, id: String(it.data?.id), path: it.path })),
  );
  /** @type {Map<string, ClaimedItem>} */
  const claimed = new Map();
  for (const { ref, it } of candidates) {
    if (done.has(ref)) continue;
    const d = /** @type {NonNullable<typeof it.data>} */ (it.data);
    const id = String(d.id);
    const found = commits.get(`${ref}\0${id}`);
    if (
      found &&
      [...unclaimed].some((r) => found.commit.startsWith(r) || r.startsWith(found.commit))
    ) {
      continue;
    }
    if (!claimed.has(id)) {
      claimed.set(id, { id, title: String(d.title), claims: [], double: false });
    }
    /** @type {ClaimedItem} */ (claimed.get(id)).claims.push({
      claimant: String(d.claimed_by ?? '?'),
      branch: ref.replace(/^refs\/(heads|remotes)\//, ''),
      ref,
      commit: found?.commit ?? null,
      at: found?.at ?? null,
      source: sourceOf(layout, ref),
    });
  }
  const rank = { local: 0, remote: 1, bundle: 2 };
  for (const c of claimed.values()) {
    c.claims.sort((a, b) => rank[a.source] - rank[b.source] || a.branch.localeCompare(b.branch));
  }
  const out = [...claimed.values()].sort((a, b) => idNumber(a.id) - idNumber(b.id));
  for (const c of out) c.double = c.claims.length > 1;
  return out;
}

/**
 * The refs among `refs` that the merge recorded as merged (findClaims). Nothing when no tip is
 * recorded; otherwise one `git rev-parse` for the refs, and a `merge-base` per recorded tip that
 * could carry one.
 * @param {string} root @param {Layout} layout @param {string} main the main branch's ref
 * @param {string[]} refs @param {import('../../ledger/merged-tips.mjs').MergedTip[]} tips
 * @returns {Set<string>}
 */
function mergedRefs(root, layout, main, refs, tips) {
  /** @type {Set<string>} */
  const out = new Set();
  if (!tips.length || !refs.length) return out;
  const shas = git(root, ['rev-parse', ...refs.map((r) => `${r}^{commit}`)], { allowFail: true })
    .split('\n')
    .map((l) => l.trim());
  if (shas.length < refs.length) return out;
  /** @param {string} a @param {string} b */
  const ancestor = (a, b) => {
    try {
      git(root, ['merge-base', '--is-ancestor', a, b]);
      return true;
    } catch {
      return false;
    }
  };
  /** @type {Map<string, boolean>} */
  const inMain = new Map();
  /** @param {import('../../ledger/merged-tips.mjs').MergedTip} t */
  const carried = (t) => {
    if (!t.commit) return false;
    if (!inMain.has(t.commit)) inMain.set(t.commit, ancestor(t.commit, main));
    return inMain.get(t.commit) === true;
  };
  refs.forEach((ref, i) => {
    const sha = shas[i];
    if (!/^[0-9a-f]{40,64}$/.test(sha)) return;
    const { exact, same } = tipsFor(tips, { branch: branchName(layout, ref), sha });
    if (exact ? carried(exact) : same.some((t) => ancestor(sha, t.tip) && carried(t))) {
      out.add(ref);
    }
  });
  return out;
}

/**
 * A ref's branch name as the merge records it: without `refs/heads/`, a remote's name or a bundle
 * prefix. @param {Layout} layout @param {string} ref
 */
function branchName(layout, ref) {
  const bundle = layout.bundleRefs.find((p) => ref.startsWith(p));
  if (bundle) return ref.slice(bundle.length);
  if (ref.startsWith('refs/remotes/')) return ref.replace(/^refs\/remotes\/[^/]+\//, '');
  return ref.replace(/^refs\/heads\//, '');
}

/**
 * Claims that do not match the ledger's in-flight dispatches, both ways (design part 3.2): a
 * claim branch whose dispatch has no open dispatch, and an open dispatch with no claim branch.
 * Only claimants that are dispatch IDs (`D-<n>` of before, or unique ones: ledger/ids.mjs) are matched; a person's handle is not a dispatch.
 * @param {ClaimedItem[]} claims @param {string[]} inflight dispatch IDs without a terminal event
 * @returns {string[]} problems
 */
export function findOrphans(claims, inflight) {
  /** @type {string[]} */
  const problems = [];
  const open = new Set(inflight);
  const claimants = new Set();
  for (const c of claims) {
    for (const cl of c.claims) {
      claimants.add(cl.claimant);
      if (DISPATCH_ID.test(cl.claimant) && !open.has(cl.claimant)) {
        problems.push(
          `${c.id} is claimed by ${cl.claimant} on ${cl.branch}, but that dispatch is not in flight (an abandoned branch?)`,
        );
      }
    }
  }
  for (const d of open) {
    if (!claimants.has(d)) problems.push(`${d} is in flight but has no claim branch`);
  }
  return problems;
}

/** The branch HEAD is on, or null when detached. @param {string} root */
export function currentBranch(root) {
  return git(root, ['symbolic-ref', '--short', '-q', 'HEAD'], { allowFail: true }).trim() || null;
}

/** @param {string} root @param {string[]} files @param {{ subject: string, body: string }} message */
function commitOnly(root, files, message) {
  git(root, [
    'commit',
    '--only',
    '--no-verify',
    '-m',
    message.subject,
    '-m',
    message.body,
    '--',
    ...files,
  ]);
  return git(root, ['rev-parse', 'HEAD']).trim();
}

/** The largest token cap a claim carries: twelve digits, as the budget hook reads it. */
export const MAX_BUDGET_TOKENS = 999_999_999_999;

/**
 * The claim and close commits' trailers: `Work-Item`, `Dispatch` when the claimant is a dispatch,
 * `Agent-Role: executor` when the environment names the executor role (HITLD_ROLE), as every
 * other executor commit carries it (HITLD-1037), so an executor never amends its claim or close to
 * add it; and the claim's token cap. Only the executor role is written: another role on a claim or
 * close would stop counting as an independent milestone check (authorRoles), and a person with
 * HITLD_ROLE set would get an agent commit that skips the sign-off (dco/check.mjs).
 * @param {string} id @param {string} claimant @param {NodeJS.ProcessEnv} env
 * @param {number | null} [budget]
 */
const trailers = (id, claimant, env, budget = null) =>
  [
    `Work-Item: ${id}`,
    ...(DISPATCH_ID.test(claimant) ? [`Dispatch: ${claimant}`] : []),
    ...(env.HITLD_ROLE === 'executor' ? ['Agent-Role: executor'] : []),
    ...(budget ? [`Budget-Tokens: ${budget}`] : []),
  ].join('\n');

/**
 * Write the claim commit for an item on the current (executor) branch.
 * @param {string} root @param {Layout} layout @param {string} id @param {string} claimant
 * @param {{ branch?: string, budgetTokens?: number | null, env?: NodeJS.ProcessEnv }} [options]
 *   branch: refuse unless HEAD is on it; budgetTokens: the dispatch's token cap, written as a
 *   `Budget-Tokens` trailer so the budget hook can read it where there is no private store
 *   (HITLD-841); env: where HITLD_ROLE is read for the Agent-Role trailer (default process.env)
 * @returns {{ commit: string, branch: string }}
 */
export function claimItem(
  root,
  layout,
  id,
  claimant,
  { branch, budgetTokens = null, env = process.env } = {},
) {
  const here = currentBranch(root);
  if (!here) throw new Error('claim from a branch, not a detached HEAD');
  if (here === layout.mainBranch) {
    throw new CodedError(
      'not-permitted',
      `claim on the executor's branch, never on ${layout.mainBranch}`,
    );
  }
  if (branch && branch !== here) throw new Error(`this working tree is on ${here}, not ${branch}`);
  if (!claimant.trim()) throw new Error('a claim needs a claimant (a dispatch ID)');
  // At most twelve digits: the budget hook reads no longer figure (hooks/input.mjs).
  if (
    budgetTokens !== null &&
    !(Number.isSafeInteger(budgetTokens) && budgetTokens > 0 && budgetTokens <= MAX_BUDGET_TOKENS)
  ) {
    throw new CodedError(
      'usage',
      `a token cap is a whole number of tokens from 1 to ${MAX_BUDGET_TOKENS}`,
    );
  }
  const entry = findEntry(root, layout, id);
  if (!entry?.data) throw new CodedError('not-found', `${id} is not in this working tree`);
  const d = entry.data;
  if (d.kind !== 'work') {
    throw new Error(
      `${id} is a ${d.kind}; only a work item is claimed (decisions, external items and milestones have no in-progress state)`,
    );
  }
  if (d.state !== 'planned') {
    throw new Error(`${id} is ${d.state}; only a planned item can be claimed`);
  }
  for (const c of findClaims(root, layout)) {
    if (c.id === id) {
      const by = c.claims.map((x) => `${x.claimant} on ${x.branch}`).join('; ');
      throw new Error(`${id} is already claimed by ${by}`);
    }
  }
  const stored = applyPatch(entry.data, { state: 'in-progress', claimed_by: claimant }, layout);
  writeStored(root, layout, entry.path, stored, entry.body);
  const commit = commitOnly(root, [entry.path], {
    subject: `claim: ${id}`,
    body: trailers(id, claimant, env, budgetTokens),
  });
  return { commit, branch: here };
}

const UNCHECKED = "the branch's commits were not checked for the Dispatch and Agent-Role trailers";

/**
 * Refuse an executor's close while a commit of its branch would fail the dco check in pull-request
 * mode: an agent commit with no `Dispatch:` or `Agent-Role:` trailer, and no `Signed-off-by` from
 * its author either (HITLD-1001). The branch's commits are those on no main-branch ref: the local
 * one or a remote's, matched by exact name. With no such ref there is nothing to read them against,
 * and nothing is refused. In a shallow clone the walk can list main's own commits: when no main
 * ref shares a commit with HEAD, or when the walk reaches a commit with no parent there, either
 * one named in the shallow file or a first commit that main's cut history no longer reaches (a
 * branch that merged main from further back than the main ref's fetched history, HITLD-1148).
 * Then nothing is refused and the returned reason says the trailers were not checked. The
 * executor finds an untrailered commit here, before its report, rather than the merge queue after
 * the push.
 * @param {string} root @param {Layout} layout @param {string} id
 * @returns {string | null} why the trailers were not checked, or null when they were (or there is
 *   no main ref)
 */
function refuseUntrailered(root, layout, id) {
  const main = layout.mainBranch;
  const remotes = git(root, ['remote']).split('\n').filter(Boolean);
  const wanted = new Set([
    `refs/heads/${main}`,
    ...remotes.map((r) => `refs/remotes/${r}/${main}`),
  ]);
  const refs = git(root, ['for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes'])
    .split('\n')
    .filter((r) => wanted.has(r));
  if (!refs.length) return null;
  const forked = refs.some(
    (r) => git(root, ['merge-base', 'HEAD', r], { allowFail: true }).trim() !== '',
  );
  if (!forked) {
    return `${UNCHECKED}: no commit of HEAD is on ${refs.join(' or ')} here (a shallow clone?), so where the branch starts is not known`;
  }
  // A shallow clone's cut commits have no parent there, as a first commit has none: a walk that
  // reaches either went below where main's fetched history stops. In a full clone a first commit
  // on the walk is history the branch brought in, and is checked.
  if (git(root, ['rev-parse', '--is-shallow-repository']).trim() === 'true') {
    const [edge] = git(root, ['rev-list', '--max-parents=0', 'HEAD', '--not', ...refs, '--'])
      .split('\n')
      .filter(Boolean);
    if (edge) {
      return `${UNCHECKED}: the walk from HEAD to ${refs.join(' or ')} reaches ${edge.slice(0, 12)}, which has no parent in this shallow clone, so it may list main's own commits as the branch's`;
    }
  }
  const { findings } = checkCommits(readBranchCommits(root, 'HEAD', refs), 'pr');
  if (!findings.length) return null;
  throw new CodedError(
    'not-permitted',
    [
      `${id} is not closed: the dco check refuses the pull request over ${findings.length} commit(s) on this branch. An agent's commit passes with a Dispatch or Agent-Role trailer and a person's with a Signed-off-by matching its author; these have neither:`,
      ...findings.map((f) => `  ${f.sha.slice(0, 12)} ${f.subject}`),
      'Every commit an executor makes carries the Work-Item, Dispatch and Agent-Role trailers. Before the branch is pushed, add them to those commits and close again; a commit already pushed cannot be fixed by a later commit, so report that under questions.',
    ].join('\n'),
  );
}

/**
 * Set an item to done in the working tree, and commit that one file unless told not to.
 * @param {string} root @param {Layout} layout @param {string} id
 * @param {{ commit?: boolean, report?: string, env?: NodeJS.ProcessEnv }} [options] report: the
 *   executor's report in the fixed shape, written into the closing commit's message body; env:
 *   where HITLD_ROLE is read for the Agent-Role trailer (default process.env)
 *   trailers_unchecked: why an executor's branch commits were not checked for the dco trailers
 * @returns {{ commit: string | null, branch: string | null, path: string, version: string, trailers_unchecked?: string }}
 */
export function closeItem(root, layout, id, { commit = true, report, env = process.env } = {}) {
  const entry = findEntry(root, layout, id);
  if (!entry?.data) throw new CodedError('not-found', `${id} is not in this working tree`);
  const d = entry.data;
  const here = currentBranch(root);
  const solo = d.kind === 'decision' || d.kind === 'external';
  if (d.kind === 'project') {
    throw new Error(`${id} is a ${d.kind}; whether it is active is derived from its items`);
  }
  if (d.kind === 'milestone') {
    throw new Error(`${id} is a milestone; it is done only by a passing check, never closed`);
  }
  if (d.state === 'done') throw new Error(`${id} is already done`);
  if (d.state !== 'in-progress' && !(solo && d.state === 'planned')) {
    throw new Error(
      `${id} is ${d.state}; close an item that this branch claimed (in-progress)${solo ? ', or a planned decision or external item' : ''}`,
    );
  }
  if (!solo && here === layout.mainBranch) {
    throw new CodedError(
      'not-permitted',
      `close ${id} in the branch that does the work, not on ${layout.mainBranch}`,
    );
  }
  const unchecked =
    commit && !solo && env.HITLD_ROLE === 'executor' ? refuseUntrailered(root, layout, id) : null;
  // Only the state line changes; the other keys stay where the file has them (HITLD-261).
  const stored = applyPatch(entry.data, { state: 'done' }, layout);
  const version = writeKeys(root, layout, entry.path, stored, ['state']);
  const claimant = String(d.claimed_by ?? '');
  // The report rides in the closing commit's body, before its trailers (HITLD-746): the commit
  // is the report, which `hitld dispatch reconcile` reads from the branch head (HITLD-780).
  const told = typeof report === 'string' ? report.replace(/\r\n?/g, '\n').trim() : '';
  const sha = commit
    ? commitOnly(root, [entry.path], {
        subject: `close: ${id}`,
        body: told ? `${told}\n\n${trailers(id, claimant, env)}` : trailers(id, claimant, env),
      })
    : null;
  return {
    commit: sha,
    branch: here,
    path: entry.path,
    version,
    ...(unchecked ? { trailers_unchecked: unchecked } : {}),
  };
}

/**
 * Give up (unclaim) an abandoned claim with a commit on the main branch that records why. The
 * commit is empty when main already shows the item planned, as it should; it carries the claim
 * branch and claim commit so `findClaims` stops counting the claim.
 * @param {string} root @param {Layout} layout @param {string} id @param {string} reason
 * @param {{ branch?: string }} [options] unclaim only the claim on this branch
 * @returns {{ commit: string, branch: string, unclaimed: { claimant: string, branch: string, commit: string | null }[] }}
 */
export function unclaimItem(root, layout, id, reason, { branch } = {}) {
  if (!reason.trim()) throw new Error('an unclaim needs a reason');
  const here = currentBranch(root);
  if (here !== layout.mainBranch) {
    throw new Error(
      `unclaim on ${layout.mainBranch}, in the orchestrator's working tree (this is ${here})`,
    );
  }
  const item = findClaims(root, layout).find((c) => c.id === id);
  const claims = (item?.claims ?? []).filter((c) => !branch || c.branch === branch);
  if (!claims.length) throw new Error(`${id} has no live claim${branch ? ` on ${branch}` : ''}`);
  const entry = findEntry(root, layout, id);
  /** @type {string[]} */
  const files = [];
  if (entry?.data?.state === 'in-progress') {
    const stored = applyPatch(entry.data, { state: 'planned', claimed_by: null }, layout);
    writeStored(root, layout, entry.path, stored, entry.body);
    files.push(entry.path);
  }
  const lines = [
    `Reason: ${reason.trim()}`,
    '',
    `Work-Item: ${id}`,
    ...claims.flatMap((c) => [
      `Claim-Branch: ${c.branch}`,
      ...(c.commit ? [`Claim-Commit: ${c.commit}`] : []),
    ]),
  ];
  const message = `unclaim: ${id}\n\n${lines.join('\n')}\n`;
  if (files.length) {
    git(root, [
      'commit',
      '--only',
      '--no-verify',
      '-m',
      `unclaim: ${id}`,
      '-m',
      lines.join('\n'),
      '--',
      ...files,
    ]);
  } else {
    // An empty commit that leaves the index and the working tree alone: a commit with the same
    // tree as HEAD, then HEAD's branch moved onto it.
    const head = git(root, ['rev-parse', 'HEAD']).trim();
    const made = git(root, ['commit-tree', `${head}^{tree}`, '-p', head, '-m', message]).trim();
    git(root, [
      'update-ref',
      '-m',
      `unclaim: ${id}`,
      `refs/heads/${layout.mainBranch}`,
      made,
      head,
    ]);
  }
  return {
    commit: git(root, ['rev-parse', 'HEAD']).trim(),
    branch: here,
    unclaimed: claims.map((c) => ({ claimant: c.claimant, branch: c.branch, commit: c.commit })),
  };
}
