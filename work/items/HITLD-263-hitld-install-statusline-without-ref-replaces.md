---
id: HITLD-263
title: Hitld install --statusline without --ref replaces the pinned marketplace with a machine path
kind: work
state: in-progress
created: 2026-11-16
project: HITLD-15
constraint_of: [HITLD-67 c1]
claimed_by: D-01M93J7MQVB6G9HV
source_issue: 121
---

## Why

hitld install --statusline without --ref replaces a pinned GitHub marketplace source in committed settings with a machine-local directory path.

Reported as GitHub issue #121 (kind bug, sev-2), filed by the owner through `hitld feedback` from a first run on v0.1.0-rc.1. The issue is untouched on GitHub.

Evidence: core/lib/install/install.mjs:267-290 with no --ref always builds a directory source and overwrites extraKnownMarketplaces

## Done when

- A failing test that reproduces the problem is written first (design part 14.7).
- The fix makes that test pass, and the behavior is what the issue's "What you expected" asks for, without weakening another test.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Notes

Triage record (design part 2.2, quarantined triager; evidence is the triager's and is not individually verified): route `auto-fix-candidate`, area `install`, still present on main, confidence 0.85. Exact steps given; a test installs with --ref then --statusline and checks the source. It stays `proposed` until the owner confirms a precedent that allows auto-fix for its area, or commits it to `planned`.

## Decided on 2026-11-20 (HITLD-606)

The owner decided that this item closes when the quota probe (HITLD-165) lands: that item retires the status-line usage capture (decision HITLD-173), so nothing is left to fix here. It needs HITLD-165 and is not built separately.

## Triage note, GitHub issue 787 (a duplicate of #121)

The status line option is not the cause: `hitld install` without --ref rewrites the pinned marketplace source in the committed .claude/settings.json to a machine path whether or not a status line is installed; the status line entry itself goes only to settings.local.json.

## Reopened on 2026-12-05 (GitHub issues 121 and 787)

The decision of 2026-11-20 (HITLD-606) parked this item until the quota probe lands, on the reasoning that retiring the status line leaves nothing to fix. That reasoning does not hold. `hitld install` rewrites `extraKnownMarketplaces` in the committed .claude/settings.json to a machine-local directory path whenever it is run without `--ref` and `--repo`, status line or not (core/lib/install/install.mjs: the directory source branch); only the status line entry itself goes to settings.local.json. So any re-run of install on a project pinned to a tag moves the pin. Issue 787 reports it again from rc.1.

The owner asked in the chief of staff session for this to be fixed in rc.2, so it needs nothing from HITLD-165 and is planned under Consumer live clause c1. Done when, in addition to the failing test first: an install run without `--ref` leaves an existing pinned marketplace source in .claude/settings.json as it is (and says so), and writes a directory source only when none exists or `--marketplace` is given.
