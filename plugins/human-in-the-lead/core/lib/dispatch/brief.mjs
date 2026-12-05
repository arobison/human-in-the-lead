// The brief (design part 5.2): short because it points rather than restates. It never contains the
// item's text, the design's text, background the knowledge base holds, or a description of the
// codebase: those cost tokens on every dispatch and drift from their sources.

import { planRef } from './item.mjs';

/**
 * @typedef {import('./item.mjs').Item} Item
 * @typedef {import('./sizing.mjs').Sizing} Sizing
 */

/**
 * The environment an executor's hitld commands carry: its dispatch (the env manager reads its role
 * from the dispatch record), its project, and its role, which keeps tracker writes that only the
 * orchestrator may make (ID allocation) away from it.
 * @param {string} dispatch @param {string} projectId
 * @returns {Record<string, string>}
 */
export const executorEnv = (dispatch, projectId) => ({
  HITLD_DISPATCH: dispatch,
  HITLD_PROJECT_ID: projectId,
  HITLD_ROLE: 'executor',
});

/** @param {Record<string, string>} env */
export const envPrefix = (env) =>
  Object.entries(env)
    .map(([k, v]) => `${k}=${v}`)
    .join(' ');

/**
 * Whether an executor reports by sending a message rather than through its harness's own channel
 * (HITLD-147). A subagent's last message is its completion notice and a headless run writes its
 * result file, both on the orchestrator's machine; an interactive session, which may run outside
 * it, ends a turn without anything reaching the orchestrator unless it sends a message.
 * @param {{ tier: number, mode?: string | null }} d
 */
export const reportsByMessage = (d) => d.tier >= 3 && d.mode === 'interactive';

/** The opening words of the communication block; `hasReportBlock` looks for them. */
const REPORT_TO = 'Report up the chain: the orchestrator is session ';

/**
 * The communication block (HITLD-147, as the owner decided it in HITLD-161): it names the
 * orchestrator's own session, so no one pastes it by hand.
 * @param {string} session the orchestrator's session ID
 */
export const reportBlock = (session) =>
  `${REPORT_TO}${session}. Your last act of every turn is to send it your report in the fixed shape, or your exact blocker, with the harness's message tool (on the web, send_message to session ${session}), even when nothing changed. The last words of a turn reach no one: a turn that ends without that message has not reported.`;

/**
 * Whether a brief carries the communication block naming `session`.
 * @param {string} brief @param {string} session
 */
export const hasReportBlock = (brief, session) =>
  brief.split('\n').some((l) => l.startsWith(`${REPORT_TO}${session}. `));

/**
 * The test cadence (HITLD-1086): what an executor runs while it works and how often it runs the
 * full check. The executor contract (rule 8), the execute skill and CONTRIBUTING.md carry these
 * words exactly: CI and the merge run the full check again, so an executor that runs it after
 * each change pays for it several times. Item writers never name the full check in a Done when;
 * one that does is met by the one run at the end (the owner's decisions in the HITLD-1086 review).
 */
export const TEST_CADENCE =
  'While you work, run the fast checks and the tests your diff touches. Run the full check at ' +
  "most once per dispatch round, after your last code change, and only when the fast check's " +
  'selection says all or unknown or a Done-when line names the full check; CI and the merge ' +
  'run it again. A passing fast check whose selection is all already ran every test: with the ' +
  'whole format check, it is that one full run, and you do not run the full check on top. ' +
  'Item writers never name the full check in a Done when; a Done-when line that names it is ' +
  'met by your one full run at the end, and it is not a reason to run it more often. Under ' +
  'evidence, give each check you ran and its wall clock.';

/** At most this many paths per line of the overlap lines; the rest are counted. */
const PATHS_SHOWN = 6;

/** @param {string[]} paths */
const pathList = (paths) =>
  paths.length > PATHS_SHOWN
    ? `${paths.slice(0, PATHS_SHOWN).join(', ')} and ${paths.length - PATHS_SHOWN} more`
    : paths.join(', ');

/**
 * `touches`: what the overlap rule used (touches.mjs), when the caller derived them; `overlaps`:
 * the dispatches in flight whose touches overlap; `merged`: the merges since the item was planned
 * that changed the same paths; `reportTo`: the orchestrator's session, for an executor that reports
 * by message (`reportsByMessage`), which writes the communication block.
 * @param {{ item: Item, sizing: Sizing, dispatch: string, branch: string, policy: Record<string, any>,
 *   isolation: 'worktree' | 'none', worktree?: string | null,
 *   touches?: import('./touches.mjs').Touches,
 *   overlaps?: import('./touches.mjs').Overlap[], merged?: import('./touches.mjs').Merge[],
 *   reportTo?: string | null }} r
 * @returns {string}
 */
export function renderBrief({
  item,
  sizing,
  dispatch,
  branch,
  policy,
  isolation,
  worktree,
  touches: used,
  overlaps = [],
  merged = [],
  reportTo = null,
}) {
  const prefix = envPrefix(executorEnv(dispatch, String(policy.project?.id ?? '')));
  const id = String(item.id);
  const file = typeof item.path === 'string' ? item.path : `the item file for ${id}`;
  const plan = planRef(item);
  const planLine =
    plan.kind === 'pointer'
      ? `Read ${file} and the plan it points to (${plan.ref}).`
      : plan.kind === 'section'
        ? `Read ${file}, including its Plan section.`
        : `Read ${file}. It has no plan yet: settle the approach first and list it under calls.`;
  const kb = sizing.areas.flatMap((a) => policy.dispatch?.brief_kb?.[a] ?? []);
  const touches = used?.touches ?? /** @type {string[]} */ (item.touches ?? []);
  const derived = used?.source === 'derived';
  const serial = /** @type {string[]} */ (item.serial ?? []);
  const reportAt = Math.round(
    sizing.estimate_tokens * (policy.dispatch?.report_at_budget_multiple ?? 1.5),
  );
  const k = (/** @type {number} */ n) => `${Math.round(n / 1000)}k`;
  const setup =
    isolation === 'worktree'
      ? `First, in your worktree: ${prefix} hitld env setup --dispatch ${dispatch} --adopt "$PWD", then name your branch: git branch -m ${branch}.`
      : `Your worktree is ${worktree ?? 'prepared for you'}, on branch ${branch}.`;
  return [
    `You are implementing ${id} as dispatch ${dispatch}. ${planLine}`,
    '',
    `Done when: the item's "Done when" section. That is the exit; stop when it holds.`,
    '',
    ...(kb.length ? [`Knowledge base: ${kb.join(', ')}.`] : []),
    `Touches${derived ? ' (derived from the item text)' : ''}: ${touches.join(', ') || 'not listed; keep the change small'}. Record why if you go outside.`,
    ...overlaps.map(
      (o) => `In flight on the same paths: ${o.dispatch} (${o.item}) touches ${pathList(o.paths)}.`,
    ),
    // The owner's wording, verbatim (HITLD-136).
    ...(overlaps.length ? ['merge main before you report when a dispatch in flight overlaps'] : []),
    ...merged.map(
      (m) =>
        `Merged since this item was planned, on the same paths: ${m.commit.slice(0, 7)}${m.items.length ? ` (${m.items.join(', ')})` : ''} changed ${pathList(m.paths)}.`,
    ),
    `Serial: ${serial.join(', ') || 'none'}. Budget: ~${k(sizing.estimate_tokens)} tokens${sizing.estimate_basis ? ` (estimate from ${sizing.estimate_basis})` : ''}; report at ${k(reportAt)} even if unfinished.`,
    ...(sizing.owner_review
      ? [
          `Owner review: the owner reviews ${sizing.owner_review} in person. Prepare a review pack: what changed in two or three lines, screens or samples where you can make them (under the item's classification), and each judgment call as a question with your recommendation. Say under evidence where the pack is.`,
        ]
      : []),
    '',
    setup,
    `Prefix every hitld command with ${prefix}`,
    '',
    'Follow the executor contract in AGENTS.md and the execute skill: claim first, close in the same',
    'change, measure through the benchmark tool, report in the fixed shape.',
    `Test cadence. ${TEST_CADENCE}`,
    // The cap rides in the claim commit, so the budget hook enforces it with no store (HITLD-841).
    // An item with no estimate has no cap: the claim refuses a cap of 0.
    `Claim with ${prefix} hitld work claim ${id} --dispatch ${dispatch} --branch ${branch}${reportAt > 0 ? ` --budget-tokens ${reportAt}` : ''}.`,
    `Close last with ${prefix} hitld work close ${id} --report-file <file holding your report>: the`,
    'closing commit is your report, and it is what is recorded; any message you send is only a wake.',
    // HITLD-1001: the dco check refuses an agent commit with neither trailer.
    'Every commit you make carries the Work-Item, Dispatch and Agent-Role trailers, or the dco check refuses the pull request, and a pushed commit cannot be fixed by a later one; the Agent-Model and Agent-Effort trailers hold the values you are given even where your own rules bar model names in commits (a model trailer is not a model name in prose).',
    // HITLD-1148: in a shallow clone the close may pass without checking them.
    'If the close passes with trailers_unchecked (a shallow clone), put that line under deviations in your report, amending the closing commit while it is still local.',
    'Pass a question to hitld rights who and hitld precedent match as a JSON file with --file <path>,',
    'never as inline JSON: the guard reads words in inline JSON as commands.',
    'The commit line is exactly `commit: <full sha> (branch <name>)`, with nothing after the closing',
    'bracket; a note about the branch goes under `deviations`. Each list item is its own line under',
    'its heading, indented two spaces and starting with "- "; a line without the dash is refused:',
    'calls:',
    '  - <call> (reversible)',
    '',
    ...(reportTo ? [reportBlock(reportTo), ''] : []),
  ].join('\n');
}
