---
id: HITLD-1286
title: The classification tree guard judges only the files changed since its last run, with a cache keyed by size, time, inode and a hash of the rules
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
source_issue: 688
---

## Done when

- `hitld work check`'s classification tree guard (`checkTree`) keeps a per-file verdict cache keyed by size, modification time, inode and a hash of the rules, so a run reads only changed files, and a test shows an unchanged file is not read again.
- The cache key includes each private term's source and flags (a RegExp serializes as `{}` under `JSON.stringify`), and a test shows editing a term invalidates the cache.
- On a large repository `work check` takes seconds, not 30 to 40.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

On rc.1 `work check` takes 30 to 40 seconds in a large repository, mostly reading and decoding every file in `checkTree` on each run; the reporter supplied a patch. Issue 692 adds that a cache keyed this way must not ignore edits to a private term. It serves the owner and every user of a large repository.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), out of the independent review recorded in the scratchpad file named in each Notes. GitHub issue 688 (friction, one comment from the reporter with a patch) and its duplicate 692 (a bug about the cache key). Neither had a tracker item or a reply from us before this item. The reply to 692 is held until the owner has read it (it concerns a private term check). Next release by default (the rc.2 freeze, HITLD-874).

Checked: tree guard, checkTree, cache and source_issue 688. Found HITLD-600 (read commands read only what they need) and HITLD-1034; none caches the tree guard's verdicts. No duplicate.
