// A delegated merge approval (HITLD-872, decision HITLD-865): the chief of staff approves a
// presented pull request under an owner's decision, within the scope the owner set for it.
//
// The scope is an entry of merge.pull_request.delegated_approvals: the decision that delegated it,
// the areas (policy rights.areas) it covers and the last day it holds, both set by the owner. A
// pull request falls under it only when every file it changes is in one of those areas, none is a
// file of the kinds that never merge without the owner's yes (NEVER_DELEGATED and the project's
// merge.public_globs, which no entry can take back), and an independent read-only reviewer,
// neither the agent that built it nor the one approving it, gave the verdict approve for the head
// approved. It also needs every changed file to be under one of the entry's subareas (HITLD-1143):
// a path the entry does not name, such as a new top-level script, is refused by default, so what
// may be delegated is listed rather than what may not; NEVER_DELEGATED stays as a second gate that
// wins over any subarea. Anything else waits for the owner's own yes. The queue checks the scope again when it
// merges (delegationLapsed), so an entry the owner removed, narrowed or let end since the approval
// no longer covers it.

import { matchesAny } from '../precedent/glob.mjs';
import { areasOf } from './owner.mjs';

/**
 * What no delegated approval covers, in the words the refusal, the skill and the release note use.
 */
export const NEVER_DELEGATED_TEXT =
  "guard, policy, rights, skill or design-rule changes, and the merge path, the command line, schemas, the release path and plugin build, plugin manifests and launcher, CI and package scripts, the test runner, its helpers and its expected skips, the typecheck, format and eval-gate settings, the installer, credentials, secrets, the store, the send gate, the DCO and security checks, the harness adapter and the project's merge.public_globs";

/**
 * The files no delegated approval covers, in any project, whatever the delegation's areas
 * (NEVER_DELEGATED_TEXT). A pattern that starts with any folders (two stars and a slash) matches
 * at the root and in a built plugin's copy alike. The project's merge.public_globs are never delegated either, at the root
 * and in plugin copies (neverDelegated).
 */
export const NEVER_DELEGATED = Object.freeze([
  // The guard, the hooks that run it and the settings that install them.
  '**/core/lib/guard/**',
  '**/hooks/**',
  '**/.claude/settings*.json',
  // Policy: the policy file, its schemas and the code that reads it.
  '.human-in-the-lead/**',
  '**/schemas/policy/**',
  '**/core/lib/policy/**',
  // Decision rights.
  '**/core/lib/rights/**',
  // Skills and agent contracts.
  '**/skills/**',
  '**/SKILL.md',
  '**/agents/**',
  '**/AGENTS.md',
  '**/AGENTS.contract.md',
  '**/CLAUDE.md',
  // The design's rules.
  'docs/design/**',
  // Public schemas, and the command line and agent contract others call.
  '**/schemas/**',
  '**/core/lib/cli/**',
  '**/core/lib/contract/**',
  // The merge path: the queue and this check, the sign-off check, the security scan, CI and the
  // package scripts CI runs, and the dependencies they install.
  '**/core/lib/merge/**',
  '**/core/lib/dco/**',
  '**/core/lib/security/**',
  '.github/**',
  'scripts/**',
  '**/package.json',
  '**/package-lock.json',
  // What decides whether npm test, npm run check and the CI checks pass: the test runner, the
  // helpers it loads into every test process and its reporters, the skips CI expects, the
  // typecheck and format settings (prettier also reads .editorconfig), and the eval gate and its
  // baselines.
  '**/core/test/run.mjs',
  '**/core/test/helpers/**',
  '**/core/test/expected-skips.json',
  '**/tsconfig*.json',
  '**/.prettierrc*',
  '**/.prettierignore',
  '**/prettier.config.*',
  '**/.editorconfig',
  '**/evals/baselines/**',
  '**/core/lib/eval/gate.mjs',
  // The installer, which writes git hooks and .claude/settings.json into consuming projects.
  '**/core/lib/install/**',
  // The release path: the plugin build, its manifests and launcher, and the release code.
  '**/core/lib/release/**',
  '**/core/lib/packaging/**',
  '**/core/bin/**',
  '**/.claude-plugin/**',
  'plugins/*/bin/**',
  'packaging/**',
  // Credentials, secrets, the private store, the harness adapter that holds the harness's
  // credential and launches sessions, and the send gate, the only code that sends anything off
  // the machine.
  '**/core/lib/env/keychain.mjs',
  '**/core/lib/env/secrets.mjs',
  '**/core/lib/forge/**',
  '**/core/lib/store/**',
  '**/core/harness/claude-code/**',
  '**/core/lib/sendgate/**',
]);

/** The verdict a reviewer gives that lets a delegated approval stand. */
export const APPROVING_VERDICT = 'approve';

/**
 * @typedef {{ decision: string, areas: string[], subareas?: string[], until: string }} Delegation an
 *   entry of merge.pull_request.delegated_approvals: subareas are the folders or globs it may clear
 *   (an entry that names none clears no file); until is the last day it holds, YYYY-MM-DD, in UTC
 * @typedef {{ code: string, message: string, files?: string[] }} DelegationRefusal
 */

/**
 * The delegation entry a decision names, or null.
 * @param {Record<string, any>} policy @param {string} decision @returns {Delegation | null}
 */
export function delegationOf(policy, decision) {
  const all = /** @type {Delegation[]} */ (policy.merge?.pull_request?.delegated_approvals ?? []);
  return all.find((d) => d.decision === decision) ?? null;
}

/**
 * Why a delegation cannot be used at all today, or null: no entry names the decision, or its last
 * day has passed.
 * @param {Record<string, any>} policy @param {string} decision @param {Date} now
 * @returns {DelegationRefusal | null}
 */
export function delegationUnusable(policy, decision, now) {
  const d = delegationOf(policy, decision);
  if (!d) {
    return {
      code: 'no-delegation',
      message: `merge.pull_request.delegated_approvals has no entry for ${decision}: the owner sets its areas and end date; until then the chief of staff puts each pull request to the owner. Nothing was approved`,
    };
  }
  if (now.toISOString().slice(0, 10) > d.until) {
    return {
      code: 'delegation-expired',
      message: `${decision}'s delegation ended on ${d.until} (merge.pull_request.delegated_approvals): only the owner extends it; put the pull request to the owner. Nothing was approved`,
    };
  }
  return null;
}

/**
 * The changed files no delegation covers: NEVER_DELEGATED, and the project's merge.public_globs
 * both as written and under any folder, so a built plugin's copy of a public file counts too.
 * @param {Record<string, any>} policy @param {string[]} changed
 */
export function neverDelegated(policy, changed) {
  const own = /** @type {string[]} */ (policy.merge?.public_globs ?? []).filter(
    (g) => !g.startsWith('!'),
  );
  const globs = [
    ...NEVER_DELEGATED,
    ...own.flatMap((g) => (g.startsWith('**/') ? [g] : [g, `**/${g}`])),
  ];
  return changed.filter((f) => matchesAny(globs, f));
}

/**
 * Files that a subarea covers only when it names them itself (HITLD-1143): the line-ending and
 * diff settings, and the eval scenarios the eval gate grades. A wider subarea such as evals/**
 * leaves them out.
 */
const NAMED_ONLY = Object.freeze([
  { glob: '**/.gitattributes', named: (/** @type {string} */ s) => s.endsWith('.gitattributes') },
  {
    glob: '**/evals/scenarios/**',
    named: (/** @type {string} */ s) => /(^|\/)evals\/scenarios(\/|$)/.test(s),
  },
]);

/**
 * The globs a subarea stands for: what it matches (a folder, a file or a glob) and everything under
 * that, so a folder covers its files, and a glob that starts with any folders covers the plugin copy too.
 * @param {string} s
 */
function subareaGlobs(s) {
  const t = s.trim().replace(/\/+$/, '');
  return t.endsWith('**') ? [t] : [t, `${t}/**`];
}

/**
 * A subarea that is a path inside the repository: not empty, not starting with a slash, no `..`
 * segment (the schema refuses the others at load; one that reaches here clears nothing).
 * @param {string} s
 */
export function safeSubarea(s) {
  const t = s.trim();
  return t !== '' && !t.startsWith('/') && !t.split('/').includes('..');
}

/**
 * The changed files under none of a delegation's subareas, the ones that only a subarea naming
 * them covers (NAMED_ONLY) counted only under such a subarea.
 * @param {Delegation} d @param {string[]} changed
 */
export function outsideSubareas(d, changed) {
  const subs = (d.subareas ?? []).filter(safeSubarea);
  return changed.filter((f) => {
    const special = NAMED_ONLY.find((n) => matchesAny([n.glob], f));
    const usable = special ? subs.filter((s) => special.named(s)) : subs;
    return !usable.some((s) => matchesAny(subareaGlobs(s), f));
  });
}

/**
 * Why a pull request's files fall outside a usable delegation, or null: a file no delegation
 * covers, a file outside its areas or under none of its subareas, or no file at all.
 * @param {Record<string, any>} policy @param {Delegation} d @param {string[]} changed
 * @returns {DelegationRefusal | null}
 */
function scopeRefusal(policy, d, changed) {
  const never = neverDelegated(policy, changed);
  if (never.length) {
    return {
      code: 'waits-for-owner',
      message: `it changes files no delegation covers (${NEVER_DELEGATED_TEXT}): ${never.join(', ')}; put it to the owner. Nothing was approved`,
      files: never,
    };
  }
  const outside = changed.filter((f) => !areasOf([f], policy).every((a) => d.areas.includes(a)));
  if (outside.length || !changed.length) {
    return {
      code: 'waits-for-owner',
      message: outside.length
        ? `it changes files outside ${d.decision}'s areas (${d.areas.join(', ')}): ${outside.join(', ')}; put it to the owner. Nothing was approved`
        : 'it changes no file git can name; put it to the owner. Nothing was approved',
      files: outside,
    };
  }
  const unnamed = outsideSubareas(d, changed);
  if (unnamed.length) {
    return {
      code: 'waits-for-owner',
      message: d.subareas?.length
        ? `it changes files under none of ${d.decision}'s subareas (${d.subareas.join(', ')}): ${unnamed.join(', ')}; put it to the owner. Nothing was approved`
        : `${d.decision}'s entry in merge.pull_request.delegated_approvals names no subareas, so it clears no file: ${unnamed.join(', ')}; the owner names the folders or globs it may clear. Put it to the owner. Nothing was approved`,
      files: unnamed,
    };
  }
  return null;
}

/**
 * Why a delegated approval no longer covers the pull request when the queue would merge it, or
 * null while it does: the entry is gone or past its last day, or the files it changes fall outside
 * the entry as it is now (the owner narrowed it, say).
 * @param {Record<string, any>} policy @param {string} decision @param {string[]} changed
 * @param {Date} now @returns {DelegationRefusal | null}
 */
export function delegationLapsed(policy, decision, changed, now) {
  const unusable = delegationUnusable(policy, decision, now);
  if (unusable) return unusable;
  return scopeRefusal(policy, /** @type {Delegation} */ (delegationOf(policy, decision)), changed);
}

/**
 * Why one presented pull request cannot be approved under a delegation, or null when it can.
 * @param {{ policy: Record<string, any>, decision: string, changed: string[], builtBy: string | null,
 *   approvedBy: string, reviewedBy: string, verdict: string, now: Date }} o builtBy: the dispatch that
 *   built the branch; approvedBy: the session recording the approval
 * @returns {DelegationRefusal | null}
 */
export function delegationRefusal(o) {
  const unusable = delegationUnusable(o.policy, o.decision, o.now);
  if (unusable) return unusable;
  const d = /** @type {Delegation} */ (delegationOf(o.policy, o.decision));
  const reviewer = o.reviewedBy.trim();
  if (!reviewer) {
    return {
      code: 'needs-review',
      message: `a delegated approval needs an independent read-only reviewer's verdict (--reviewed-by, --review-verdict): stop and ask the owner. Nothing was approved`,
    };
  }
  if (reviewer === o.builtBy || reviewer === o.approvedBy) {
    return {
      code: 'review-not-independent',
      message: `the reviewer ${reviewer} is the agent that ${reviewer === o.builtBy ? 'built the branch' : 'is approving it'}: a delegated approval needs a different agent's read; stop and ask the owner. Nothing was approved`,
    };
  }
  if (o.verdict !== APPROVING_VERDICT) {
    return {
      code: 'review-not-approved',
      message: `the reviewer's verdict is ${o.verdict || 'not given'}, not ${APPROVING_VERDICT}: put the pull request to the owner with the review. Nothing was approved`,
    };
  }
  return scopeRefusal(o.policy, d, o.changed);
}
