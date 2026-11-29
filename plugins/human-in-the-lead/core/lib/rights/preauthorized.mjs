// Pre-authorized commands (HITLD-1115; owner decisions HITLD-1102, 1104, 1105). hitld cannot grant
// a harness permission itself, so an owner decision reaches the permission check through the
// committed .claude/settings.json: its `permissions.allow` is rendered from policy
// `rights.preauthorized`. Each entry names the commands of one kind and the owner decision that
// put them on the list; a command is rendered only while that decision is a recorded owner
// answer: done, answered by the owner, not a default, not a precedent's and not reversed. Proof
// that the owner gave the answer is the hardening HITLD-36 and HITLD-564 add (signed answers);
// until then the record is what is checked.
//
// The rendered file is committed and checked against the policy, so taking a command off the list
// is a policy pull request that changes both, never a rewrite at run start.

/**
 * @typedef {{ kind: string, decision: string, allow: string[] }} Preauthorized
 * @typedef {{ kind: string, decision: string, allow: string[], why: string }} Refused
 */

/**
 * Why a decision does not authorize pre-approved commands, or null when it does.
 * @param {string} id
 * @param {Record<string, unknown> | null} entity the decision as the tracker reads it; null when
 *   it is not there
 * @param {Set<string>} [reversed] decision IDs the owner has reversed (trust record reversals)
 * @returns {string | null}
 */
export function authorizingProblem(id, entity, reversed = new Set()) {
  if (!entity) return `${id} is not in the tracker`;
  if (entity.kind !== 'decision') return `${id} is a ${String(entity.kind)} item, not a decision`;
  const answered =
    typeof entity.answer === 'string' &&
    entity.answer.trim() !== '' &&
    typeof entity.answered_at === 'string' &&
    entity.answered_at !== '';
  if (entity.state !== 'done' || !answered) {
    return `${id} is ${String(entity.state)} and not answered, so it authorizes nothing yet`;
  }
  if (entity.answered_via === 'default') {
    return `${id} took its default with no one answering; a default does not authorize a command`;
  }
  if (entity.answered_via === 'precedent' || entity.resolved_by_precedent) {
    return `${id} was resolved by a precedent; only the owner's own answer authorizes a command`;
  }
  if (entity.decider !== 'owner') {
    return `${id} is ${String(entity.decider ?? 'no one')}'s decision, not the owner's`;
  }
  if (entity.answered_by !== 'owner') {
    return `${id} is recorded as answered by ${String(entity.answered_by ?? 'no one')}, not the owner`;
  }
  if (reversed.has(id)) return `${id} was reversed by the owner`;
  return null;
}

/**
 * The permission rule for a command: a Bash rule with no wildcard, which the harness matches to
 * that exact command only.
 * @param {string} command
 */
export function ruleOf(command) {
  return `Bash(${command})`;
}

/**
 * The allow rules policy `rights.preauthorized` renders, with the entries that render nothing and
 * why. Rules keep the list's order; a command listed twice renders once.
 * @param {{ rights?: { preauthorized?: Preauthorized[] } }} policy
 * @param {(id: string) => Record<string, unknown> | null} decisionOf the tracker's read of a
 *   decision, null when it is not there
 * @param {Set<string>} [reversed]
 * @returns {{ allow: string[], authorized: Preauthorized[], refused: Refused[] }}
 */
export function renderAllow(policy, decisionOf, reversed = new Set()) {
  /** @type {string[]} */
  const allow = [];
  /** @type {Preauthorized[]} */
  const authorized = [];
  /** @type {Refused[]} */
  const refused = [];
  for (const entry of policy.rights?.preauthorized ?? []) {
    const why = authorizingProblem(entry.decision, decisionOf(entry.decision), reversed);
    if (why) {
      refused.push({ ...entry, why });
      continue;
    }
    authorized.push(entry);
    for (const c of entry.allow) if (!allow.includes(ruleOf(c))) allow.push(ruleOf(c));
  }
  return { allow, authorized, refused };
}

/**
 * The settings with `permissions.allow` set to the rendered rules and every other key as it was.
 * With no rules, `permissions.allow` is left out, and `permissions` with it when nothing else is in
 * it.
 * @param {Record<string, any>} settings @param {string[]} allow
 * @returns {Record<string, any>}
 */
export function settingsWith(settings, allow) {
  const out = { ...settings };
  const permissions = { ...(settings.permissions ?? {}) };
  if (allow.length) permissions.allow = allow;
  else delete permissions.allow;
  if (Object.keys(permissions).length) out.permissions = permissions;
  else delete out.permissions;
  return out;
}

/**
 * The settings file's text: two-space JSON with a final newline, as the repository formats it.
 * @param {Record<string, any>} settings
 */
export function settingsText(settings) {
  return `${JSON.stringify(settings, null, 2)}\n`;
}
