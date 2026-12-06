// The branch tips the merge recorded as merged (HITLD-1327). A branch that reached main by a squash
// or a replay (the pull-request path's squash, the local queue's rebase) is not an ancestor of
// main, so `git merge-base --is-ancestor` alone calls it unmerged. Each `merged` event the merge
// writes carries `tip`, the branch head the merge took in, beside `commit`, the main commit that
// carries it. One rule reads them for worktree removal, branch deletion and the claims check: a
// branch is merged when git says it is in main, or its head is a recorded tip or an ancestor of a
// recorded tip of the same branch, and the recorded main commit is in main.
//
// A merge a later `reverted` event for the same item undid does not count. A replay done outside
// HITLd records nothing, so git's own answer is all there is for it.

/**
 * @typedef {{ branch: string | null, tip: string, commit: string | null, item: string | null }} MergedTip
 */

const SHA = /^[0-9a-f]{40}([0-9a-f]{24})?$/;

/**
 * The recorded tips, oldest first, without those a later `reverted` event for the item undid.
 * @param {Record<string, any>[]} events the ledger's, in order
 * @returns {MergedTip[]}
 */
export function mergedTips(events) {
  /** @type {MergedTip[]} */
  const out = [];
  for (const e of events) {
    if (e.event === 'reverted' && typeof e.item === 'string') {
      for (let i = out.length - 1; i >= 0; i--) if (out[i].item === e.item) out.splice(i, 1);
      continue;
    }
    if (e.event !== 'merged' || typeof e.tip !== 'string' || !SHA.test(e.tip)) continue;
    out.push({
      branch: typeof e.branch === 'string' && e.branch ? e.branch : null,
      tip: e.tip,
      commit: typeof e.commit === 'string' && SHA.test(e.commit) ? e.commit : null,
      item: typeof e.item === 'string' ? e.item : null,
    });
  }
  return out;
}

/**
 * The recorded tips that could carry a branch whose head is `sha`: one that is the head itself,
 * whatever branch it was recorded under, then the same branch's, which carry it when the head is
 * their ancestor (the pull-request path squashes the head it brought up to date with main, which
 * the local branch may not have). Pure; the caller asks git about ancestry.
 * @param {MergedTip[]} tips @param {{ branch: string, sha: string }} at branch: its short name,
 *   without `refs/heads/` or a remote's prefix
 * @returns {{ exact: MergedTip | null, same: MergedTip[] }}
 */
export function tipsFor(tips, at) {
  const exact = tips.findLast((t) => t.tip === at.sha) ?? null;
  const same = exact ? [] : tips.filter((t) => t.branch === at.branch && t.tip !== at.sha);
  return { exact, same };
}
