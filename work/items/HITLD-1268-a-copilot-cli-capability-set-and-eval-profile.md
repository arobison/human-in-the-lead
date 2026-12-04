---
id: HITLD-1268
title: A copilot-cli capability set and eval profile exist, the harness schema can say a hook fails open on timeout, and the eval profiles match the Copilot facts of 2026-12
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
constraint_of: [HITLD-1221 c1]
---

## Done when

- `core/lib/eval/profiles.mjs` has a `copilot-cli` capability set: hooks full but open on timeout, usage reported in AI credits (`totalNanoAiu`) since 2026-06-01, effort selection true, and the profile's constraints; today the nearest set says `effort_selection: false` and `usage_reporting: 'requests'`, both out of date.
- The harness-capabilities schema can express a hook that lets the call run when it times out (a field such as `hook_fail_mode`), and a test shows a profile that needs a closed hook refuses a harness that fails open.
- A fake-adapter eval profile for the Copilot executor passes, which the gate HITLD-1217 and HITLD-1235 assume exists.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

HITLD-1235 and the rc.3 gate assume fake profiles for the Copilot executor pass, but nothing builds them, and the schema has no way to say a timed-out hook lets the call run (certain from the probes of HITLD-1227's predecessor). It serves the owner, who relies on the capability sets to say what a harness can enforce.

## Notes

From the chief of staff's scratchpad sweep of 2026-12-04 (HITLD-1253), which moved this finding out of a scratchpad file into the tracker. Owner-held (schema and eval baseline). Related: HITLD-1223 (the guard answers inside Copilot's timeout), HITLD-1225 (the canary).

Checked: capability set, profiles.mjs, hook_fail_mode and fails open. Found HITLD-1223, HITLD-1225, HITLD-1235 and HITLD-643; none adds the capability set, the schema field or the fake profile. No duplicate.
