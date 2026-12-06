// The merge queue through GitHub pull requests (design part 14.2, merge.via pull-request), for a
// session that cannot push main: a cloud session's git access refuses it, and a protected main may
// refuse it anywhere. Main still moves only to a commit the named checks passed on. One pass:
//
//   1. fetch     main and each waiting branch from the remote; a branch only this checkout has is
//                pushed first (never forced)
//   2. guard     on each branch, against main: the commit guard on every commit it brings, two
//                tracker items with one ID, a change to the quarantine file, and the item closed in
//                the branch itself, so the close lands in the same pull request; a failure goes back
//                to the executor
//   3. open      or update the branch's pull request: its title and body from the item, the report's
//                evidence and the release note, checked against the private term list first
//   4. checks    only the checks merge.pull_request.checks names. One that failed sends the branch
//                back. One still running holds the branches after it, until it has run longer than
//                merge.pull_request.check_timeout_minutes: then the branch is stalled and the queue
//                goes on without it, so a check that never completes never stalls the queue
//   5. owner     whether a green pull request waits for the owner is one function of the paths it
//                changes (pullRequestWaits): in owner mode, one that changes a file under
//                merge.owner_paths or in merge.owner_areas waits, and with both empty every one
//                does. One that waits merges only with a recorded approval of its head, which
//                carries the owner's Signed-off-by. One that does not is merged without asking;
//                when merge.pull_request.delegated_by names the owner's decision that delegated
//                it, the squash carries the owner's sign-off (the one their latest approval gave)
//                and a Delegated-by trailer naming that decision, and with no sign-off known yet
//                it waits for the owner instead. In the tracker, one merged without the owner may
//                change only its own item's claim and close keys (an allow-list), a decision by
//                its recorded answer, and a decision the rights flow's writer makes from its ask
//                record: anything else there waits, and an item promoted out of proposed sends it
//                back (HITLD-871)
//   6. update    a green branch behind main is brought up to date: main merged in (never a rebase,
//                never a force-push), generated files rebuilt and committed, pushed, and checked
//                again; a conflict goes back to the executor. An approval holds across the queue's
//                own updates, and no other new commit. An approval recorded before the queue
//                presented a head (approveAhead, HITLD-821) is applied when the queue reaches that
//                point with the head approved, or with only clean merges of main after it, each
//                exactly what git makes of it (aheadHolds); with anything else after it, it is
//                dropped and the pull request is presented. One the queue sends back, or one left
//                when nothing is waiting, is dropped unused. A branch main moved past only under work/,
//                in files the branch leaves alone, is not updated and its checks are not run again
//                (HITLD-777): tracker merges would otherwise restart them without end
//   7. merge     squash-merge through the API, only while the head is the commit checked, with a
//                message carrying the item's trailers and, when the owner approved, their sign-off;
//                then the next waiting branch is brought up to date (step 6)
//   8. checkout  after a merge, this clone's main is fast-forwarded to the main fetched, so the
//                checkout reads each merged item done (HITLD-839); one that cannot fast-forward
//                stays and says why
//
// GitHub's own merge queue is a later backend for the same steps (design 14.5).

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STRICT, checkCommits, isTermRefusal } from '../guard/classification.mjs';
import { findTerms, matchMessage } from '../guard/private-terms.mjs';
import { UNASSIGNED } from '../rights/trust.mjs';
import { matchesAny } from '../precedent/glob.mjs';
import { delegatedTrackerScope, unverifiedAnswers } from './answers.mjs';
import { delegationLapsed } from './delegation.mjs';
import { withShortLock } from '../env/locks.mjs';
import { dependencyChanges, dependencySetupMessage, worktreeSetup } from '../env/setup-gap.mjs';
import { areasOf, dependencyFileNames, waitsForOwner } from './owner.mjs';
import { QUARANTINE_PATH } from './quarantine.mjs';
import { dependencyOrder, kbMessage, shellExec, stageAll } from './queue.mjs';

/**
 * @typedef {import('./queue.mjs').Entry} Entry
 * @typedef {import('./queue.mjs').Exec} Exec
 * @typedef {import('./github.mjs').GitHub} GitHub
 * @typedef {import('./github.mjs').Check} Check
 *
 * @typedef {{ state: string | null, title: string, release_note?: string | null, body: string }} ItemAt
 *
 * @typedef {object} PullSettings
 * @property {string} mainBranch
 * @property {string} remote the git remote that is GitHub
 * @property {string[]} checks the checks a pull request waits for, by name
 * @property {number} checkTimeoutMinutes
 * @property {{ globs: string[], regenerate?: string }[]} generated rebuilt after main is merged in
 * @property {string[]} [setup] env.worktree_setup: run in the queue's worktree before it rebuilds
 *   generated files, on the branch with main merged in, and again only on one whose dependency
 *   files differ from those it last ran on (HITLD-1054); never when nothing is rebuilt
 * @property {string[]} [dependencyFiles] the names of the dependency manifests and lockfiles
 *   (dependencyFileNames, owner.mjs); main's policy's when not given
 * @property {import('../guard/classification.mjs').Rules} [classification]
 * @property {(dir: string) => string[]} [trackerCheck]
 * @property {(dir: string) => string[]} [kbCheck] the knowledge base's errors (`hitld kb check`)
 * @property {(dir: string, item: string) => ItemAt | null} itemAt the item as the checked-out tree holds it
 * @property {{ name: string, unless_only: string[] }[]} [conditionalChecks]
 *   merge.pull_request.conditional_checks: waited for unless every changed file matches unless_only
 * @property {Record<string, any>[]} [answers] the ledger's effective events: a changed decision
 *   answer merges without asking only when one of them records it (answers.mjs); none, none does
 * @property {string | null} [delegatedBy] merge.pull_request.delegated_by: the owner's decision that
 *   delegated merging, without asking, the pull requests that do not wait for them
 * @property {string} [workDir] the tracker's folder: what a merge without the owner may change in it
 *   is held to the branch's own item (delegatedTrackerScope, HITLD-871); 'work' when not given
 * @property {(id: string) => import('../rights/flow.mjs').AskedRecord | null} [asked] a decision's
 *   ask record when the ledger records it asked: an added decision true to it is a recorded choice
 * @property {import('../tracker/files/config.mjs').Layout | null} [layout] the tracker's layout,
 *   which an added decision's file is written again with to check it; without it one waits
 *
 * @typedef {{ number: number, head: string, signed_off_by: string, at: string, by: string,
 *   presented_at?: string, as_presented?: boolean, ahead?: string } & DelegatedApproval} Approval
 *   the owner's approval of one pull request's head, or one the chief of staff gave under their
 *   delegation: presented_at is when it was put to them, and as_presented whether they took
 *   everything presented then or named a list that left some out; ahead, on one given before the
 *   queue presented the pull request, is the head the owner approved (head is then the one the
 *   queue applied it to)
 * @typedef {{ approved_by?: string, delegated_by?: string, reviewed_by?: string,
 *   review_verdict?: string }} DelegatedApproval on an approval the chief of staff gave under the
 *   owner's delegation (HITLD-872): approved_by the acting role, delegated_by the owner's decision,
 *   reviewed_by the independent reviewer and review_verdict its verdict; all absent on the owner's
 *   own approval. signed_off_by stays the owner's standing certification of origin (HITLD-1095)
 *
 * @typedef {object} PullState what the queue remembers about one branch's pull request
 * @property {string} item
 * @property {number} number
 * @property {string} url
 * @property {string} head the head last seen
 * @property {string} since when that head was first seen: the check timeout runs from here
 * @property {string[]} updates the commits the queue itself added to the branch (main merged in, rebuilt files)
 * @property {Approval} [approval]
 * @property {string} [refused_behind] a head GitHub would not merge while it was behind main only
 *   by tracker changes: the next pass brings it up to date
 *
 * @typedef {object} PullQueueState kept in the private store at PULL_STATE_KEY
 * @property {1} schema_version
 * @property {Record<string, PullState>} branches
 * @property {{ at: string, branches: Presented[] } | null} presented the green pull requests that wait for the owner
 * @property {string | null} [owner_signoff] the sign-off the owner's latest approval gave: the one a
 *   merge made under their delegation carries
 * @property {Record<string, Approval>} [approved_ahead] by branch: approvals of a pull request's
 *   head recorded before the queue presented it (HITLD-821), applied or dropped when it would
 *
 * @typedef {{ item: string, branch: string, number: number, url: string, head: string, changed: string[],
 *   checks: string[], dispatch?: string, no_signoff?: true, links?: string[],
 *   answer_unverified?: { decision: string, path: string, why: string }[],
 *   outside_claim?: import('./answers.mjs').ScopeFinding[] }} Presented no_signoff: it
 *   would merge under the owner's delegation, but no sign-off of theirs is known yet; links: the
 *   symbolic links it adds, changes or removes, which make it wait; answer_unverified: the decision
 *   answers it changes that no recorded answer matches, which make it wait; outside_claim: the
 *   tracker files it changes beyond its own item and recorded answers (HITLD-871), which make it wait
 * @typedef {{ item: string, branch: string, number: number, url: string, commit: string, tip?: string,
 *   signed_off: boolean, changed: string[], approval: ({ at: string, presented_at: string | null,
 *   as_presented: boolean } & DelegatedApproval) | null, delegated_by: string | null,
 *   dispatch?: string }} PullMerged tip: the head the squash took in (HITLD-1327)
 *   approval: the owner's, when they approved it, or the chief of staff's under their delegation
 *   (approval.delegated_by); delegated_by: the decision it was merged under without asking, with
 *   the owner's sign-off
 * @typedef {{ item: string, branch: string, reason: 'conflict' | 'classification' | 'duplicate_id' | 'knowledge_base' | 'quarantine'
 *   | 'not_closed' | 'publish' | 'setup' | 'checks' | 'missing' | 'needs_rejected' | 'owner_state', files?: string[], checks?: Check[],
 *   output?: string, message?: string, number?: number, url?: string, dispatch?: string }} PullRejected
 * @typedef {{ item: string, branch: string, number: number, url: string, head: string, checks: string[],
 *   waited_ms: number, dispatch?: string }} PullWaiting a pull request whose named checks have not all finished
 * @typedef {{ item: string, branch: string, number: number, url: string, approved_head: string,
 *   head: string, by: string, at: string, presented_at: string, dispatch?: string }} AheadOutcome
 *   an approval recorded before the queue presented the pull request (at), and the head the queue
 *   reached it with (at presented_at)
 * @typedef {{ branch: string, number: number, approved_head: string, by: string, at: string,
 *   why: 'rejected' | 'nothing_waiting' }} AheadExpired an approval recorded before the queue
 *   presented the pull request, dropped unused: its branch was sent back, or nothing was waiting
 */

/** The private store key of the pull-request queue's state. */
export const PULL_STATE_KEY = 'merge/pull-requests.json';

/** The trailers a squash commit carries from the branch's own commits. */
export const SQUASH_TRAILERS = [
  'Work-Item',
  'Dispatch',
  'Agent-Role',
  'Agent-Model',
  'Agent-Effort',
];

/** @returns {PullQueueState} */
export const emptyPullState = () => ({
  schema_version: 1,
  branches: {},
  presented: null,
  owner_signoff: null,
});

/**
 * The stored state; empty when there is none or it does not read.
 * @param {import('../store/store.mjs').PrivateStore} store @returns {PullQueueState}
 */
export function readPullState(store) {
  return readWithRetries(store).state;
}

/**
 * The state file as written, with the merges still waiting in the retry list folded in, and the
 * retry keys it folded.
 * @param {import('../store/store.mjs').PrivateStore} store
 * @returns {{ state: PullQueueState, retried: string[], unreadable: string[] }}
 */
function readWithRetries(store) {
  /** @type {PullQueueState} */
  let state;
  try {
    const s = JSON.parse(store.read(PULL_STATE_KEY) ?? 'null');
    state =
      s && s.schema_version === 1 && s.branches && typeof s.branches === 'object'
        ? { ...emptyPullState(), ...s }
        : emptyPullState();
  } catch {
    state = emptyPullState();
  }
  /** @type {string[]} */
  const retried = [];
  /** @type {string[]} */
  const unreadable = [];
  for (const key of store.list(PULL_RETRY_PREFIX)) {
    let m;
    try {
      m = JSON.parse(store.read(key) ?? 'null');
    } catch {
      m = null;
    }
    if (!m || typeof m.branch !== 'string' || !Number.isInteger(m.number)) {
      unreadable.push(key);
      continue;
    }
    foldMerged(state, m);
    retried.push(key);
  }
  return { state, retried, unreadable };
}

/**
 * The retry list's keys that do not read as a merge (HITLD-1142): never folded in nor removed, so
 * the merge pass names them for someone to look at rather than leave them unseen.
 * @param {import('../store/store.mjs').PrivateStore} store
 * @returns {string[]}
 */
export function unreadablePullRetries(store) {
  return readWithRetries(store).unreadable;
}

/**
 * Merges GitHub made whose state write could not take the short lock (HITLD-1142): one store key
 * per pull request, beside the state file and synced with it. A key is written by the one writer
 * that merged that pull request, so it needs no lock. Every read of the state folds them in, so
 * the pull request reads as merged at once, and the next write of the state writes them and
 * removes them.
 */
export const PULL_RETRY_PREFIX = 'merge/pull-requests-retry/';

/**
 * @typedef {{ branch: string, number: number, commit?: string | null, at?: string,
 *   presented_stale?: boolean }} MergedRetry presented_stale: from a queue pass, whose own
 *   presentation was not written, so the one in the state is not the owner's to answer
 */

/**
 * A merged pull request, applied to the state as the pass that merged it applies it: its branch
 * is no longer waiting, its approval ahead is used and it is no longer presented. Only while the
 * entry is still that pull request's: a new pull request from the same branch stays.
 * @param {PullQueueState} state @param {MergedRetry} m
 */
function foldMerged(state, m) {
  if (state.branches[m.branch]?.number === m.number) {
    const { [m.branch]: _, ...rest } = state.branches;
    state.branches = rest;
  }
  if (state.approved_ahead?.[m.branch]?.number === m.number) {
    const { [m.branch]: _, ...rest } = state.approved_ahead;
    state.approved_ahead = rest;
  }
  if (m.presented_stale) {
    // The pass that merged it worked out a presentation it could not write: the one in the state
    // is older, and may hold a branch that pass sent back, so nothing is approvable until the
    // next pass presents again.
    state.presented = null;
  } else if (state.presented) {
    const shown = (Array.isArray(state.presented.branches) ? state.presented.branches : []).filter(
      (x) => !(x.branch === m.branch && x.number === m.number),
    );
    state.presented = shown.length ? { ...state.presented, branches: shown } : null;
  }
}

/**
 * The short lock every writer of the state takes (HITLD-1077), a store path that stays on this
 * machine (env/ is machine-local), never the state file's own folder, which is synced.
 */
export const PULL_STATE_LOCK = 'env/pull-requests.lock';

/**
 * Change the stored state: the one way it is written (HITLD-1077). It takes the state's short lock
 * (withShortLock, never the long-held merge-queue lock), reads the state again, applies `change`
 * to that fresh copy and writes it back, so no writer puts a stale copy over another's change.
 * `change` edits the state it is given in place; returning false writes nothing. It runs inside
 * the lock, so it must not wait: do any GitHub lookup before.
 * @template T
 * @param {import('../store/store.mjs').PrivateStore} store
 * @param {(state: PullQueueState) => T} change
 * @param {{ timeoutMs?: number }} [options]
 * @returns {T}
 */
export function updatePullState(store, change, options = {}) {
  return withShortLock(
    join(store.root, PULL_STATE_LOCK),
    () => {
      const { state, retried } = readWithRetries(store);
      // Merges waiting in the retry list are written even by a change that writes nothing.
      const folded = retried.length ? structuredClone(state) : null;
      const out = change(state);
      const written = out !== false ? state : folded;
      if (written) store.write(PULL_STATE_KEY, JSON.stringify(written));
      for (const key of retried) rmSync(join(store.root, key), { force: true });
      return out;
    },
    options,
  );
}

/**
 * updatePullState for the write that follows merges GitHub has already made (HITLD-1142). When
 * the short lock cannot be taken (another writer holds it past the timeout), the merges go into
 * the retry list instead of being lost: every read of the state folds them in at once, and the
 * next write writes them. The caller goes on to record the merges; the rest of its change waits
 * for the next pass, which works it out again; with `presentedStale` (a queue pass) the
 * presentation in the state is cleared until then, since the pass's own was not written. A failure
 * after the lock was taken (the change refused, or the write failed) throws as before. A retry
 * key that cannot be written either does not throw, so the caller still records the merges: the
 * message names those pull requests, and the next pass, which no longer finds them waiting,
 * drops them from the state.
 * @param {import('../store/store.mjs').PrivateStore} store
 * @param {MergedRetry[]} merged the pull requests GitHub merged
 * @param {(state: PullQueueState) => unknown} change
 * @param {{ timeoutMs?: number, presentedStale?: boolean }} [options]
 * @returns {{ deferred: false } | { deferred: true, message: string }}
 */
export function updatePullStateAfterMerge(store, merged, change, options = {}) {
  const { presentedStale = false, ...lock } = options;
  let entered = false;
  try {
    updatePullState(
      store,
      (s) => {
        entered = true;
        return change(s);
      },
      lock,
    );
    return { deferred: false };
  } catch (e) {
    if (entered || !merged.length) throw e;
    const at = new Date().toISOString();
    /** @type {string[]} */
    const lost = [];
    for (const m of merged) {
      /** @type {MergedRetry} */
      const retry = {
        branch: m.branch,
        number: m.number,
        commit: m.commit ?? null,
        at,
        ...(presentedStale ? { presented_stale: true } : {}),
      };
      try {
        store.write(`${PULL_RETRY_PREFIX}${m.number}.json`, `${JSON.stringify(retry)}\n`);
      } catch (w) {
        lost.push(`#${m.number} (${/** @type {Error} */ (w).message})`);
      }
    }
    const why = /** @type {Error} */ (e).message;
    return {
      deferred: true,
      message: lost.length
        ? `${why}; the retry list could not be written either for ${lost.join(', ')}: the state lists them as waiting until a pass finds them merged`
        : why,
    };
  }
}

/**
 * Whether two parts of the state are equal, whatever order their keys were written in.
 * @param {unknown} a @param {unknown} b
 */
const same = (a, b) => canonical(a) === canonical(b);

/** @param {unknown} v */
const canonical = (v) =>
  JSON.stringify(v, (_, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0)))
      : x,
  );

/** The top-level fields applyPassResult merges one by one; any other the pass changed is copied. */
const PASS_FIELDS = new Set([
  'schema_version',
  'branches',
  'approved_ahead',
  'presented',
  'owner_signoff',
]);

/**
 * Apply one queue pass's result to the state as it is now (HITLD-1077), as a change per branch
 * rather than the whole copy the pass started from: the pass runs for minutes, and other writers
 * record approvals meanwhile. `prior` is the state the pass read, `next` the one it produced and
 * `fresh` the one read again under the lock, which this edits. Where the pass changed nothing,
 * the fresh copy stands. An approval another writer recorded while the pass ran (a presented
 * branch's, or one ahead) stays unless the pass used or expired it: it merged the branch, or sent
 * it back (which drops a branch's approvals, as the pass's own rule has it). The pass's own change to an approval ahead applies only to a branch it worked on or owns
 * (`owns`, as the pass has it), never to an item-less publish branch's. With `only` (a merge-only
 * pass after a hand-over) every other branch, and its place in the presentation, is left as it is
 * now. The presentation is the pass's own; the owner's sign-off is changed only by approvals.
 * @param {PullQueueState} fresh @param {PullQueueState} prior @param {PullQueueState} next
 * @param {{ worked: Set<string>, done: Set<string>, owns?: (branch: string) => boolean,
 *   only?: Set<string> | null }} o worked: the branches of the pass's entries; done: those it merged
 *   or sent back
 * @returns {PullQueueState} fresh
 */
export function applyPassResult(fresh, prior, next, o) {
  const scoped = (/** @type {string} */ b) => !o.only || o.only.has(b);
  const owns = o.owns ?? (() => true);
  const branches = { ...fresh.branches };
  for (const b of new Set([...Object.keys(prior.branches), ...Object.keys(next.branches)])) {
    const was = prior.branches[b];
    const now = next.branches[b];
    if (!scoped(b) || same(was, now)) continue;
    const cur = fresh.branches[b];
    const recorded = cur && !same(was?.approval, cur.approval);
    if (!recorded || o.done.has(b)) {
      if (now) branches[b] = now;
      else delete branches[b];
    } else if (now) {
      // Recorded while the pass ran, for a head it has not judged yet: the next pass judges it.
      const { approval: _, ...rest } = now;
      branches[b] = { ...rest, ...(cur.approval ? { approval: cur.approval } : {}) };
    }
    // No longer waiting, with an approval recorded meanwhile: the fresh copy stands for the next
    // pass to drop, once that approval is in the state it reads.
  }
  const ahead = { ...fresh.approved_ahead };
  const priorAhead = prior.approved_ahead ?? {};
  const nextAhead = next.approved_ahead ?? {};
  for (const b of new Set([...Object.keys(priorAhead), ...Object.keys(nextAhead)])) {
    if (!scoped(b) || same(priorAhead[b], nextAhead[b])) continue;
    if (!o.worked.has(b) && !owns(b)) continue;
    // Recorded (or used by --tracker-only) while the pass ran: that stands.
    if (!same(priorAhead[b], fresh.approved_ahead?.[b])) continue;
    if (nextAhead[b]) ahead[b] = nextAhead[b];
    else delete ahead[b];
  }
  // A branch the pass merged or sent back ends its approvals, as the pass itself drops them: one
  // recorded meanwhile goes too, and the owner answers again for what the executor sends next.
  for (const b of o.done) delete ahead[b];
  const shown = [
    ...(o.only ? (fresh.presented?.branches ?? []).filter((x) => !scoped(x.branch)) : []),
    ...(next.presented?.branches ?? []),
  ];
  fresh.branches = branches;
  fresh.approved_ahead = ahead;
  fresh.presented = shown.length
    ? {
        at: next.presented?.at ?? /** @type {{ at: string }} */ (fresh.presented).at,
        branches: shown,
      }
    : null;
  if (!same(prior.owner_signoff, next.owner_signoff)) fresh.owner_signoff = next.owner_signoff;
  // A top-level field the pass changed that none of the above names is written as the pass left
  // it (HITLD-1142), never dropped for the fresh copy's.
  const was = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (prior));
  const now = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (next));
  const out = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (fresh));
  for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) {
    if (PASS_FIELDS.has(k) || same(was[k], now[k])) continue;
    if (k in now) out[k] = now[k];
    else delete out[k];
  }
  return fresh;
}

/**
 * Whether a green pull request waits for the owner before it merges, from the paths it changes and
 * nothing else: never its author or its description. The one place the pull-request path decides
 * it. None waits in queue mode. In owner mode one waits when it changes a file under
 * merge.owner_paths or in an area named in merge.owner_areas, and every one waits when both are
 * empty (waitsForOwner, the local queue's rule); one that changes nothing that git can name waits
 * too.
 * @param {string[]} paths the files the pull request changes against main, a rename as both paths
 * @param {Record<string, any>} policy
 * @param {string[]} [links] the changed paths that are a symbolic link on either side; in owner
 *   mode any one waits
 */
export function pullRequestWaits(paths, policy, links = []) {
  if (policy.merge?.mode !== 'owner') return false;
  if (!paths.length) return true;
  // A symbolic link added, changed or removed anywhere waits (decision HITLD-313): a link would
  // let a change under a delegated path reach past it.
  if (links.length) return true;
  return waitsForOwner(paths, policy);
}

/** The git file mode of a symbolic link. */
const LINK_MODE = '120000';

/**
 * The files a branch changes against main (a three-dot diff): a rename or a copy as both of its
 * paths, so a file moved out of an owner path still counts where it came from, and each name as
 * git stores it, never quoted. `links` are the changed paths that are a symbolic link on either
 * side (git mode 120000).
 * @param {string} dir @param {string} main @param {string} head
 * @returns {{ paths: string[], links: string[] }}
 */
export function changedFiles(dir, main, head) {
  // Not through git(), which trims: a name may start with a space.
  const r = spawnSync('git', ['diff', '--raw', '--no-renames', '-z', `${main}...${head}`], {
    cwd: dir,
    encoding: 'utf8',
  });
  if (r.status !== 0) {
    throw new Error(`git diff ${main}...${head}: ${(r.stderr ?? '').trim() || 'failed'}`);
  }
  // Each entry is ":<old mode> <new mode> <old sha> <new sha> <status>" then its path, NUL-ended.
  const fields = r.stdout.split('\0');
  /** @type {string[]} */
  const paths = [];
  /** @type {string[]} */
  const links = [];
  for (let i = 0; i + 1 < fields.length; i += 2) {
    const meta = fields[i].replace(/^\n/, '');
    const path = fields[i + 1];
    if (!meta.startsWith(':') || !path) {
      throw new Error(
        `git diff ${main}...${head}: an entry that does not read: ${JSON.stringify(meta)}`,
      );
    }
    const [oldMode, newMode] = meta.slice(1).split(' ');
    paths.push(path);
    if (oldMode === LINK_MODE || newMode === LINK_MODE) links.push(path);
  }
  return { paths, links };
}

/**
 * The checks a pull request with these changed files waits for: merge.pull_request.checks, and each
 * conditional check unless every changed file matches its unless_only globs (a check CI reports
 * only for some changes, such as the code scanning result for code CodeQL analyzes). An empty
 * change waits for them all.
 * @param {string[]} paths @param {Pick<PullSettings, 'checks' | 'conditionalChecks'>} s
 * @returns {string[]}
 */
export function checksFor(paths, s) {
  const extra = (s.conditionalChecks ?? [])
    .filter((c) => !(paths.length && paths.every((p) => matchesAny(c.unless_only, p))))
    .map((c) => c.name);
  return [...new Set([...s.checks, ...extra])];
}

/** @param {string} cwd @param {string[]} args */
function git(cwd, args) {
  const r = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_EDITOR: 'true', GIT_TERMINAL_PROMPT: '0' },
  });
  return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() };
}

/** @param {string} cwd @param {string[]} args */
function gitOk(cwd, args) {
  const r = git(cwd, args);
  if (!r.ok) throw new Error(`git ${args.join(' ')}: ${r.err || r.out}`);
  return r.out;
}

/** @param {string} cwd @param {string} a @param {string} b whether a is an ancestor of b */
const isAncestor = (cwd, a, b) => git(cwd, ['merge-base', '--is-ancestor', a, b]).ok;

/** The tracker's directory: a change only under it never makes a branch behind main (HITLD-777). */
export const TRACKER_PREFIX = 'work/';

/**
 * Whether main moved past a branch only by tracker changes the branch leaves alone: every file
 * main changed since the branch's base is under work/, and the branch changes none of them. Such
 * a branch is not brought up to date: the owner merges tracker changes out of band, and each one
 * would otherwise restart the checks of every waiting pull request.
 * @param {string} dir @param {string} base the merge base of main and the branch
 * @param {string} main @param {string[]} branchChanged the files the branch changes against main
 */
export function trackerOnlyBehind(dir, base, main, branchChanged) {
  const moved = changedFiles(dir, base, main).paths;
  const mine = new Set(branchChanged);
  return moved.every((p) => p.startsWith(TRACKER_PREFIX) && !mine.has(p));
}

/** The text of one `## <heading>` section of an item body. @param {string} body @param {string} heading */
function section(body, heading) {
  const lines = body.split('\n');
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start < 0) return '';
  const end = lines.findIndex((l, i) => i > start && /^##?\s/.test(l));
  return lines
    .slice(start + 1, end < 0 ? undefined : end)
    .join('\n')
    .trim();
}

/**
 * The pull request's title and body: from the item, the report's evidence and the release note.
 * @param {{ item: string, at: ItemAt, evidence: string[], checks: string[] }} o
 */
export function pullRequestText(o) {
  const done = section(o.at.body, 'Done when');
  const body = [
    `Work item: ${o.item}, ${o.at.title}`,
    '',
    ...(done ? ['## Done when', '', done, ''] : []),
    '## Evidence',
    '',
    ...(o.evidence.length ? o.evidence.map((e) => `- ${e}`) : ['- none reported']),
    '',
    '## Release note',
    '',
    o.at.release_note ? String(o.at.release_note) : 'none',
    '',
    `Opened by the HITLd merge queue. It merges once these checks pass: ${o.checks.join(', ')}.`,
    '',
  ].join('\n');
  return { title: `${o.at.title} (${o.item})`, body };
}

/** What stands in for a path that holds a private term, wherever the queue would print it. */
export const HIDDEN_PATH = 'a file whose path holds a private term';

/**
 * The rejection for a branch whose commits the classification check refused (HITLD-824). A path
 * that holds a private term is never printed: not in `files`, not in `output` (which the merge
 * prints as `problems`), not in the follow-up, and so not in the ledger's note. When a term is
 * found, the follow-up says where, by kind and line (a path, by its role), and also names every
 * other refusal on the branch, so none goes untold.
 * @param {string} item @param {import('../guard/classification.mjs').Refused[]} refused
 * @param {import('../guard/private-terms.mjs').Matcher[]} terms
 * @returns {{ reason: 'classification', files: string[], output: string, message?: string }}
 */
export function classificationRejection(item, refused, terms) {
  /** @param {string} path */
  const shown = (path) =>
    terms.length && findTerms(path, terms, { limit: 1 }).length ? HIDDEN_PATH : path;
  /** @param {import('../guard/classification.mjs').Refused} r */
  const line = (r) => `${shown(r.path)}: ${r.message}`;
  const files = [
    ...new Set(
      refused
        .filter((x) => !x.commit)
        .map((x) => x.path)
        .filter((p) => shown(p) === p),
    ),
  ];
  const out = {
    reason: /** @type {const} */ ('classification'),
    files,
    output: refused.map(line).join('\n'),
  };
  const termed = refused.filter(isTermRefusal);
  if (!termed.length) return out;
  // A message or a file's content names its line; a path that holds a term names none.
  const where = termed.map((r) =>
    r.line
      ? `${shown(r.path)}, ${r.message}`
      : `the path of a file the branch adds or changes holds a private ${r.kind ?? 'term'} from the private term list`,
  );
  const others = refused.filter((r) => !isTermRefusal(r));
  const also = others.length
    ? ` The queue also refuses the branch for these: ${others.map(line).join('; ')}. A file above the repository's classification ceiling belongs in the private store, out of every commit on the branch; lowering a classification is the owner's decision, so if one is wrong, say so under questions.`
    : '';
  return {
    ...out,
    message: `The queue checked your branch's diff and commit messages against the private term list before presenting the pull request for ${item}, and found a private term: ${where.join('; ')}. The pull request is not presented. Write each again by role, never by name. The branch's history holds every commit, so a later commit does not clear one: replacing commits on a pushed branch is not your call, so say under questions which commits hold it and the owner decides.${also}`,
  };
}

/**
 * The squash commit's message: the trailers the branch's own commits carry (the queue's updates
 * aside), the item's at least, and the owner's sign-off when they approved it or when the merge
 * was delegated; a delegated one adds a Delegated-by trailer naming the owner's decision. An
 * approval the chief of staff gave under the owner's delegation (HITLD-872) keeps the owner's
 * sign-off as their standing certification of origin (HITLD-1095) and adds Approved-by naming the
 * acting role, Delegated-by naming the decision and Reviewed-by naming the independent reviewer.
 * @param {{ dir: string, base: string, head: string, item: string | null, signedOffBy?: string | null,
 *   delegatedBy?: string | null, approval?: DelegatedApproval | null }} o item: null for a branch no
 *   dispatch claimed (a tracker-only pull request), which then gets no Work-Item of its own
 */
export function squashMessage(o) {
  const raw = git(o.dir, [
    'log',
    '--no-merges',
    '--reverse',
    '--format=%B%x00',
    `${o.base}..${o.head}`,
  ]).out;
  /** @type {Map<string, string[]>} */
  const found = new Map(SQUASH_TRAILERS.map((k) => [k, []]));
  for (const message of raw.split('\0')) {
    for (const line of message.split('\n')) {
      const m = /^([A-Za-z-]+):[ \t]*(\S.*?)[ \t]*$/.exec(line);
      const values = m ? found.get(m[1]) : undefined;
      if (m && values && !values.includes(m[2])) values.push(m[2]);
    }
  }
  if (!found.get('Work-Item')?.length && o.item) found.set('Work-Item', [o.item]);
  const lines = [...found].flatMap(([k, vs]) => vs.map((v) => `${k}: ${v}`));
  if (o.signedOffBy) lines.push(`Signed-off-by: ${o.signedOffBy}`);
  const a = o.approval;
  if (o.signedOffBy && a?.delegated_by) {
    lines.push(`Approved-by: ${a.approved_by}`, `Delegated-by: ${a.delegated_by}`);
    if (a.reviewed_by) lines.push(`Reviewed-by: ${a.reviewed_by}`);
  } else if (o.signedOffBy && o.delegatedBy) lines.push(`Delegated-by: ${o.delegatedBy}`);
  return lines.join('\n');
}

/**
 * Whether an approval still covers a head: the head approved, or that head followed only by the
 * queue's own updates.
 * @param {string} dir @param {PullState} s @param {number} number @param {string} head
 */
export function approvalHolds(dir, s, number, head) {
  const a = s.approval;
  if (!a || a.number !== number) return false;
  if (a.head === head) return true;
  if (!isAncestor(dir, a.head, head)) return false;
  const after = git(dir, ['rev-list', '--first-parent', `${a.head}..${head}`])
    .out.split('\n')
    .filter(Boolean);
  return after.every((c) => s.updates.includes(c));
}

/**
 * Whether an approval recorded before the queue presented the pull request (HITLD-821) covers the
 * head the queue would present now: the same pull request, and the head approved, or that head
 * followed only by merges of main whose result is exactly what git makes of it. Every commit after
 * the approved head on the branch must be a merge whose other parents main holds, and the head's
 * tree must be the tree `git merge-tree --write-tree` gives for the approved head and the newest
 * main commit the head holds. A merge with a conflict, a conflict resolution, or any other change
 * made in the merge (an approved change moved elsewhere, say) drops the approval, and the owner is
 * asked about the head as it is. A git that cannot run the check drops it too.
 * @param {string} dir @param {Approval} a @param {number} number @param {string} head
 * @param {string} main the commit main is at
 */
export function aheadHolds(dir, a, number, head, main) {
  if (a.number !== number) return false;
  if (a.head === head) return true;
  if (!isAncestor(dir, a.head, head)) return false;
  const after = git(dir, ['rev-list', '--first-parent', '--parents', `${a.head}..${head}`])
    .out.split('\n')
    .filter(Boolean)
    .map((l) => l.split(' '));
  const mergesOfMain = after.every(
    ([, , ...others]) => others.length > 0 && others.every((c) => isAncestor(dir, c, main)),
  );
  if (!mergesOfMain) return false;
  const merged = git(dir, ['merge-base', head, main]);
  if (!merged.ok) return false;
  const clean = git(dir, ['merge-tree', '--write-tree', a.head, merged.out]);
  const tree = git(dir, ['rev-parse', `${head}^{tree}`]);
  return clean.ok && tree.ok && clean.out.split('\n')[0] === tree.out;
}

/**
 * One pass of the pull-request queue over the waiting entries (the steps above). It changes only
 * branches on the remote and pull requests; main moves only by GitHub's squash merge, and after one
 * this clone's main is fast-forwarded to it (bringUpToMain).
 * @param {{ repoRoot: string, entries: Entry[], settings: PullSettings, policy: Record<string, any>,
 *   github: GitHub, state: PullQueueState, evidence?: (item: string) => string[],
 *   exec?: Exec, now?: () => Date, owns?: (branch: string) => boolean }} r owns: whether a branch is
 *   the queue's (a dispatch's, queueBranch); an approval recorded ahead for one that is not (an
 *   item-less publish branch) is never dropped here. Every branch when not given
 */
export async function runPullRequestQueue(r) {
  const s = r.settings;
  const exec = r.exec ?? shellExec;
  const now = r.now ?? (() => new Date());
  const remote = s.remote;
  const mainRef = `refs/remotes/${remote}/${s.mainBranch}`;
  /** Approvals recorded before a presentation, by branch: this pass applies or drops them. */
  const approvedAhead = { ...r.state.approved_ahead };
  /** @type {PullQueueState} */
  const state = { ...r.state, branches: { ...r.state.branches }, approved_ahead: approvedAhead };
  const result = {
    /** @type {PullMerged[]} */
    merged: [],
    /** @type {PullRejected[]} */
    rejected: [],
    /** @type {PullWaiting[]} */
    pending: [],
    /** Pull requests whose named checks ran past the timeout: the queue went on without them.
     * @type {PullWaiting[]} */
    stalled: [],
    /** @type {Presented[]} */
    awaiting_owner: [],
    /** Approvals recorded before the queue presented a pull request (HITLD-821): applied to the
     * head it presents, or dropped because the head moved by more than a merge of main.
     * Expired: dropped unused, its branch sent back or nothing waiting.
     * @type {{ applied: AheadOutcome[], dropped: AheadOutcome[], expired: AheadExpired[] }} */
    ahead: { applied: [], dropped: [], expired: [] },
    /** Branches the queue brought up to date with main and pushed; their checks run again.
     * @type {{ item: string, branch: string, number: number, commit: string, rebuilt: boolean }[]} */
    updated: [],
    main: { before: '', after: '' },
    /** After a merge: whether this clone's main was brought up to the fetched main (HITLD-839).
     * @type {ReturnType<typeof bringUpToMain> | undefined} */
    checkout: undefined,
    /** Each run of env.worktree_setup, and how many updated branches reused the last run: setup
     * runs on the branch it rebuilds, again only where the dependency files changed (HITLD-1054).
     * @type {{ runs: import('../env/setup-gap.mjs').SetupRun[], reused: number }} */
    setup: { runs: [], reused: 0 },
    /** @type {{ kind: 'fetch' | 'push' | 'update', message: string } | null} */
    incident: null,
    state,
  };
  if (!s.checks.length) {
    throw new Error(
      'policy merge.pull_request.checks is empty: with merge.via pull-request the queue waits for the checks it names, and with none it could not keep main green, so it will not merge',
    );
  }
  // Main and every waiting branch in one fetch: one round trip, not one per branch. It fails as a
  // whole when one branch is not on the remote yet; then main is fetched alone, and each branch
  // on its own below, as before.
  const branchRefspecs = [...new Set(r.entries.map((e) => e.branch))].map(
    (b) => `+refs/heads/${b}:refs/remotes/${remote}/${b}`,
  );
  const together = branchRefspecs.length
    ? git(r.repoRoot, [
        'fetch',
        '--quiet',
        remote,
        `+refs/heads/${s.mainBranch}:${mainRef}`,
        ...branchRefspecs,
      ])
    : null;
  const allFetched = together?.ok === true;
  const fetched = allFetched
    ? /** @type {{ ok: boolean, out: string, err: string }} */ (together)
    : git(r.repoRoot, ['fetch', '--quiet', remote, `+refs/heads/${s.mainBranch}:${mainRef}`]);
  if (!fetched.ok) {
    result.incident = { kind: 'fetch', message: `fetching ${s.mainBranch}: ${fetched.err}` };
    return result;
  }
  let main = gitOk(r.repoRoot, ['rev-parse', mainRef]);
  result.main.before = main;
  result.main.after = main;
  // Branches no longer waiting are no longer the queue's.
  const waitingBranches = new Set(r.entries.map((e) => e.branch));
  for (const b of Object.keys(state.branches))
    if (!waitingBranches.has(b)) delete state.branches[b];
  /** @param {string} branch @param {AheadExpired['why']} why */
  const expire = (branch, why) => {
    const a = approvedAhead[branch];
    if (!a) return;
    delete approvedAhead[branch];
    result.ahead.expired.push({
      branch,
      number: a.number,
      approved_head: a.head,
      by: a.by,
      at: a.at,
      why,
    });
  };
  /** @type {Presented[]} */
  const presented = [];
  if (!r.entries.length) {
    state.presented = null;
    // Only the queue's own branches: an item-less publish branch's approval is hitld merge
    // --tracker-only's to use, and a pass with nothing waiting does not drop it (HITLD-871).
    const owns = r.owns ?? (() => true);
    for (const b of Object.keys(approvedAhead)) if (owns(b)) expire(b, 'nothing_waiting');
    return result;
  }

  const dir = mkdtempSync(join(tmpdir(), 'hitld-merge-pr-'));
  gitOk(r.repoRoot, ['worktree', 'add', '--detach', '--force', dir, main]);
  try {
    // Setup runs on the branch the queue rebuilds, never on main's tip alone: a branch that adds a
    // package or changes the lockfile is rebuilt with its own dependencies (HITLD-1054).
    const dependencyNames = new Set(s.dependencyFiles ?? dependencyFileNames(r.policy));
    const setup = worktreeSetup({ dir, commands: s.setup ?? [], names: dependencyNames, exec });
    result.setup = setup.record;
    const rebuilds = s.generated.some((g) => g.regenerate);
    /** @param {string} sha */
    const checkout = (sha) => gitOk(dir, ['checkout', '--detach', '--force', '--quiet', sha]);
    const rejectedNow = new Set();
    /** @param {Entry} e @param {Omit<PullRejected, 'item' | 'branch' | 'dispatch'>} why */
    const reject = (e, why) => {
      result.rejected.push({
        item: e.item,
        branch: e.branch,
        ...why,
        ...(e.dispatch ? { dispatch: e.dispatch } : {}),
      });
      rejectedNow.add(e.item);
      delete state.branches[e.branch];
      // An approval given before the presentation is not kept for what the executor sends next.
      expire(e.branch, 'rejected');
    };
    // A pull request still running its checks, or one just updated, holds the merges after it.
    let held = false;

    for (const e of dependencyOrder(r.entries)) {
      if ((e.needs ?? []).some((n) => rejectedNow.has(n))) {
        reject(e, { reason: 'needs_rejected' });
        continue;
      }
      const branchRef = `refs/remotes/${remote}/${e.branch}`;
      const got = allFetched
        ? { ok: true }
        : git(r.repoRoot, ['fetch', '--quiet', remote, `+refs/heads/${e.branch}:${branchRef}`]);
      if (!got.ok) {
        // Only this checkout has it: push it, never forced.
        if (!git(r.repoRoot, ['rev-parse', '--verify', '--quiet', `refs/heads/${e.branch}`]).ok) {
          reject(e, { reason: 'missing' });
          continue;
        }
        const pushed = git(r.repoRoot, [
          'push',
          '--quiet',
          remote,
          `refs/heads/${e.branch}:refs/heads/${e.branch}`,
        ]);
        if (!pushed.ok) {
          result.incident = { kind: 'push', message: `pushing ${e.branch}: ${pushed.err}` };
          break;
        }
        gitOk(r.repoRoot, ['fetch', '--quiet', remote, `+refs/heads/${e.branch}:${branchRef}`]);
      }
      let head = gitOk(r.repoRoot, ['rev-parse', branchRef]);
      const base = gitOk(r.repoRoot, ['merge-base', main, head]);
      checkout(head);

      // The guards the local queue runs whatever the policy says.
      // With the private term list's terms, this is the check hitld publish check runs, on every
      // file each commit changes and each commit's message, before the pull request is presented.
      const guard = checkCommits(dir, base, head, s.classification ?? STRICT);
      if (guard.refused.length) {
        reject(e, classificationRejection(e.item, guard.refused, s.classification?.terms ?? []));
        continue;
      }
      const duplicates = s.trackerCheck?.(dir) ?? [];
      if (duplicates.length) {
        reject(e, {
          reason: 'duplicate_id',
          output: duplicates.join('\n'),
          message: `Your branch holds two tracker items with one ID: ${duplicates.join('; ')}. Give the item your branch adds a new ID (only the orchestrator creates items) and take the duplicate out of the branch.`,
        });
        continue;
      }
      const kbErrors = s.kbCheck?.(dir) ?? [];
      if (kbErrors.length) {
        reject(e, {
          reason: 'knowledge_base',
          output: kbErrors.join('\n'),
          message: kbMessage('', kbErrors),
        });
        continue;
      }
      const diff = changedFiles(dir, main, head);
      const changed = diff.paths;
      // The checks this change waits for: the named ones, and a conditional one it calls for.
      const checks = checksFor(changed, s);
      if (changed.includes(QUARANTINE_PATH)) {
        reject(e, {
          reason: 'quarantine',
          files: [QUARANTINE_PATH],
          message: `Your branch changes ${QUARANTINE_PATH}. Only the orchestrator quarantines a test, and only on evidence; take the change out of the branch. If a test is flaky, say so in your report, with the rerun that shows it.`,
        });
        continue;
      }
      const at = s.itemAt(dir, e.item);
      if (!at || at.state !== 'done') {
        reject(e, {
          reason: 'not_closed',
          message: `Your branch does not close ${e.item}${at ? ` (it is ${at.state ?? 'without a state'})` : ' (the item is not in it)'}. Run hitld work close ${e.item} in the branch, as the last change, so the close lands in the same pull request.`,
        });
        continue;
      }

      // The pull request, opened or brought up to date, its text checked before it is posted.
      const text = pullRequestText({
        item: e.item,
        at,
        evidence: r.evidence?.(e.item) ?? [],
        checks,
      });
      const terms = s.classification?.terms ?? [];
      const found = [
        ...findTerms(text.title, terms).map((m) => matchMessage(m, 'title')),
        ...findTerms(text.body, terms).map((m) => matchMessage(m, 'body')),
      ];
      if (found.length) {
        reject(e, {
          reason: 'publish',
          output: found.join('\n'),
          message: `The pull request for ${e.item}, written from the item and your report, holds a private term (${found.join('; ')}). Write it again by role in the item or your report, and check it with hitld publish check.`,
        });
        continue;
      }
      let pr = r.github.findPull(e.branch, s.mainBranch);
      pr = pr
        ? r.github.updatePull(pr.number, text)
        : r.github.createPull({ head: e.branch, base: s.mainBranch, ...text });
      const known = state.branches[e.branch];
      /** @type {PullState} */
      const ps = {
        item: e.item,
        number: pr.number,
        url: pr.url,
        head,
        since:
          known && known.head === head && known.number === pr.number
            ? known.since
            : now().toISOString(),
        updates: known?.number === pr.number ? known.updates : [],
        ...(known?.approval ? { approval: known.approval } : {}),
        ...(known?.refused_behind === head ? { refused_behind: head } : {}),
      };
      state.branches[e.branch] = ps;
      const info = {
        item: e.item,
        branch: e.branch,
        number: pr.number,
        url: pr.url,
        ...(e.dispatch ? { dispatch: e.dispatch } : {}),
      };

      // The named checks, and only those.
      const reported = r.github.checks(head);
      /** @type {Check[]} */
      const named = checks.map((name) => {
        const hits = reported.filter((c) => c.name === name);
        const url = hits.find((c) => c.url)?.url;
        /** @type {Check['state']} */
        const state = hits.some((c) => c.state === 'failure')
          ? 'failure'
          : hits.length && hits.every((c) => c.state === 'success')
            ? 'success'
            : 'pending';
        return { name, state, ...(url ? { url } : {}) };
      });
      const failed = named.filter((c) => c.state === 'failure');
      if (failed.length) {
        reject(e, {
          reason: 'checks',
          checks: failed,
          number: pr.number,
          url: pr.url,
          message: `The checks ${failed.map((c) => `"${c.name}"`).join(', ')} failed on your pull request ${pr.url}${failed.some((c) => c.url) ? ` (${failed.flatMap((c) => (c.url ? [c.url] : [])).join(', ')})` : ''}. Fix it on your branch and push it; never force-push.`,
        });
        continue;
      }
      const pendingNames = named.filter((c) => c.state === 'pending').map((c) => c.name);
      if (pendingNames.length) {
        const waited = Math.max(0, now().getTime() - Date.parse(ps.since));
        const w = { ...info, head, checks: pendingNames, waited_ms: waited };
        if (waited > s.checkTimeoutMinutes * 60_000) result.stalled.push(w);
        else {
          result.pending.push(w);
          held = true;
        }
        continue;
      }

      // Green. Whether it waits for the owner is decided from its paths alone. One that does not
      // wait merges under the owner's delegation when the policy names it, with their sign-off;
      // with none of theirs known yet, it waits for them after all.
      const waits = pullRequestWaits(changed, r.policy, diff.links);
      const owner = r.policy.merge?.mode === 'owner';
      // A change to a decision's answer merges without asking only as rights answer recorded it
      // (decision HITLD-310); one that does not match waits for the owner.
      const unverified =
        !waits && owner
          ? unverifiedAnswers({ dir, base, head, paths: changed, events: s.answers ?? [] })
          : [];
      // In the tracker, a merge without the owner changes only the branch's own item, and a
      // decision only by its recorded answer; anything else waits, and a promotion out of
      // proposed is refused (HITLD-871).
      const scope =
        !waits && owner
          ? delegatedTrackerScope({
              dir,
              base,
              head,
              paths: changed,
              workDir: s.workDir,
              claimed: e.item,
              dispatch: e.dispatch ?? null,
              unverified: unverified.map((x) => x.path),
              events: s.answers ?? [],
              layout: s.layout ?? null,
              ...(s.asked ? { asked: s.asked } : {}),
            })
          : { waits: [], refused: [] };
      if (scope.refused.length) {
        reject(e, {
          reason: 'owner_state',
          files: scope.refused.map((x) => x.path),
          output: scope.refused.map((x) => x.why).join('\n'),
          number: pr.number,
          url: pr.url,
          message: `Your branch makes a change in the tracker that only the owner's decision makes: ${scope.refused.map((x) => x.why).join('; ')}. Take it out of the branch; if the item should be promoted, say so under questions.`,
        });
        continue;
      }
      const delegatedBy = !waits && owner ? (s.delegatedBy ?? null) : null;
      const noSignoff = Boolean(delegatedBy) && !state.owner_signoff;
      const holds = waits || noSignoff || unverified.length > 0 || scope.waits.length > 0;
      let approved = holds && approvalHolds(dir, ps, pr.number, head);
      // A delegated approval holds only while its delegation covers the pull request (HITLD-872):
      // one whose entry was removed, narrowed past these files or let end since it was given is
      // dropped, and the pull request waits for the owner's own yes.
      const lapsed = ps.approval?.delegated_by
        ? delegationLapsed(r.policy, ps.approval.delegated_by, changed, now())
        : null;
      if (approved && lapsed) {
        delete ps.approval;
        approved = false;
      }
      // An approval given before this point (HITLD-821) is used here, where the queue would put
      // the pull request to the owner, once: applied to this head, or dropped.
      const ahead = holds ? approvedAhead[e.branch] : undefined;
      if (ahead) {
        delete approvedAhead[e.branch];
        const outcome = {
          ...info,
          approved_head: ahead.head,
          head,
          by: ahead.by,
          at: ahead.at,
          presented_at: now().toISOString(),
        };
        if (!approved && aheadHolds(dir, ahead, pr.number, head, main)) {
          ps.approval = { ...ahead, head, ahead: ahead.head };
          approved = true;
          result.ahead.applied.push(outcome);
        } else if (!approved) result.ahead.dropped.push(outcome);
      }
      if (holds && !approved) {
        const shown = {
          ...info,
          head,
          changed,
          checks: [...checks],
          ...(diff.links.length ? { links: diff.links } : {}),
          ...(noSignoff ? { no_signoff: /** @type {const} */ (true) } : {}),
          ...(unverified.length ? { answer_unverified: unverified } : {}),
          ...(scope.waits.length ? { outside_claim: scope.waits } : {}),
        };
        presented.push(shown);
        result.awaiting_owner.push(shown);
        continue;
      }
      if (held) continue;

      // Behind main only by tracker changes the branch does not touch: merged as it is, its
      // checks not run again (HITLD-777), unless GitHub refused that once for this head.
      const behind =
        !isAncestor(dir, main, head) &&
        !(ps.refused_behind !== head && trackerOnlyBehind(dir, base, main, changed));
      if (behind) {
        // Behind main: merge main in, rebuild, push, and check again.
        const merged = git(dir, [
          'merge',
          '--no-edit',
          '--quiet',
          '-m',
          `merge queue: bring ${e.branch} up to date with ${s.mainBranch}`,
          main,
        ]);
        if (!merged.ok) {
          const files = git(dir, ['diff', '--name-only', '--diff-filter=U'])
            .out.split('\n')
            .filter(Boolean);
          git(dir, ['merge', '--abort']);
          if (!files.length) {
            // Not a conflict: git could not merge at all (no committer identity, say). Nothing is
            // the executor's to fix, so nothing is sent back; the queue stops and says why.
            result.incident = {
              kind: 'update',
              message: `merging ${s.mainBranch} into ${e.branch} failed without a conflict: ${merged.err || merged.out}`,
            };
            break;
          }
          reject(e, {
            reason: 'conflict',
            files,
            number: pr.number,
            url: pr.url,
            message: `Merge ${s.mainBranch} into your branch: it conflicts with merged work in ${files.join(', ') || 'your branch'}. Keep both intents (merge, never rebase or force-push); if they contradict, say so under questions.`,
          });
          continue;
        }
        const added = [gitOk(dir, ['rev-parse', 'HEAD'])];
        let rebuilt = false;
        // Setup before the rebuild, on the branch with main merged in: again only when its
        // dependency files differ from the last run's. A failure is the branch's when it changes
        // them, and says so; otherwise nothing is the executor's to fix.
        /** @type {import('../env/setup-gap.mjs').SetupOutcome} */
        const ready = rebuilds ? setup.ensure(added[0], 'batch') : { ok: true, ran: false };
        if (!ready.ok) {
          const own = dependencyChanges(dir, main, added[0], dependencyNames);
          if (!own.length) {
            throw new Error(
              `the queue worktree's setup failed at "${ready.command}" on ${e.branch}, which changes no dependency file: ${ready.output}`,
            );
          }
          reject(e, {
            reason: 'setup',
            files: own,
            output: ready.output,
            number: pr.number,
            url: pr.url,
            message: dependencySetupMessage({
              files: own,
              command: ready.command,
              where: `your branch with ${s.mainBranch} merged in`,
              output: ready.output,
            }),
          });
          continue;
        }
        for (const g of s.generated) {
          if (!g.regenerate) continue;
          const out = exec(g.regenerate, dir, {});
          if (!out.ok) throw new Error(`regenerating ${g.globs.join(', ')} failed: ${out.output}`);
        }
        if (stageAll(dir)) {
          gitOk(dir, [
            'commit',
            '--quiet',
            '--no-verify',
            '-m',
            `merge queue: rebuild generated files (${e.item})`,
          ]);
          added.push(gitOk(dir, ['rev-parse', 'HEAD']));
          rebuilt = true;
        }
        const fresh = gitOk(dir, ['rev-parse', 'HEAD']);
        // The queue's own commits skip hooks, so the rule runs on them directly.
        const again = checkCommits(dir, head, fresh, s.classification ?? STRICT);
        if (again.refused.length) {
          reject(e, classificationRejection(e.item, again.refused, s.classification?.terms ?? []));
          continue;
        }
        const pushed = git(dir, ['push', '--quiet', remote, `HEAD:refs/heads/${e.branch}`]);
        if (!pushed.ok) {
          // The branch moved on the remote meanwhile: the next pass starts from it.
          result.pending.push({ ...info, head, checks: [...checks], waited_ms: 0 });
          held = true;
          continue;
        }
        gitOk(r.repoRoot, ['fetch', '--quiet', remote, `+refs/heads/${e.branch}:${branchRef}`]);
        head = fresh;
        const { refused_behind: _, ...kept } = ps;
        state.branches[e.branch] = {
          ...kept,
          head,
          since: now().toISOString(),
          updates: [...ps.updates, ...added],
        };
        result.updated.push({
          item: e.item,
          branch: e.branch,
          number: pr.number,
          commit: head,
          rebuilt,
        });
        held = true;
        continue;
      }

      // Up to date and green: squash-merge it, only while the head is still the one checked.
      const delegated = !approved && delegatedBy && state.owner_signoff ? delegatedBy : null;
      const signedOffBy = approved
        ? (ps.approval?.signed_off_by ?? null)
        : delegated
          ? (state.owner_signoff ?? null)
          : null;
      const done = r.github.mergePull(pr.number, {
        sha: head,
        title: `${text.title} (#${pr.number})`,
        message: squashMessage({
          dir,
          base: main,
          head,
          item: e.item,
          signedOffBy,
          delegatedBy: delegated,
          approval: approved ? ps.approval : null,
        }),
      });
      if (!done.merged) {
        // One left behind main that GitHub would not merge (a protected main can require it up
        // to date) is brought up to date on the next pass, as before.
        if (!isAncestor(dir, main, head))
          state.branches[e.branch] = { ...ps, refused_behind: head };
        result.pending.push({ ...info, head, checks: [], waited_ms: 0 });
        held = true;
        continue;
      }
      const again = git(r.repoRoot, [
        'fetch',
        '--quiet',
        remote,
        `+refs/heads/${s.mainBranch}:${mainRef}`,
      ]);
      if (!again.ok) {
        result.incident = {
          kind: 'fetch',
          message: `fetching ${s.mainBranch} after #${pr.number}: ${again.err}`,
        };
        break;
      }
      main = gitOk(r.repoRoot, ['rev-parse', mainRef]);
      result.main.after = main;
      const a = approved ? ps.approval : undefined;
      result.merged.push({
        ...info,
        commit: done.sha,
        tip: head,
        signed_off: Boolean(signedOffBy),
        changed,
        approval: a
          ? {
              at: a.at,
              presented_at: a.presented_at ?? null,
              as_presented: a.as_presented ?? true,
              ...delegatedOf(a),
            }
          : null,
        delegated_by: delegated,
      });
      delete state.branches[e.branch];
      delete approvedAhead[e.branch];
    }
  } finally {
    git(r.repoRoot, ['worktree', 'remove', '--force', dir]);
    rmSync(dir, { recursive: true, force: true });
    git(r.repoRoot, ['worktree', 'prune']);
  }
  state.presented = presented.length ? { at: now().toISOString(), branches: presented } : null;
  if (result.merged.length) result.checkout = bringUpToMain(r.repoRoot, s.mainBranch, mainRef);
  return result;
}

/**
 * Bring this clone's main up to the main the queue fetched after a merge, as the local queue moves
 * it (HITLD-839): the squash lands on the remote, and a checkout left behind still reads each
 * merged item as planned. Only a fast-forward: where main is checked out (this checkout or another
 * worktree), `git merge --ff-only` there, which refuses rather than overwrite a local change; where
 * it is not, the branch ref alone. A main with commits of its own, or a refused merge, stays where
 * it is, and says why; the planner reads the fetched main's closes either way (dispatch/items.mjs).
 * @param {string} repoRoot @param {string} mainBranch @param {string} mainRef the fetched main
 * @returns {{ moved: boolean, from: string | null, to: string, why?: string }}
 */
export function bringUpToMain(repoRoot, mainBranch, mainRef) {
  const to = gitOk(repoRoot, ['rev-parse', mainRef]);
  const local = git(repoRoot, ['rev-parse', '--verify', '--quiet', `refs/heads/${mainBranch}`]);
  if (!local.ok) return { moved: false, from: null, to, why: `there is no local ${mainBranch}` };
  const from = local.out;
  if (from === to) return { moved: false, from, to, why: 'already up to date' };
  if (!isAncestor(repoRoot, from, to)) {
    return { moved: false, from, to, why: `${mainBranch} has commits ${mainRef} does not` };
  }
  const where = git(repoRoot, ['worktree', 'list', '--porcelain'])
    .out.split('\n\n')
    .find((block) => block.split('\n').includes(`branch refs/heads/${mainBranch}`))
    ?.match(/^worktree (.*)$/m)?.[1];
  const moved = where
    ? git(where, ['merge', '--ff-only', '--quiet', to])
    : git(repoRoot, ['update-ref', `refs/heads/${mainBranch}`, to, from]);
  return moved.ok
    ? { moved: true, from, to }
    : { moved: false, from, to, why: moved.err || moved.out || 'git refused the fast-forward' };
}

/**
 * Record the owner's approval of presented pull requests in the state: `all`, or the names given
 * (branch or item). Each must be presented, with its head unmoved since. Returns the approvals made,
 * or what refused them; the state is changed only when nothing is refused. The sign-off given is
 * kept as the owner's latest (owner_signoff), for merges under their delegation. With `delegated`,
 * the approval is the chief of staff's under the owner's delegation (HITLD-872): `refuse` says why a
 * chosen pull request falls outside it, which refuses them all, and the sign-off given is not kept
 * as the owner's latest, since the owner gave no approval here.
 * @param {{ state: PullQueueState, all?: boolean, names?: string[], signedOffBy: string, by: string, at: string,
 *   heads: (branch: string) => string | null, delegated?: DelegatedApproval,
 *   refuse?: (b: Presented) => import('./delegation.mjs').DelegationRefusal | null }} o
 * @returns {{ approved: Presented[], refused: { unknown: string[], moved: string[],
 *   delegation?: { branch: string, refusal: import('./delegation.mjs').DelegationRefusal }[] } | null }}
 */
export function approvePulls(o) {
  const shown = o.state.presented?.branches ?? [];
  const names = o.names ?? [];
  /** @type {string[]} */
  const unknown = [];
  /** @type {Presented[]} */
  const chosen = [];
  if (o.all) chosen.push(...shown);
  else {
    if (!names.length) unknown.push('(none named)');
    for (const n of names) {
      const hit = shown.filter((b) => b.branch === n || b.item === n);
      if (hit.length === 1) chosen.push(hit[0]);
      else unknown.push(n);
    }
  }
  if (!chosen.length && !unknown.length) unknown.push('(nothing presented)');
  const moved = chosen.filter((b) => o.heads(b.branch) !== b.head).map((b) => b.branch);
  if (unknown.length || moved.length) return { approved: [], refused: { unknown, moved } };
  const outside = o.refuse
    ? chosen.flatMap((b) => {
        const refusal = /** @type {NonNullable<typeof o.refuse>} */ (o.refuse)(b);
        return refusal ? [{ branch: b.branch, refusal }] : [];
      })
    : [];
  if (outside.length) return { approved: [], refused: { unknown, moved, delegation: outside } };
  // A delegated approval carries the sign-off the owner's own latest approval recorded, read from
  // the state as it is here (under the short lock, HITLD-1077), not from a read made before it: an
  // owner's approval since then may have recorded another (HITLD-1143 follow-up).
  const recorded = o.state.owner_signoff ?? null;
  if (o.delegated && recorded !== o.signedOffBy) {
    const refusal = recorded
      ? {
          code: 'signoff-mismatch',
          message: `the owner's recorded sign-off is now ${recorded}, not ${o.signedOffBy}: a delegated approval carries only the one their latest approval recorded; run it again. Nothing was approved`,
        }
      : {
          code: 'no-signoff',
          message:
            "no sign-off of the owner's is recorded: a delegated approval carries only the one the owner's own latest approval recorded; put the pull request to the owner. Nothing was approved",
        };
    return {
      approved: [],
      refused: { unknown, moved, delegation: chosen.map((b) => ({ branch: b.branch, refusal })) },
    };
  }
  const asPresented = chosen.length === shown.length;
  for (const b of chosen) {
    const ps = o.state.branches[b.branch];
    if (!ps) continue;
    ps.approval = {
      number: b.number,
      head: b.head,
      signed_off_by: o.signedOffBy,
      at: o.at,
      by: o.by,
      ...(o.state.presented?.at ? { presented_at: o.state.presented.at } : {}),
      as_presented: asPresented,
      ...(o.delegated ? delegatedOf(o.delegated) : {}),
    };
  }
  // The sign-off the owner gave here is the one a merge under their delegation carries.
  if (chosen.length && !o.delegated) o.state.owner_signoff = o.signedOffBy;
  return { approved: chosen, refused: null };
}

/**
 * Record the owner's approval of one pull request's head before the queue presents it (HITLD-821):
 * the owner answered from the pull request itself, so the approval need not wait a round trip for
 * the presentation. It needs an open pull request whose head is the one approved; the queue
 * applies it when it would present that head, or that head followed only by merges of main
 * (aheadHolds), and drops it otherwise. The state is changed only when nothing is refused; the
 * sign-off given is kept as the owner's latest, as approvePulls keeps it.
 * @param {{ state: PullQueueState, branch: string, head: string,
 *   pull: import('./github.mjs').PullRequest | null, signedOffBy: string, by: string, at: string }} o
 * @returns {{ refused: 'no_pull_request' | 'moved' | null }}
 */
export function approveAhead(o) {
  if (!o.pull || o.pull.state !== 'open') return { refused: 'no_pull_request' };
  if (o.pull.head !== o.head) return { refused: 'moved' };
  o.state.approved_ahead = {
    ...o.state.approved_ahead,
    [o.branch]: {
      number: o.pull.number,
      head: o.head,
      signed_off_by: o.signedOffBy,
      at: o.at,
      by: o.by,
      as_presented: true,
    },
  };
  o.state.owner_signoff = o.signedOffBy;
  return { refused: null };
}

/**
 * The trust events for merged pull requests (design 14.2): for each the owner approved, a
 * merge-approval per area it changes, with the latency from its presentation to the approval and
 * whether the owner took what was presented; for one the chief of staff approved under their
 * delegation (HITLD-872), the same with the acting role as decider and the delegating decision as
 * basis (HITLD-1112), which approvalSummary leaves out
 * of the owner's counts (HITLD-1096); for each merged under their delegation, a merge-delegated per
 * area, which a later revert counts against.
 * @param {PullMerged[]} merged @param {Record<string, any>} policy
 * @returns {Record<string, any>[]} events for recordTrustEvent, without schema_version and at
 */
export function pullTrustEvents(merged, policy) {
  return merged.flatMap((m) => trustEventsOf(m, policy));
}

/** @param {PullMerged} m @param {Record<string, any>} policy @returns {Record<string, any>[]} */
function trustEventsOf(m, policy) {
  const found = areasOf(m.changed, policy);
  const areas = found.length ? found : [UNASSIGNED];
  if (m.approval) {
    const a = m.approval;
    const latency = a.presented_at ? Date.parse(a.at) - Date.parse(a.presented_at) : NaN;
    return areas.map((area) => ({
      kind: 'merge-approval',
      area,
      subject: m.item,
      decider: a.delegated_by ? (a.approved_by ?? 'chief-of-staff') : 'owner',
      // The delegating decision is the delegated approval's basis (trust-event version 2, HITLD-1112).
      ...(a.delegated_by ? { basis: a.delegated_by } : {}),
      commit: m.commit,
      ...(Number.isFinite(latency) ? { latency_ms: Math.max(0, latency) } : {}),
      as_presented: a.as_presented,
      ...(a.delegated_by
        ? {
            note: `approved under ${a.delegated_by}${a.reviewed_by ? `, reviewed by ${a.reviewed_by}` : ''}`,
          }
        : {}),
    }));
  }
  if (m.delegated_by) {
    return areas.map((area) => ({
      kind: 'merge-delegated',
      area,
      subject: m.item,
      commit: m.commit,
      note: `merged without asking under ${m.delegated_by}`,
    }));
  }
  return [];
}

/**
 * The command that reverses a squash merge on this path: main moves only through a pull request,
 * so the revert is a branch of its own, and the ledger is told, which counts it against the area.
 * @param {{ item: string, commit: string }} m
 */
export const revertCommand = (m) =>
  `git revert --no-edit ${m.commit} on a branch of its own, merged through a pull request; then hitld ledger append '${JSON.stringify({ event: 'reverted', item: m.item })}'`;

/**
 * The delegation fields of an approval, only those it has.
 * @param {DelegatedApproval} a @returns {DelegatedApproval}
 */
function delegatedOf(a) {
  if (!a.delegated_by) return {};
  return {
    approved_by: a.approved_by ?? 'chief-of-staff',
    delegated_by: a.delegated_by,
    ...(a.reviewed_by ? { reviewed_by: a.reviewed_by } : {}),
    ...(a.review_verdict ? { review_verdict: a.review_verdict } : {}),
  };
}

/** A sign-off line's value: `Name <email>`. @param {string} s */
export const validSignoff = (s) => /^[^<>\n]+\S <[^<>\s@]+@[^<>\s@]+>$/.test(s.trim());
