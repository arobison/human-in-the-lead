// A delegated merge approval (HITLD-872, decision HITLD-865): the chief of staff approves a
// presented pull request under an owner's decision, within the scope the owner set for it.
//
// The scope is an entry of merge.pull_request.delegated_approvals: the decision that delegated it,
// the areas (policy rights.areas) it covers and the last day it holds, both set by the owner. A
// pull request falls under it only when every file it changes is in one of those areas, none is a
// file of the kinds that never merge without the owner's yes (NEVER_DELEGATED and the project's
// merge.public_globs, which no entry can take back), and an independent read-only reviewer, neither the agent that built it nor the one approving it,
// gave the verdict approve for the head approved. Anything else waits for the owner's own yes.

import { matchesAny } from '../precedent/glob.mjs';
import { areasOf } from './owner.mjs';

/**
 * The files no delegated approval covers, in any project, whatever the delegation's areas: the
 * guard, policy, decision rights, skills (and the agents and hooks beside them), the design's
 * rules, the public schemas, the merge path (this check included) and the release path, and the
 * code that holds credentials, secrets and the private store. Each also matches its copy in a
 * built plugin. The project's merge.public_globs are never delegated either (delegationRefusal).
 */
export const NEVER_DELEGATED = Object.freeze([
  // The guard and the hooks that run it.
  '**/core/lib/guard/**',
  '**/hooks/**',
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
  // The merge path: the queue and this check, the sign-off check, the security scan and CI.
  '**/core/lib/merge/**',
  '**/core/lib/dco/**',
  '**/core/lib/security/**',
  '.github/**',
  'scripts/**',
  // The release path.
  '**/core/lib/release/**',
  '**/core/bin/**',
  'packaging/**',
  // Credentials, secrets and the private store.
  '**/core/lib/env/keychain.mjs',
  '**/core/lib/env/secrets.mjs',
  '**/core/lib/forge/**',
  '**/core/lib/store/**',
]);

/** The verdict a reviewer gives that lets a delegated approval stand. */
export const APPROVING_VERDICT = 'approve';

/**
 * @typedef {{ decision: string, areas: string[], until: string }} Delegation an entry of
 *   merge.pull_request.delegated_approvals: until is the last day it holds, YYYY-MM-DD, in UTC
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
  const owner = [...NEVER_DELEGATED, ...(o.policy.merge?.public_globs ?? [])];
  const never = o.changed.filter((f) => matchesAny(owner, f));
  if (never.length) {
    return {
      code: 'waits-for-owner',
      message: `it changes files no delegation covers (guard, policy, rights, skills, design rules, public schemas and interfaces, the merge and release paths, credentials, secrets and the store): ${never.join(', ')}; put it to the owner. Nothing was approved`,
      files: never,
    };
  }
  const outside = o.changed.filter(
    (f) => !areasOf([f], o.policy).every((a) => d.areas.includes(a)),
  );
  if (outside.length || !o.changed.length) {
    return {
      code: 'waits-for-owner',
      message: outside.length
        ? `it changes files outside ${o.decision}'s areas (${d.areas.join(', ')}): ${outside.join(', ')}; put it to the owner. Nothing was approved`
        : 'it changes no file git can name; put it to the owner. Nothing was approved',
      files: outside,
    };
  }
  return null;
}
