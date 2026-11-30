---
id: HITLD-1201
title: "A key file the user names is safe against another local user: the ancestor directories are checked, errors carry codes, and the check-then-use windows are closed"
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
---

## Done when



- For a `--key-file` the user names, `hitld store device` walks the ancestor directories of the key file, up to the first sticky directory or the root, and refuses one that another user can write, in the way ssh's StrictModes does. A test shows a 0777 non-sticky grandparent is refused.
- A dangling symlink for a directory, and a failed `statSync` in the parent check, give a `device-key-file-*` code, not an uncoded failure.
- The existing key file is opened with O_NOFOLLOW and checked with `fstat`, so a symlink swapped in after the check is not followed; the real path is rechecked after the directory is made.
- A path part that does not exist yet is compared in canonical case on a case-insensitive file system.
- A test for the `device-key-file-unwritable` code exists.

## Notes

From the independent reviews of PR 760 (HITLD-938), which the owner approved without these: only the key file's own parent directory is checked, so another user who can write a 0777 non-sticky grandparent could rename the new directory and plant a symlink in a short window; reading a planted key stays refused because group and other mode bits are rejected. The attack needs another user's process on the same machine and a path the user chose; the default location is safe. Credential handling, so owner-held at merge. Next release by default (HITLD-874).

Checked: searched the tracker for "ancestor", "key file" and "key-file" on 2026-11-30. HITLD-1199 (shared containment check) and HITLD-1200 (identity read from a key file) cover other gaps; HITLD-938 is the item this follows. None covers these.
