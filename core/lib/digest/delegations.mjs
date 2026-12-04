// The delegations part of the digest (HITLD-1141): an entry of merge.pull_request.delegated_approvals
// in its last week, so the owner can renew it or let it end. Only the owner changes the entry; the
// chief of staff asks the owner again from the day after its last day (delegationUnusable).
//
// What is new is an entry that came into its last week since the read cursor. An entry already in
// its last week at the last digest is shown again when there is room, and never makes a digest on
// its own.

import { wrap } from './render.mjs';

const DAY = 86_400_000;

/** How many days before its last day an entry is shown: the week before it lapses. */
export const DELEGATION_NOTICE_DAYS = 7;

/** @param {string} day YYYY-MM-DD @returns {number} the start of that day, UTC */
const dayStart = (day) => Date.parse(`${day}T00:00:00Z`);

/** @type {import('./parts.mjs').Part} */
export const delegationsPart = {
  id: 'delegations',
  rank: 2,
  collect: ({ deps, since, now }) => {
    const all = /** @type {import('../merge/delegation.mjs').Delegation[]} */ (
      deps.policy.merge?.pull_request?.delegated_approvals ?? []
    );
    const today = dayStart(now.slice(0, 10));
    const ending = all
      .map((d) => ({ d, days_left: Math.round((dayStart(d.until) - today) / DAY) }))
      .filter(({ days_left }) => days_left >= 0 && days_left < DELEGATION_NOTICE_DAYS)
      .sort((a, b) => a.days_left - b.days_left || a.d.decision.localeCompare(b.d.decision));
    const json = {
      delegations_ending: ending.map(({ d, days_left }) => ({
        decision: d.decision,
        areas: d.areas,
        until: d.until,
        days_left,
      })),
    };
    if (!ending.length) return { section: null, json };
    // An entry comes into its last week at the start of the day DELEGATION_NOTICE_DAYS - 1 days
    // before its last day.
    const news = ending.some(
      ({ d }) =>
        !since ||
        new Date(dayStart(d.until) - (DELEGATION_NOTICE_DAYS - 1) * DAY).toISOString() > since,
    );
    return {
      section: {
        id: 'delegations',
        rank: 2,
        title: 'Delegations ending',
        entries: ending.map(({ d, days_left }) => {
          const left =
            days_left === 0
              ? 'its last day today'
              : `${days_left} ${days_left === 1 ? 'day' : 'days'} left`;
          return wrap(
            `${d.decision} (${d.areas.join(', ')}) holds through ${d.until}, ${left}: renew it in merge.pull_request.delegated_approvals or let it end`,
            '',
            '  ',
            3,
          );
        }),
        noun: 'delegations',
        news,
      },
      json,
    };
  },
};
