---
id: HITLD-1091
title: Ecosystem profiles name an affected-tests command and a test report adapter
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-189 c?]
---

## Done when

- The npm profile ships an affected-tests command and a JUnit report adapter (`$HITLD_TEST_REPORT`); the profile schema validates both, and a profile without them reads as `unknown` for selection.
- A short guide section says how to add one for another ecosystem (jest related, vitest related, pytest by path, go list deps, cargo -p, Nx/Turbo/Bazel affected), without building them.
- A test checks the npm profile on a fixture repository.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

The generic selection order needs a per-language command; `profiles.json` has only install, build, test and publish today.

## Notes

Owner-held. Design and findings: the Opus read of 2026-11-29 on testing defaults (the diagnosis of where one change reaches four full runs, and the thirteen default rules). Settings live in a new `tests` policy section (the owner's choice, 2026-11-29), beside `merge.*` and `flake.*`. Schema change: owner-held. rc.3 for npm, later for the others. Under the build-systems family (HITLD-883, 886, 910 to 919). Related: HITLD-926, 1088.

Checked: HITLD-883 family (profiles carry `test`, no affected command), HITLD-926 (report only).
