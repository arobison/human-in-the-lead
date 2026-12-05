---
id: HITLD-1200
title: The store identity can be read from a key file by hitld itself, so the key never sits in the shell environment
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
---

## Done when



- `hitld` reads the store identity from the key file named by `HITLD_STORE_IDENTITY_FILE` (or by the settings key the design picks), checking mode, type and ownership as `--key-file` does.
- The guide's store-remote page drops the `export HITLD_STORE_IDENTITY="$(cat <identity_file>)"` step.
- A test shows the key is not copied into the environment, a result or a log.

## Notes

From the independent review of PR 760 (HITLD-938): the guide's `export HITLD_STORE_IDENTITY="$(cat …)"` keeps the key in the shell environment, no worse than before, and the executor did not add `HITLD_STORE_IDENTITY_FILE`. Credential handling, so owner-held at merge. Next release by default (HITLD-874).

Checked: searched the tracker for "IDENTITY_FILE" and "identity file" on 2026-11-30. HITLD-938 is the item this follows; no other item covers it.
