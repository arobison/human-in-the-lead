// Release placements a decision states in words (HITLD-1264): which clauses place which items in
// which release, for the sweep's prose-placement kind.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clausesOf, placementsIn, unmadePlacements } from '../lib/tracker/files/placement.mjs';
import { buildGraph } from '../lib/tracker/files/graph.mjs';

/** @param {string} text */
const placed = (text) =>
  clausesOf(text).flatMap((c) => placementsIn(c).map((p) => [p.release, p.ids]));

test('a clause places the IDs before a release word that follows in, to, into or joins', () => {
  assert.deepEqual(placed('Moves HITLD-333 to rc.3 with HITLD-887.'), [['rc.3', ['HITLD-333']]]);
  assert.deepEqual(placed('The fix and HITLD-887 land in 0.1.0-rc.3'), [
    ['0.1.0-rc.3', ['HITLD-887']],
  ]);
  assert.deepEqual(placed('A milestone HITLD-1221 joins rc.3'), [['rc.3', ['HITLD-1221']]]);
  assert.deepEqual(placed('HITLD-5 ships in v0.1.0.'), [['v0.1.0', ['HITLD-5']]]);
  // rc.3.1 is its own release, never rc.3.
  assert.deepEqual(placed('HITLD-189 and HITLD-191 move to rc.3.1'), [
    ['rc.3.1', ['HITLD-189', 'HITLD-191']],
  ]);
});

test('each release word takes only the IDs since the previous placement, and a word with no lead-in places nothing', () => {
  assert.deepEqual(placed('HITLD-1 moves out of rc.2 to rc.3'), [['rc.3', ['HITLD-1']]]);
  assert.deepEqual(placed('HITLD-1 lands in rc.3 and HITLD-2 in rc.4'), [
    ['rc.3', ['HITLD-1']],
    ['rc.4', ['HITLD-2']],
  ]);
  assert.deepEqual(placed('v0.1.0 cannot ship without it (HITLD-365)'), []);
  assert.deepEqual(placed('Keep rc.2 out as planned'), []);
  // A comma ends the clause: the ID after it is not placed by the release word before it.
  assert.deepEqual(placed('A milestone goes in rc.3, HITLD-189 (planner) waits'), [['rc.3', []]]);
});

test('a negation, a question or a clause with no placement verb places nothing', () => {
  assert.deepEqual(placed('HITLD-1 does not ship in rc.2'), []);
  assert.deepEqual(placed('What of HITLD-805 ships in rc.2?'), []);
  assert.deepEqual(placed('HITLD-1 is in rc.2'), []);
});

/**
 * A graph from plain entries.
 * @param {Record<string, any>[]} entries
 */
const graph = (entries) =>
  buildGraph(
    entries.map(({ body = '', ...data }) => ({
      data,
      body,
      path: '',
      file: '',
      folder: '',
      errors: [],
    })),
  );

test('only open work items and milestones are placed, from answered decisions, and the options are not read', () => {
  const g = graph([
    { id: 'P-1', kind: 'work', state: 'planned', release: '1.0.0', needs: [] },
    { id: 'P-2', kind: 'work', state: 'planned' },
    { id: 'P-3', kind: 'work', state: 'done' },
    {
      id: 'P-4',
      kind: 'decision',
      state: 'done',
      title: 'P-2 and P-3 ship in 1.0.0',
      answer: 'A',
      body: '\n## Question\n\nWhere?\n\n## Options and recommendation\n\n- B. P-2 lands in 2.0.0\n',
    },
    { id: 'P-5', kind: 'decision', state: 'planned', title: 'P-2 ships in 3.0.0' },
  ]);
  assert.deepEqual(
    unmadePlacements(g).map((p) => [p.item, p.decision, p.release, p.releases]),
    [['P-2', 'P-4', '1.0.0', ['P-1']]],
  );
});
