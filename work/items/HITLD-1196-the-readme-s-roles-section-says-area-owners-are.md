---
id: HITLD-1196
title: The README's roles section says area owners are designed, not built, matching the intro
kind: work
state: proposed
created: 2026-11-30
project: HITLD-15
---

## Done when



- README.md line 120 (Roles and decision rights) no longer says area owners "hold delegated rights over parts of the project" as if built. It says they are designed (part 4.5) and that in v0.1.0-rc.1 decisions are answered only by the owner, as line 38 already says.
- Every link in the changed text resolves, and the public-text checks pass.

## Notes

Found after HITLD-1193 merged (PR 757): the intro and line 38 say area owners are designed, but the Roles section still reads as built. Owner-held (public text), so it needs the owner's yes before merge.

Checked: searched the tracker for "delegated rights", "area owner" and "Roles line" on 2026-11-30. HITLD-82 (names), HITLD-1193 (done; fixed other lines) and HITLD-1194 (design revision) do not cover this line.
