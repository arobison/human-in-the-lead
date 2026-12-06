// Worktrees (design part 13.2): cut from the tip of the base branch, set up as the project
// declares, and cleaned up without ever losing uncommitted work.

import { spawn } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';
import { copyFileSync, existsSync, lstatSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { CodedError } from '../cli/errors.mjs';
import { parseReport } from '../contract/report.mjs';
import { parseClosing } from '../dispatch/reconcile.mjs';
import { checkHolder, worktreeRoot } from './config.mjs';
import { git, gitOk } from './git.mjs';
import { readLedger } from '../ledger/ledger.mjs';
import { mergedTips, tipsFor } from '../ledger/merged-tips.mjs';
import {
  INCLUDE_FILE,
  copyIncluded,
  listIncluded,
  renderIncluded,
  templateValues,
} from './include.mjs';
import { leasePort } from './ports.mjs';
import { findOutsideLinks, scanWorktree, unlinkOutsideLinks } from './links.mjs';
import { logEvent, readRegistry, updateRegistry } from './registry.mjs';
import { realPath } from './fsx.mjs';
import { killTree, matchProcess } from './proc.mjs';
import { shellSpec, spawnOptions } from './shell.mjs';

/**
 * @typedef {import('./registry.mjs').WorktreeLease} WorktreeLease
 * @typedef {import('./registry.mjs').SetupResult} SetupResult
 * @typedef {import('./config.mjs').EnvSettings} EnvSettings
 * @typedef {import('../ledger/merged-tips.mjs').MergedTip} MergedTip
 * @typedef {object} WorktreeContext
 * @property {import('../store/store.mjs').PrivateStore} store
 * @property {string} repoRoot any directory inside the repository (or one of its worktrees)
 * @property {EnvSettings} settings
 */

/** @param {string} s */
const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'work';

/**
 * @typedef {object} BranchChoice
 * @property {string} branch the name the worktree takes
 * @property {string} wanted the name asked for
 * @property {'free' | 'merged' | 'unmerged' | 'checked-out'} found what the wanted name held
 * @property {'new' | 'reuse' | 'fresh'} chose a new branch under the wanted name, the existing
 *   branch moved forward to the base's tip, or a new branch under a fresh name
 * @property {string} note what was found and chosen, in a sentence
 */

/** The branches checked out in any worktree of the repository. @param {string} repoRoot */
async function checkedOutBranches(repoRoot) {
  const out = new Set();
  for (const line of (await git(['worktree', 'list', '--porcelain'], repoRoot)).split('\n')) {
    if (line.startsWith('branch refs/heads/')) out.add(line.slice('branch refs/heads/'.length));
  }
  return out;
}

/**
 * The tips a branch name has: the local branch and any remote-tracking branch of that name. A
 * remote's name may hold a slash, so a remote-tracking ref counts when it ends in /<name>, under
 * whatever remote. That can count a tip that belongs to another name, which only makes the choice
 * stricter (a fresh name instead of a reuse); it never misses one.
 * @param {string} repoRoot @param {string} name
 */
async function tipsNamed(repoRoot, name) {
  const refs = await git(
    ['for-each-ref', '--format=%(refname) %(objectname)', 'refs/heads', 'refs/remotes'],
    repoRoot,
  );
  /** @type {string[]} */
  const tips = [];
  for (const line of refs.split('\n')) {
    const [ref, sha] = line.split(' ');
    if (!ref || !sha) continue;
    const local = ref === `refs/heads/${name}`;
    const remote = ref.startsWith('refs/remotes/') && ref.endsWith(`/${name}`);
    if (local || remote) tips.push(sha);
  }
  return tips;
}

/**
 * Which branch a new worktree takes (HITLD-194). An item dispatched again after an abandon wants
 * the name its earlier dispatch used. When that branch exists and everything on it is already in
 * `base` (local and remote-tracking tips alike) and no worktree has it checked out, it is reused:
 * moved forward to the base's tip, which loses no commit. Otherwise (it holds unmerged commits, or
 * a kept worktree still has it) it is left exactly as it is and the worktree takes the first free
 * name of <wanted>-2, <wanted>-3, ...
 * @param {string} repoRoot @param {string} wanted @param {string} base
 * @returns {Promise<BranchChoice>}
 */
export async function chooseBranch(repoRoot, wanted, base) {
  const checkedOut = await checkedOutBranches(repoRoot);
  /** @param {string} name @returns {Promise<BranchChoice['found']>} */
  const state = async (name) => {
    const tips = await tipsNamed(repoRoot, name);
    if (!tips.length) return 'free';
    if (checkedOut.has(name)) return 'checked-out';
    for (const tip of tips) {
      if (!(await gitOk(['merge-base', '--is-ancestor', tip, base], repoRoot))) return 'unmerged';
    }
    return 'merged';
  };
  const found = await state(wanted);
  if (found === 'free') {
    return { branch: wanted, wanted, found, chose: 'new', note: `${wanted} is new` };
  }
  if (found === 'merged') {
    return {
      branch: wanted,
      wanted,
      found,
      chose: 'reuse',
      note: `${wanted} already exists with nothing unmerged on it; reusing it from the tip of ${base}`,
    };
  }
  const why =
    found === 'unmerged' ? `holds commits not in ${base}` : 'is checked out in another worktree';
  for (let n = 2; n < 100; n++) {
    const name = `${wanted}-${n}`;
    if ((await state(name)) === 'free') {
      return {
        branch: name,
        wanted,
        found,
        chose: 'fresh',
        note: `${wanted} ${why}, so it is left as it is; this dispatch works on ${name}`,
      };
    }
  }
  throw new CodedError(
    'branch-names-taken',
    `${wanted} ${why}, and ${wanted}-2 to ${wanted}-99 are all taken; delete the ones that are merged or not wanted`,
  );
}

/**
 * Cut a worktree from the tip of `base` (default: policy.json merge.main_branch) on a branch named
 * <branch_prefix>/<ID>-<slug>, or on `branch` when the caller names it. When that name is taken,
 * chooseBranch decides: reuse a branch with nothing unmerged, or take a fresh name. Asking again
 * for a holder that already has one returns it.
 * @param {WorktreeContext} ctx
 * @param {{ holder: string, itemId: string, slug?: string, base?: string, branch?: string,
 *   choice?: BranchChoice }} request choice: what the caller's own chooseBranch found for
 *   `branch`, logged with the event so it says why that name was taken
 * @returns {Promise<{ lease: WorktreeLease, existing: boolean, branch_choice?: BranchChoice }>}
 */
export async function createWorktree(ctx, request) {
  const holder = checkHolder(request.holder);
  checkHolder(request.itemId);
  const base = request.base ?? ctx.settings.mainBranch ?? 'main';
  const wanted =
    request.branch ??
    `${ctx.settings.branchPrefix}/${request.itemId}-${slugify(request.slug ?? 'work')}`;
  if (!(await gitOk(['check-ref-format', '--branch', wanted], ctx.repoRoot))) {
    throw new Error(`"${wanted}" is not a valid branch name`);
  }
  const path = resolve(worktreeRoot(ctx.settings, ctx.repoRoot, ctx.store.root), holder);

  return updateRegistry(ctx.store, async (registry) => {
    const have = registry.worktrees[holder];
    if (have) return { lease: have, existing: true };
    if (existsSync(path)) throw new Error(`${path} already exists and is not leased to ${holder}`);
    mkdirSync(dirname(path), { recursive: true });
    const tip = (await git(['rev-parse', '--verify', `${base}^{commit}`], ctx.repoRoot)).trim();
    const choice = await chooseBranch(ctx.repoRoot, wanted, base);
    const branch = choice.branch;
    const logged = request.choice?.branch === branch ? request.choice : choice;
    // -B only for a branch chooseBranch found fully merged: moving it to the tip loses nothing.
    await git(
      ['worktree', 'add', choice.chose === 'reuse' ? '-B' : '-b', branch, path, tip],
      ctx.repoRoot,
    );
    /** @type {WorktreeLease} */
    const lease = {
      holder,
      path: realPath(path),
      branch,
      repo_root: realPath((await git(['rev-parse', '--show-toplevel'], ctx.repoRoot)).trim()),
      base,
      adopted: false,
      // A name chooseBranch found free (new, or a fresh -N): this lease made the branch, so a
      // failed setup may delete it. A reused branch existed before and is never deleted for it.
      branch_created: choice.chose !== 'reuse',
      state: 'ready',
      created_at: new Date().toISOString(),
    };
    registry.worktrees[holder] = lease;
    logEvent(ctx.store, 'worktree_created', {
      holder,
      branch,
      path: lease.path,
      base,
      tip,
      ...(logged.chose === 'new' ? {} : { branch_found: logged.found, branch_note: logged.note }),
    });
    return { lease, existing: false, branch_choice: choice };
  });
}

/**
 * Take over a worktree the harness created (Claude Code's isolation: worktree). The manager runs
 * setup in it and records it, but never removes it.
 * @param {WorktreeContext} ctx
 * @param {{ holder: string, path: string }} request
 * @returns {Promise<{ lease: WorktreeLease, existing: boolean }>}
 */
export async function adoptWorktree(ctx, request) {
  const holder = checkHolder(request.holder);
  const path = realPath(resolve(ctx.repoRoot, request.path));
  const top = realPath((await git(['rev-parse', '--show-toplevel'], path)).trim());
  if (top !== path) throw new Error(`${path} is not the top of a git worktree`);
  const branch = (await git(['rev-parse', '--abbrev-ref', 'HEAD'], path)).trim();
  const common = resolve(path, (await git(['rev-parse', '--git-common-dir'], path)).trim());
  return updateRegistry(ctx.store, (registry) => {
    const have = registry.worktrees[holder];
    if (have) return { lease: have, existing: true };
    /** @type {WorktreeLease} */
    const lease = {
      holder,
      path,
      branch,
      repo_root: dirname(realPath(common)),
      base: ctx.settings.mainBranch ?? 'main',
      adopted: true,
      state: 'ready',
      created_at: new Date().toISOString(),
    };
    registry.worktrees[holder] = lease;
    logEvent(ctx.store, 'worktree_adopted', { holder, branch, path });
    return { lease, existing: false };
  });
}

const TAIL = 2000;
/**
 * How much of a step's output is held until it is cut to TAIL: enough that any secret up to
 * RAW_KEPT - TAIL characters long which reaches into the tail is whole when it is redacted.
 */
const RAW_KEPT = 64 * 1024;

/**
 * Run one setup command through the shell in a directory: /bin/sh, or on Windows Git's bash
 * (shell.mjs), since the commands are written for a POSIX shell. A timeout stops the command's
 * whole process tree on Windows, where stopping the shell would leave its children running.
 *
 * Trust boundary (design parts 10 and 13.2): `command` is an entry of policy.json
 * env.worktree_setup, a key marked x-hitld-executes. The owner declares it as a shell command and
 * the manager runs it on purpose, so a shell is the declared contract. It reaches here only from a
 * policy that came through loadPolicy's trusted read (owner, mode, no link, inside the repository
 * root) in the primary checkout; runSetup takes no command from its caller.
 * @param {string} command @param {string} cwd @param {NodeJS.ProcessEnv} env @param {number} timeoutMs
 * @returns {Promise<{ exit_code: number | null, ms: number, raw: string, note: string }>} raw: the
 *   last RAW_KEPT characters of its output, which runSetup redacts (on failure) and cuts to TAIL
 */
function runStep(command, cwd, env, timeoutMs) {
  return new Promise((resolveStep) => {
    const started = Date.now();
    let out = '';
    // Owner-declared shell command (env.worktree_setup, x-hitld-executes); see above.
    const spec = shellSpec(command, env);
    const child = spawn(spec.file, spec.args, {
      cwd,
      ...spawnOptions(spec, env),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const note = spec.note ? `note: ${spec.note}\n` : '';
    // One decoder per stream: a character split across two reads is joined, not turned into
    // U+FFFD, so a non-ASCII secret still matches the redactor (HITLD-934).
    const decoders = { out: new StringDecoder('utf8'), err: new StringDecoder('utf8') };
    /** @param {string} text */
    const keep = (text) => {
      out = (out + text).slice(-RAW_KEPT);
    };
    child.stdout.on('data', (/** @type {Buffer} */ d) => keep(decoders.out.write(d)));
    child.stderr.on('data', (/** @type {Buffer} */ d) => keep(decoders.err.write(d)));
    const timer = setTimeout(() => {
      if (process.platform === 'win32' && child.pid) killTree(child.pid);
      else child.kill('SIGTERM');
    }, timeoutMs);
    child.on('error', (e) => {
      clearTimeout(timer);
      resolveStep({ exit_code: null, ms: Date.now() - started, raw: e.message, note });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      keep(decoders.out.end() + decoders.err.end());
      resolveStep({ exit_code: code, ms: Date.now() - started, raw: out, note });
    });
  });
}

/** What a step records: its note, then the end of its output, TAIL characters in all. */
const tailOf = (/** @type {string} */ note, /** @type {string} */ raw) =>
  note + raw.slice(-(TAIL - note.length));

/**
 * Run the project's declared setup in a holder's worktree and record the result. The first failing
 * command stops it. Setup gets no secrets: it runs with the environment it is given, which the
 * caller keeps free of them. The commands are policy's env.worktree_setup and nothing else: a
 * request cannot name its own.
 *
 * A failed setup's output goes into an error message and `hitld env status` (HITLD-934), so it
 * passes through `redact` first: the manager's redactor for the secrets policy declares. Setup is
 * never given them, so this only catches a value a command found on its own.
 * @param {WorktreeContext} ctx
 * @param {{ holder: string, env?: NodeJS.ProcessEnv, timeoutMs?: number,
 *   redact?: () => (text: string) => string }} request
 * @returns {Promise<SetupResult>}
 */
export async function runSetup(ctx, request) {
  const holder = checkHolder(request.holder);
  const lease = readRegistry(ctx.store).worktrees[holder];
  if (!lease) throw new Error(`${holder} has no worktree to set up`);
  const commands = ctx.settings.worktreeSetup;
  /** @type {SetupResult} */
  const result = { ok: true, steps: [] };
  // The git-ignored files `.worktreeinclude` lists, before the commands, which may need them.
  // Paths only are recorded; a file's contents never reach the result or the log.
  try {
    result.included = await copyIncluded({ primary: lease.repo_root, worktree: lease.path });
  } catch (e) {
    result.included = {
      listed: false,
      copied: [],
      skipped: [],
      note: `the files ${INCLUDE_FILE} lists could not be copied: ${/** @type {Error} */ (e).message}`,
    };
  }
  // The templates it marks, rendered with the holder's leased port (HITLD-744), which setup leases
  // when there is a template: a lease is the holder's for as long as it lasts, so the server it
  // starts later gets the same port. A template that fails is recorded and `hitld env check`
  // reports it; like a file that could not be copied, it does not fail setup.
  result.templates = await renderTemplates(ctx, holder, lease);
  /** Each step's output before it is cut to its tail, and its note; never recorded. */
  /** @type {string[]} */
  const raws = [];
  /** @type {string[]} */
  const notes = [];
  for (const command of commands) {
    const { raw, note, ...step } = await runStep(
      command,
      lease.path,
      request.env ?? process.env,
      request.timeoutMs ?? 600_000,
    );
    raws.push(raw);
    notes.push(note);
    result.steps.push({ command, ...step, output_tail: tailOf(note, raw) });
    if (step.exit_code !== 0) {
      result.ok = false;
      break;
    }
  }
  // Redacted before the cut, so a value that straddles the start of the tail is still whole when
  // the redactor looks for it, and no part of it is left in the tail (HITLD-934).
  if (!result.ok && request.redact) {
    const redact = request.redact();
    result.steps.forEach((step, i) => {
      step.output_tail = tailOf(notes[i] ?? '', redact(raws[i] ?? ''));
    });
  }
  // Flag links that point out of the worktree, so the owner sees what cleanup will meet.
  try {
    result.links_out = findOutsideLinks(lease.path);
  } catch {
    result.links_out = [];
  }
  await updateRegistry(ctx.store, (registry) => {
    const l = registry.worktrees[holder];
    if (!l) return;
    l.setup = result;
    l.state = result.ok ? 'ready' : 'setup-failed';
    logEvent(ctx.store, 'worktree_setup', {
      holder,
      ok: result.ok,
      steps: result.steps.length,
      links_out: result.links_out?.map((x) => x.path) ?? [],
      included: result.included?.copied ?? [],
      rendered: result.templates?.rendered ?? [],
      templates_failed: result.templates?.failed.map((f) => f.template) ?? [],
    });
  });
  return result;
}

/**
 * @param {WorktreeContext} ctx @param {string} holder @param {WorktreeLease} lease
 * @returns {Promise<import('./include.mjs').TemplateResult | undefined>} undefined when nothing is marked
 */
async function renderTemplates(ctx, holder, lease) {
  try {
    if (realPath(lease.repo_root) === realPath(lease.path)) return undefined;
    if (!(await listIncluded(lease.repo_root)).templates.length) return undefined;
    /** @type {number | undefined} */
    let port;
    let note;
    try {
      port = (await leasePort({ store: ctx.store, range: ctx.settings.portRange }, { holder }))
        .lease.port;
    } catch (e) {
      note = `no port could be leased for the templates: ${/** @type {Error} */ (e).message}`;
    }
    const out = await renderIncluded({
      primary: lease.repo_root,
      worktree: lease.path,
      values: templateValues(port),
    });
    return { ...out, ...(port === undefined ? {} : { port }), ...(note ? { note } : {}) };
  } catch (e) {
    return {
      rendered: [],
      failed: [],
      skipped: [],
      note: `the templates ${INCLUDE_FILE} marks could not be rendered: ${/** @type {Error} */ (e).message}`,
    };
  }
}

/**
 * The git operations that leave a worktree half done, by what each leaves in the worktree's own
 * git directory. A save in the middle of one commits a tree no one meant: GitHub issue 827 saved a
 * worktree halfway through a reset and committed the deletion of nearly every file.
 */
const IN_PROGRESS = Object.freeze([
  [
    'index.lock',
    'index.lock is held (a reset, checkout or other git command is running or was cut off)',
  ],
  ['MERGE_HEAD', 'a merge is in progress'],
  ['rebase-merge', 'a rebase is in progress'],
  ['rebase-apply', 'a rebase or am is in progress'],
  ['CHERRY_PICK_HEAD', 'a cherry-pick is in progress'],
  ['REVERT_HEAD', 'a revert is in progress'],
  ['sequencer', 'a cherry-pick or revert sequence is in progress'],
  ['BISECT_LOG', 'a bisect is in progress'],
]);

/**
 * The largest share of the files tracked at HEAD that a save may delete. A save that would delete
 * more refuses: that is a tree emptied by a cut-off command, not work (HITLD-1325).
 */
export const SAVE_MAX_DELETED_SHARE = 0.5;

/**
 * The git operations in progress in a worktree, in words; empty when there is none.
 * @param {string} path the worktree
 */
async function operationsInProgress(path) {
  const names = IN_PROGRESS.map(([name]) => name);
  const out = await git(['rev-parse', ...names.flatMap((name) => ['--git-path', name])], path);
  const paths = out.split('\n').slice(0, names.length);
  return IN_PROGRESS.filter((_, i) => paths[i] && existsSync(resolve(path, paths[i]))).map(
    ([, what]) => what,
  );
}

/** The number of names in git's NUL-separated (-z) output. @param {string} out */
const countNames = (out) => out.split('\0').filter(Boolean).length;

/**
 * Commit uncommitted changes to the worktree's branch so removing it loses nothing.
 *
 * It refuses, saving and removing nothing and saying why, when a git operation is in progress
 * (merge, rebase, cherry-pick, revert, bisect, or a held index.lock, as a reset leaves) or when
 * the save would delete more than SAVE_MAX_DELETED_SHARE of the tracked files (HITLD-1325). The
 * changes are staged into a copy of the index, so a refusal leaves the worktree's index as it
 * was, and the commit runs the project's commit hooks: a hook that refuses refuses the removal.
 * @param {WorktreeLease} lease
 * @returns {Promise<{ saved: boolean, branch: string }>}
 */
async function saveUncommitted(lease) {
  /** @param {string} why */
  const refuse = (why) =>
    new Error(`not removing ${lease.path}: ${why}; nothing was saved or removed`);
  const busy = await operationsInProgress(lease.path);
  if (busy.length) throw refuse(`${busy.join(', ')}; finish or abort it first`);
  const status = await git(['status', '--porcelain'], lease.path);
  if (!status.trim()) return { saved: false, branch: lease.branch };
  if (!(await gitOk(['rev-parse', '--verify', '-q', 'HEAD^{commit}'], lease.path))) {
    throw refuse('HEAD has no commit yet, so there is no branch tip to save onto');
  }
  const indexPath = (await git(['rev-parse', '--git-path', 'index'], lease.path)).trim();
  const index = resolve(lease.path, indexPath);
  const staging = `${index}.save`;
  rmSync(staging, { force: true });
  if (existsSync(index)) copyFileSync(index, staging);
  const env = { GIT_INDEX_FILE: staging };
  try {
    await git(['add', '-A'], lease.path, env);
    const tracked = countNames(
      await git(['ls-tree', '-r', '-z', '--name-only', 'HEAD'], lease.path),
    );
    const deleted = countNames(
      await git(
        ['diff', '--cached', '-z', '--name-only', '--find-renames', '--diff-filter=D', 'HEAD'],
        lease.path,
        env,
      ),
    );
    if (tracked > 0 && deleted / tracked > SAVE_MAX_DELETED_SHARE) {
      throw refuse(
        `saving it would delete ${deleted} of the ${tracked} tracked files, more than ${SAVE_MAX_DELETED_SHARE * 100}%, as a cut-off reset or checkout leaves; commit or restore them by hand`,
      );
    }
    try {
      await git(
        [
          '-c',
          'commit.gpgsign=false',
          'commit',
          '-q',
          '-m',
          `hitld: save uncommitted changes from ${lease.holder}'s worktree before removal`,
        ],
        lease.path,
        env,
      );
    } catch (e) {
      throw refuse(`the save commit failed: ${/** @type {Error} */ (e).message}`);
    }
    renameSync(staging, index);
  } finally {
    rmSync(staging, { force: true });
  }
  if (lease.branch !== 'HEAD') return { saved: true, branch: lease.branch };
  // A detached worktree: a branch made after the commit, so a refused save leaves none behind,
  // and made from the commit itself, so the commit is never left with nothing naming it.
  const sha = (await git(['rev-parse', 'HEAD'], lease.path)).trim();
  const branch = await saveBranch(lease, sha);
  if (!branch) {
    throw new Error(
      `not removing ${lease.path}: its changes were saved as commit ${sha}, but no branch could be made for it; the worktree stays at that commit`,
    );
  }
  await git(['switch', '-q', branch], lease.path);
  return { saved: true, branch };
}

/**
 * Point a new branch at a detached worktree's save commit: `hitld-saved/<holder>`, or the first
 * free `-2` to `-9` after it when that is taken. Each name is created only if it does not exist
 * (update-ref with an empty old value), so an existing branch is never moved.
 * @param {WorktreeLease} lease @param {string} sha
 * @returns {Promise<string | null>} the branch, or null when none could be made
 */
async function saveBranch(lease, sha) {
  const name = `hitld-saved/${lease.holder}`;
  for (const candidate of [name, ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${name}-${n}`)]) {
    if (await gitOk(['update-ref', `refs/heads/${candidate}`, sha, ''], lease.path)) {
      return candidate;
    }
  }
  return null;
}

/** @param {string} p */
const realOr = (p) => {
  try {
    return realPath(p);
  } catch {
    return p;
  }
};

/**
 * What a worktree's removal keeps of its ignored files (HITLD-1326).
 * @typedef {object} EvidenceKeep
 * @property {string[]} [paths] env.evidence_paths: worktree paths whose ignored files are copied
 * @property {string} [dir] where they are copied: the store's evidence/<holder>/
 */

/**
 * The ignored files in a worktree that the pathspecs match, relative to its root, with forward
 * slashes. Never every ignored file: a worktree's node_modules or build output can hold more
 * names than git's output buffer, so with no pathspec nothing is listed.
 * @param {string} path @param {string[]} pathspecs @param {typeof git} [run] tests lower the buffer
 */
async function ignoredFiles(path, pathspecs, run = git) {
  if (!pathspecs.length) return [];
  const out = await run(
    ['ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--', ...pathspecs],
    path,
  );
  return out.split('\0').filter(Boolean);
}

/** A declared evidence path as a prefix to compare with git's paths. @param {string} p */
const evidencePrefix = (p) =>
  p
    .replace(/\\/g, '/')
    .replace(/^(\.\/)+/, '')
    .replace(/\/+$/, '');

/** Whether a worktree-relative file is under a declared path. @param {string} file @param {string[]} paths */
const underAny = (file, paths) =>
  paths.some((p) => {
    const prefix = evidencePrefix(p);
    return prefix === '' || prefix === '.' || file === prefix || file.startsWith(`${prefix}/`);
  });

/** The declared evidence paths as literal pathspecs, so a name is never read as a pattern. @param {string[]} paths */
const evidenceSpecs = (paths) =>
  paths
    .map(evidencePrefix)
    .filter((p) => p !== '' && p !== '.')
    .map((p) => `:(literal)${p}`);

/**
 * A bench_runs entry's run ID: its first word when the entry has the contract's form,
 * "<run ID> (<what>)" or the ID alone, and the word looks like an ID (letters, digits, ".", "_",
 * "-", at least four, one a digit). Free text such as "startup time: 412 ms" names no run.
 */
const RUN_ENTRY = /^([A-Za-z0-9][A-Za-z0-9._-]{3,})(?:\s+\(.*\))?\s*$/;
/** @param {string} entry */
const runIdOf = (entry) => {
  const id = RUN_ENTRY.exec(entry)?.[1];
  return id && /[0-9]/.test(id) ? id : null;
};

/**
 * Pathspecs for the ignored files a run ID could name: a file or a folder whose name holds it.
 * The ID's characters are none of glob's, so it stands for itself.
 * @param {string[]} ids
 */
const runSpecs = (ids) => ids.flatMap((id) => [`:(glob)**/*${id}*`, `:(glob)**/*${id}*/**`]);

/** The line a reconcile pass reads a report from: back to the claim commit, at most this far. */
const REPORT_DEPTH = 50;

/**
 * The run IDs that the reports on a worktree's branch cite under bench_runs (runIdOf). The branch's own line is read from HEAD
 * back to its claim commit; with no claim commit in reach (a worktree that never claimed), only
 * the commits not in the base, so a report already on the base is not read as this one's.
 * @param {WorktreeLease} lease
 * @returns {Promise<string[]>}
 */
async function citedRuns(lease) {
  /** @param {string} out */
  const messages = (out) =>
    out
      .split('\x1e')
      .slice(1)
      .map((m) => parseClosing(m));
  // No commit yet: no report, and the save says why it refuses.
  if (!(await gitOk(['rev-parse', '--verify', '-q', 'HEAD^{commit}'], lease.path))) return [];
  let line = messages(
    await git(
      ['log', '--first-parent', `-n${REPORT_DEPTH}`, '--format=%x1e%B', 'HEAD'],
      lease.path,
    ),
  );
  const claim = line.findIndex((c) => /^claim: \S+\s*$/.test(c.subject));
  if (claim >= 0) line = line.slice(0, claim + 1);
  else if (await gitOk(['rev-parse', '--verify', '-q', `${lease.base}^{commit}`], lease.path)) {
    line = messages(
      await git(
        ['log', '--first-parent', `-n${REPORT_DEPTH}`, '--format=%x1e%B', `${lease.base}..HEAD`],
        lease.path,
      ),
    );
  } else line = [];
  /** @type {Set<string>} */
  const ids = new Set();
  for (const c of line) {
    if (!c.report) continue;
    for (const run of parseReport(c.report).report?.bench_runs ?? []) {
      const id = runIdOf(String(run));
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

/** Whether a path names a run ID as a whole word. @param {string} file @param {string} id */
const namesRun = (file, id) =>
  new RegExp(
    `(?:^|[^A-Za-z0-9])${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[^A-Za-z0-9]|$)`,
  ).test(file);

/**
 * Copy the ignored files under the declared evidence paths into the store (HITLD-1326), before
 * `git worktree remove --force` deletes them. A link is refused, so nothing outside the worktree
 * is copied through one; any failure refuses the removal.
 * @param {WorktreeLease} lease @param {EvidenceKeep} evidence @param {typeof git} [run]
 * @returns {Promise<string[]>} the files copied, relative to the worktree
 */
async function copyEvidence(lease, evidence, run = git) {
  const paths = evidence.paths ?? [];
  const files = (await ignoredFiles(lease.path, evidenceSpecs(paths), run)).filter((f) =>
    underAny(f, paths),
  );
  if (!files.length) return [];
  if (!evidence.dir) throw new Error('no store directory was given for the evidence');
  for (const file of files) {
    const from = join(lease.path, file);
    if (lstatSync(from).isSymbolicLink()) {
      throw new Error(`${file} is a link, and evidence is not copied through one`);
    }
    const to = join(evidence.dir, file);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
  return files;
}

/**
 * Remove a worktree from disk, saving uncommitted work to its branch first. Returns what happened.
 * @param {WorktreeLease} lease
 * @param {boolean} deleteIfMerged
 * A mount point at or under the worktree refuses the removal before anything is saved, so the
 * mounted files are never committed to the branch (HITLD-934). So does a git operation in
 * progress in it, or a save that would delete most of its tracked files (HITLD-1325). Ignored
 * files are not saved: those under the declared evidence paths are copied into the store first,
 * and a run ID a report on the branch cites that names any other ignored file refuses the removal
 * before anything is saved, since that record exists only there (HITLD-1326).
 * @param {{ lstat?: (path: string) => import('node:fs').Stats, mountinfo?: () => string,
 *   git?: typeof git }} [seam] tests fake a mount point, or git with a lowered output buffer for
 *   listing ignored files
 * @param {EvidenceKeep} [evidence] the declared evidence paths and where they are copied
 * @param {MergedTip[]} [tips] the tips the merge recorded (ledger/merged-tips.mjs): with
 *   deleteIfMerged, a branch that reached the base by a squash or a replay is deleted too
 */
export async function removeFromDisk(lease, deleteIfMerged, seam = {}, evidence = {}, tips = []) {
  // Never the primary checkout, whatever a lease says.
  if (realOr(lease.path) === realOr(lease.repo_root)) {
    throw new Error(`not removing ${lease.path}: it is the primary checkout`);
  }
  const gone = !existsSync(lease.path);
  /** @type {{ saved: boolean, branch_deleted: boolean, branch: string, links_unlinked: string[], evidence_copied: string[] }} */
  const out = {
    saved: false,
    branch_deleted: false,
    branch: lease.branch,
    links_unlinked: [],
    evidence_copied: [],
  };
  if (!gone) {
    // Before the save: `git add -A` would commit what is mounted there into the branch.
    const mounts = scanWorktree(lease.path, seam).mounts;
    if (mounts.length) {
      throw new Error(
        `not removing ${lease.path}: ${mounts.join(', ')} is a mount point; nothing was saved or removed`,
      );
    }
    // Before the save too: a cited run's record only in an ignored file, outside the declared
    // evidence paths, would be deleted with the worktree (HITLD-1326).
    // Only the ignored files a cited run ID could name are listed, never all of them.
    const cited = await citedRuns(lease);
    if (cited.length) {
      const paths = evidence.paths ?? [];
      let lost;
      try {
        lost = (await ignoredFiles(lease.path, runSpecs(cited), seam.git)).filter(
          (f) => !underAny(f, paths),
        );
      } catch (e) {
        throw new Error(
          `not removing ${lease.path}: the ignored files that the runs its branch's report cites could name could not be listed: ${/** @type {Error} */ (e).message}; nothing was saved or removed`,
        );
      }
      for (const id of cited) {
        const record = lost.find((f) => namesRun(f, id));
        if (record) {
          throw new Error(
            `not removing ${lease.path}: a report on its branch cites run ${id}, whose record ${record} is an ignored file, so it exists only in this worktree; declare its folder under env.evidence_paths so removal copies it into the store, or move it out; nothing was saved or removed`,
          );
        }
      }
    }
    const saved = await saveUncommitted(lease);
    out.saved = saved.saved;
    out.branch = saved.branch;
    // After the save, what is not on the branch is the ignored files: copy the declared evidence.
    try {
      out.evidence_copied = await copyEvidence(lease, evidence, seam.git);
    } catch (e) {
      throw new Error(
        `not removing ${lease.path}: its evidence could not be copied into the store: ${/** @type {Error} */ (e).message}; ${out.saved ? `its uncommitted changes were saved to ${out.branch}, ` : ''}nothing was removed`,
      );
    }
    // Unlink every link that points outside the worktree first, so nothing below can reach a
    // target (design 13.2). Uncommitted work is already saved, so --force only lets git remove
    // what the unlinking changed (a tracked link) and the ignored files in the tree.
    const links = unlinkOutsideLinks(lease.path, seam);
    if (links.mounts.length) {
      throw new Error(`not removing ${lease.path}: ${links.mounts.join(', ')} is a mount point`);
    }
    if (links.declined.length) {
      throw new Error(
        `not removing ${lease.path}: could not safely unlink ${links.declined.map((l) => l.path).join(', ')}`,
      );
    }
    out.links_unlinked = links.unlinked.map((l) => l.path);
    await git(['worktree', 'remove', '--force', lease.path], lease.repo_root);
  } else {
    await git(['worktree', 'prune'], lease.repo_root);
  }
  if (deleteIfMerged && out.branch !== 'HEAD') {
    // Merged as git sees it, or by a squash or a replay the merge recorded (HITLD-1327). A save of
    // uncommitted work above moved the head past any recorded tip, so that branch stays.
    const merged = await branchMerged(lease.repo_root, out.branch, lease.base, tips);
    if (merged) {
      await git(['branch', '-D', out.branch], lease.repo_root);
      out.branch_deleted = true;
    }
  }
  return out;
}

/**
 * Take back a worktree whose setup failed before anyone worked in it (HITLD-934): remove it from
 * disk without saving (what is in it is setup's output, not work) and delete its branch when this
 * lease created it (`branch_created`) and it holds nothing beyond the base, so a retry takes the
 * same name instead of <name>-2. A branch the worktree reused (chooseBranch's `reuse`) existed
 * before and stays. The lease stays, marked `discarded_at`, so `hitld env status` still shows the
 * setup's steps and output; teardown drops it once its dispatch is abandoned.
 *
 * Nothing is removed (`discarded: false`, with the reason) when the lease is adopted (the
 * harness's), its setup did not fail, another lease names the same directory, a server the manager
 * started still runs in it, or a link out of it could not be safely unlinked or a mount point is
 * inside it.
 * @param {WorktreeContext} ctx
 * @param {{ holder: string, redact?: () => (text: string) => string }} request redact: the
 *   manager's redactor for declared secrets, for the git errors the result and the lease carry
 * When the worktree is removed but its branch cannot be deleted, the lease is still marked and the
 * result says so (`branch_error`): what is reported is what is left.
 * @param {{ lstat?: (path: string) => import('node:fs').Stats, mountinfo?: () => string,
 *   unlink?: (root: string, rel: string) => boolean, git?: typeof git }} [seam] tests fake a mount
 *   point, an unlink that declines, or a branch deletion that fails
 * @returns {Promise<{ discarded: boolean, reason?: string, path?: string, branch?: string,
 *   branch_deleted?: boolean, branch_error?: string, branch_note?: string }>} branch_note: why
 *   the branch stays, when it does
 */
export async function discardFailedSetup(ctx, request, seam = {}) {
  const holder = checkHolder(request.holder);
  return updateRegistry(ctx.store, async (registry) => {
    const lease = registry.worktrees[holder];
    const redact = request.redact ? request.redact() : (/** @type {string} */ t) => t;
    /** @param {string} reason */
    const kept = (reason) => ({ discarded: false, reason: redact(reason) });
    if (!lease) return kept(`${holder} has no worktree`);
    if (lease.adopted) return kept('the worktree was adopted from the harness');
    if (lease.state !== 'setup-failed') return kept('its setup did not fail');
    if (lease.discarded_at) return kept('it was already removed');
    const here = realOr(lease.path);
    if (here === realOr(lease.repo_root)) return kept('it is the primary checkout');
    const other = Object.values(registry.worktrees).find(
      (l) => l.holder !== holder && !l.discarded_at && realOr(l.path) === here,
    );
    if (other) return kept(`${other.holder} also holds ${lease.path}`);
    const inside = (/** @type {string} */ p) => p === here || p.startsWith(here + sep);
    const server = Object.values(registry.ports).find(
      (p) => p.server && inside(realOr(p.server.cwd)) && matchProcess(p.server) === 'match',
    );
    if (server?.server) {
      return kept(`a server (pid ${server.server.pid}) still runs in ${lease.path}`);
    }
    if (existsSync(lease.path)) {
      let links;
      try {
        links = unlinkOutsideLinks(lease.path, seam);
      } catch (e) {
        return kept(/** @type {Error} */ (e).message);
      }
      if (links.mounts.length) return kept(`${links.mounts.join(', ')} is a mount point`);
      if (links.declined.length) {
        return kept(`could not safely unlink ${links.declined.map((l) => l.path).join(', ')}`);
      }
      try {
        await git(['worktree', 'remove', '--force', lease.path], lease.repo_root);
      } catch (e) {
        // What is left is reported as it is: kept while the directory is there, else removed.
        if (existsSync(lease.path)) {
          return kept(`removing it failed: ${/** @type {Error} */ (e).message}`);
        }
        await gitOk(['worktree', 'prune'], lease.repo_root);
      }
    } else {
      await gitOk(['worktree', 'prune'], lease.repo_root);
    }
    // From here the worktree is gone, so the lease is marked whatever happens to the branch.
    let branchDeleted = false;
    /** @type {string | undefined} */
    let branchError;
    /** Why the branch stays, when it does: what a retry will meet. */
    let branchNote;
    try {
      if (lease.branch === 'HEAD') {
        branchNote = 'it had no branch';
      } else if (lease.branch_created !== true) {
        branchNote = `its branch ${lease.branch} existed before this dispatch and stays`;
      } else if (
        !(await gitOk(
          ['rev-parse', '--verify', '--quiet', `refs/heads/${lease.branch}`],
          lease.repo_root,
        ))
      ) {
        branchNote = `its branch ${lease.branch} is already gone`;
      } else if (
        !(await gitOk(
          ['rev-parse', '--verify', '--quiet', `${lease.base}^{commit}`],
          lease.repo_root,
        ))
      ) {
        branchNote = `its base ${lease.base} could not be resolved, so whether its branch ${lease.branch} holds anything beyond it is not known; it stays`;
      } else if (
        !(await gitOk(
          ['merge-base', '--is-ancestor', `refs/heads/${lease.branch}`, lease.base],
          lease.repo_root,
        ))
      ) {
        branchNote = `its branch ${lease.branch} holds commits not in ${lease.base}, so it stays and a retry takes a fresh name`;
      } else {
        await (seam.git ?? git)(['branch', '-D', lease.branch], lease.repo_root);
        branchDeleted = true;
      }
    } catch (e) {
      // git's own words can carry anything a hook or a config printed: redacted like setup output.
      branchError = redact(/** @type {Error} */ (e).message.trim().split('\n')[0] ?? '');
      // It holds nothing beyond the base, so chooseBranch reuses it under the same name.
      branchNote = `its branch ${lease.branch} could not be deleted (${branchError}); it holds nothing beyond ${lease.base}, so a retry reuses it under the same name`;
    }
    if (branchNote) branchNote = redact(branchNote);
    lease.discarded_at = new Date().toISOString();
    if (branchError) lease.branch_error = branchError;
    logEvent(ctx.store, 'worktree_discarded', {
      holder,
      path: lease.path,
      branch: lease.branch,
      branch_deleted: branchDeleted,
      ...(branchError ? { branch_error: branchError } : {}),
    });
    return {
      discarded: true,
      path: lease.path,
      branch: lease.branch,
      branch_deleted: branchDeleted,
      ...(branchError ? { branch_error: branchError } : {}),
      ...(branchNote ? { branch_note: branchNote } : {}),
    };
  });
}

/**
 * Whether a branch's work is in `base` (HITLD-1327): git says its head is an ancestor of the base,
 * or the merge recorded its head as a tip (ledger/merged-tips.mjs), or recorded a later head of
 * the same branch that its head is an ancestor of, under a main commit that is in the base.
 * Anything git cannot answer counts as not merged: the branch, or the worktree, stays.
 * @param {string} repoRoot @param {string} branch its short name @param {string} base
 * @param {MergedTip[]} [tips]
 * @returns {Promise<boolean>}
 */
export async function branchMerged(repoRoot, branch, base, tips = []) {
  const ref = `refs/heads/${branch}`;
  if (await gitOk(['merge-base', '--is-ancestor', ref, base], repoRoot)) return true;
  if (!tips.length) return false;
  let sha;
  try {
    sha = (await git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], repoRoot)).trim();
  } catch {
    return false;
  }
  /** @param {MergedTip} t */
  const carried = async (t) =>
    t.commit !== null && (await gitOk(['merge-base', '--is-ancestor', t.commit, base], repoRoot));
  const { exact, same } = tipsFor(tips, { branch, sha });
  if (exact) return carried(exact);
  for (const t of same) {
    if (
      (await gitOk(['merge-base', '--is-ancestor', sha, t.tip], repoRoot)) &&
      (await carried(t))
    ) {
      return true;
    }
  }
  return false;
}

/**
 * The tips the merge recorded, from the store's ledger; none when it cannot be read.
 * @param {WorktreeContext} ctx @returns {MergedTip[]}
 */
function recordedTips(ctx) {
  try {
    return mergedTips(readLedger(ctx.store).events);
  } catch {
    return [];
  }
}

/**
 * The declared evidence paths and where a lease's evidence goes: the store's evidence/<holder>/.
 * @param {WorktreeContext} ctx @param {WorktreeLease} lease
 * @returns {EvidenceKeep}
 */
const keepEvidence = (ctx, lease) => ({
  paths: ctx.settings.evidencePaths ?? [],
  dir: join(ctx.store.root, 'evidence', checkHolder(lease.holder)),
});

/**
 * Release a holder's worktree.
 * - merged: remove it and delete its branch (it is merged into the base).
 * - abandoned: remove it; the branch stays, since it holds unmerged work.
 * - failed: keep it for inspection, and remove the oldest failed ones beyond
 *   `failed_worktrees_kept`. One whose removal is refused keeps its lease and is listed under
 *   `prune_refused` with the reason (empty when none was); the release goes on (HITLD-1325).
 * A worktree adopted from the harness is released but not removed, unless `removeAdopted` asks
 * for it once its branch has merged (teardown.mjs).
 * @param {WorktreeContext} ctx
 * @param {{ holder: string, result: 'merged' | 'abandoned' | 'failed', removeAdopted?: boolean }} request
 */
export async function releaseWorktree(ctx, request) {
  const holder = checkHolder(request.holder);
  if (!['merged', 'abandoned', 'failed'].includes(request.result)) {
    throw new Error(`result must be merged, abandoned or failed, not "${request.result}"`);
  }
  return updateRegistry(ctx.store, async (registry) => {
    const lease = registry.worktrees[holder];
    if (!lease)
      return {
        released: false,
        kept: false,
        removed: [],
        pruned: [],
        prune_refused: [],
        links_unlinked: [],
      };
    /** @type {string[]} */
    const pruned = [];
    /** @type {{ holder: string, reason: string }[]} */
    const pruneRefused = [];
    if (request.result === 'failed' && !lease.adopted) {
      lease.state = 'failed';
      lease.failed_at = new Date().toISOString();
      const failed = Object.values(registry.worktrees)
        .filter((l) => l.state === 'failed' && !l.adopted)
        .sort((a, b) => String(a.failed_at).localeCompare(String(b.failed_at)));
      for (const old of failed.slice(
        0,
        Math.max(0, failed.length - ctx.settings.failedWorktreesKept),
      )) {
        // One worktree that refuses its removal (a rebase in progress, a held index.lock, a
        // mount point) keeps its lease and is reported; it does not stop this release.
        try {
          await removeFromDisk(old, false, {}, keepEvidence(ctx, old));
        } catch (e) {
          const reason = /** @type {Error} */ (e).message;
          pruneRefused.push({ holder: old.holder, reason });
          logEvent(ctx.store, 'worktree_prune_refused', {
            holder: old.holder,
            path: old.path,
            reason,
          });
          continue;
        }
        delete registry.worktrees[old.holder];
        pruned.push(old.holder);
        logEvent(ctx.store, 'worktree_pruned', { holder: old.holder, path: old.path });
      }
      const kept = !pruned.includes(holder);
      logEvent(ctx.store, 'worktree_released', { holder, result: 'failed', kept });
      return {
        released: true,
        kept,
        path: lease.path,
        removed: [],
        pruned,
        prune_refused: pruneRefused,
        links_unlinked: [],
      };
    }
    /** @type {Awaited<ReturnType<typeof removeFromDisk>> | null} */
    let removed = null;
    const removing =
      !lease.adopted || (request.removeAdopted === true && request.result === 'merged');
    if (removing) {
      removed = await removeFromDisk(
        lease,
        request.result === 'merged',
        {},
        keepEvidence(ctx, lease),
        request.result === 'merged' ? recordedTips(ctx) : [],
      );
    }
    delete registry.worktrees[holder];
    logEvent(ctx.store, 'worktree_released', { holder, result: request.result, ...removed });
    return {
      released: true,
      kept: !removing,
      path: lease.path,
      removed: removed ? [lease.path] : [],
      saved_uncommitted: removed?.saved ?? false,
      evidence_copied: removed?.evidence_copied ?? [],
      links_unlinked: removed?.links_unlinked ?? [],
      branch: removed?.branch ?? lease.branch,
      branch_deleted: removed?.branch_deleted ?? false,
      pruned,
      prune_refused: pruneRefused,
    };
  });
}
