// Release placements a decision states in words (HITLD-1264). An item is placed in a release only
// by the graph: the release item's `needs`, or the item's `constraint_of` to a milestone the
// release needs. A decision that says an item ships in a release records the choice; the same
// change has to make the edge. This reads the answered decisions for such sentences and lists each
// one whose item reaches no release item that makes the release it names, for the sweep.
//
// A placement is a clause (a sentence, or a part of one between semicolons or commas) of a
// decision's title, answer or question section that has a placement verb (ships, lands, moves,
// joins, goes, ...), no negation, is not itself a question, and has a release word right after "in", "into", "to" or "joins":
// rc words ("rc.3", "rc.3.1") or a version ("0.1.0-rc.3", "v0.1.0"). Each item ID before the
// release word in the clause, back to the previous one placed, is placed there. A clause of the
// title that places no ID ("The generated digest ships in rc.3") places the item the question line
// names, when it names exactly one: with more, which one is meant is a guess, and it is not made. The options are never read: they list what was not chosen. Only work items
// and milestones that are still open count, and for each item only the latest decision that places
// it, so a later decision that moves it again replaces an earlier one.

/**
 * @typedef {import('./graph.mjs').Graph} Graph
 * @typedef {import('./graph.mjs').Node} Node
 *
 * @typedef {object} Placement
 * @property {string} decision the decision that states it
 * @property {string} item the item it places
 * @property {string} release the release word as written ("rc.3", "v0.1.0")
 * @property {string[]} releases the release items that make that release
 * @property {string} clause the clause that states it
 */

const ID = /\b[A-Z][A-Z0-9]*-\d+\b/g;
// A version (optional "v", with an optional pre-release part) or a bare pre-release word.
const RELEASE =
  /(?<![\w.-])(?:v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*)?)|((?:rc|alpha|beta)\.\d+(?:\.\d+)*))(?![\w-]|\.\w)/g;
const VERB =
  /\b(?:ship|ships|shipped|shipping|land|lands|landed|landing|move|moves|moved|moving|join|joins|joined|joining|go|goes|going|place|places|placed|belong|belongs)\b/i;
const NEGATION = /\b(?:not|never|no longer|cannot|can't|won't|don't|doesn't|isn't)\b/i;
const LEAD_IN = /\b(?:in|into|to|joins?|joined)\s+(?:the\s+)?(?:release\s+)?$/i;

/** @param {unknown} v @returns {string[]} */
const list = (v) =>
  Array.isArray(v) ? v.map(String) : v === undefined || v === null ? [] : [String(v)];

/** @param {string} id */
const idNumber = (id) => Number(/-(\d+)$/.exec(id)?.[1] ?? Number.MAX_SAFE_INTEGER);

/** @param {string} text @returns {string[]} */
export const clausesOf = (text) =>
  text
    .split(/[;\n]|(?<=[.!?])\s+|,\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

/**
 * The question section of a decision's body, without its other sections, and its first paragraph:
 * the question line.
 * @param {string} body @returns {{ section: string, line: string }}
 */
function questionOf(body) {
  const m = /^##\s+Question\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/m.exec(body);
  const section = m ? m[1].trim() : '';
  return { section, line: section.split(/\n\s*\n/)[0] ?? '' };
}

/**
 * The placements one clause states: each release word after a lead-in, with the IDs before it.
 * @param {string} clause
 * @returns {{ release: string, version: string | null, pre: string | null, ids: string[] }[]}
 */
export function placementsIn(clause) {
  if (!VERB.test(clause) || NEGATION.test(clause) || clause.endsWith('?')) return [];
  /** @type {{ release: string, version: string | null, pre: string | null, ids: string[] }[]} */
  const out = [];
  let from = 0;
  for (const m of clause.matchAll(RELEASE)) {
    const at = /** @type {number} */ (m.index);
    if (!LEAD_IN.test(clause.slice(0, at))) continue;
    out.push({
      release: m[0],
      version: m[1] ?? null,
      pre: m[2] ?? null,
      ids: [...clause.slice(from, at).matchAll(ID)].map((x) => x[0]),
    });
    from = at + m[0].length;
  }
  return out;
}

/**
 * Whether a release item makes the release a word names: a version names its own, a bare
 * pre-release word ("rc.3") names any release whose pre-release part it is.
 * @param {string} made the release item's `release` @param {{ version: string | null, pre: string | null }} word
 */
const makes = (made, word) =>
  word.version !== null ? made === word.version : made.slice(made.indexOf('-') + 1) === word.pre;

/**
 * Every node a release item needs, directly or through others, through item `needs` and a
 * milestone's constraints (an item's `constraint_of`), whatever their state.
 * @param {Graph} g @param {Node} release @returns {Set<string>}
 */
export function reachOf(g, release) {
  /** @type {Set<string>} */
  const seen = new Set();
  const stack = [String(release.data.id)];
  while (stack.length) {
    const id = /** @type {string} */ (stack.pop());
    if (seen.has(id)) continue;
    const it = g.get(id);
    if (!it) continue;
    seen.add(id);
    stack.push(...g.needs(it));
  }
  return seen;
}

/**
 * The placements answered decisions state in words that the graph does not make: for each open
 * item, the latest decision that places it, when no release item making the release it names
 * reaches the item.
 * @param {Graph} g @returns {Placement[]}
 */
export function unmadePlacements(g) {
  const releaseItems = g.items.filter(
    (it) => typeof it.data.release === 'string' && it.data.release !== '',
  );
  /** @type {Map<string, Set<string>>} */
  const reach = new Map();
  const reachFor = (/** @type {Node} */ r) => {
    const id = String(r.data.id);
    if (!reach.has(id)) reach.set(id, reachOf(g, r));
    return /** @type {Set<string>} */ (reach.get(id));
  };
  /** @param {string} id */
  const placeable = (id) => {
    const it = g.get(id);
    return (
      it !== undefined &&
      g.isOpen(it) &&
      (g.isMilestone(it) || (it.data.kind === 'work' && it.data.release === undefined))
    );
  };

  /** @type {Map<string, Placement[]>} the latest decision's placements, by item */
  const latest = new Map();
  const decisions = g.items
    .filter((it) => it.data.kind === 'decision' && it.data.state === 'done' && it.data.answer)
    .sort((a, b) => idNumber(String(a.data.id)) - idNumber(String(b.data.id)));
  for (const d of decisions) {
    const id = String(d.data.id);
    const { section, line } = questionOf(String(d.body ?? ''));
    const asked = [...new Set([...line.matchAll(ID)].map((x) => x[0]))];
    const fallback = asked.length === 1 ? asked : [];
    /** @type {Map<string, Placement[]>} */
    const mine = new Map();
    const sources = [
      { text: String(d.data.title ?? ''), fallback: true },
      ...list(d.data.answer).map((text) => ({ text, fallback: false })),
      { text: section, fallback: false },
    ];
    for (const { text, fallback: useFallback } of sources) {
      for (const clause of clausesOf(text)) {
        for (const p of placementsIn(clause)) {
          const named = p.ids.length ? p.ids : useFallback ? fallback : [];
          const releases = releaseItems
            .filter((r) => makes(String(r.data.release), p))
            .map((r) => String(r.data.id));
          for (const item of named) {
            if (!placeable(item)) continue;
            const all = mine.get(item) ?? [];
            if (all.some((x) => x.release === p.release)) continue;
            all.push({ decision: id, item, release: p.release, releases, clause });
            mine.set(item, all);
          }
        }
      }
    }
    for (const [item, ps] of mine) latest.set(item, ps);
  }

  /** @type {Placement[]} */
  const out = [];
  for (const ps of latest.values()) {
    for (const p of ps) {
      const reached = p.releases.some((r) => reachFor(/** @type {Node} */ (g.get(r))).has(p.item));
      if (!reached) out.push(p);
    }
  }
  return out.sort(
    (a, b) =>
      idNumber(a.item) - idNumber(b.item) ||
      idNumber(a.decision) - idNumber(b.decision) ||
      a.release.localeCompare(b.release),
  );
}
