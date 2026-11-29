---
id: HITLD-1085
title: Whoever files a proposal or work item first searches open and recent items, decisions and GitHub issues, and names what it found in the item
kind: work
state: proposed
created: 2026-11-29
project: HITLD-15
constraint_of: [HITLD-405 c?]
---

## Done when



## Done when

- A standing rule in the chief of staff, orchestrator and curator skills: before filing a proposal or work item, search the open and recently done items, the decisions (answered ones too), the design parts, and the open GitHub issues by key terms and by the files and commands the item names. The search is a command, not memory.
- The item records the result in its Notes as "Checked: HITLD-N (how it relates), none overlapping", so a reviewer can see the search happened and what it found.
- When the search finds an item that already covers the idea, the filer widens or annotates that item, or says in one line why a new one is needed; it does not file a near-copy.
- A deterministic check backs the rule: `hitld work new` (or a read command the skill names) prints the nearest existing items by title and key terms, and refuses a new proposal until the filer names what it checked. A test files a copy of an existing item's idea and checks the refusal, and a test with a genuinely new idea checks it files.
- The same rule covers follow-up items an executor or reviewer asks the orchestrator to file: the request carries the "Checked" line.
- `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

In the 2026-11 run, the chief of staff proposed seven design items from the friction of one session without searching the tracker. The owner said some were already designed; two were duplicates of HITLD-674 and HITLD-804, HITLD-148 and HITLD-149, and the other five had to be narrowed or turned into notes. The owner then asked for a standing rule so this stops.

Existing rules cover part of it: HITLD-181 (check work items when meeting a problem), HITLD-387 (a repeated error appends to an item already tracking it) and HITLD-597 (look decisions up before claiming state or asking a question). None covers filing a proposal or a design item.

## Notes

Raised by the owner on 2026-11-29. The chief of staff follows the rule by hand from now on: before any new proposal, search `work/items`, `docs/design` and open issues, and name the nearest items in the item. List each case in the digest until this is built. Related: HITLD-597 (same idea for claims and questions; build the lookup once and share it), HITLD-181, HITLD-387, HITLD-1033. Skill wording plus a `work new` change: owner-held.

Checked: HITLD-597 (sibling, covers decisions and claims, not filing), HITLD-387 and HITLD-181 (investigations only), no item covers the filing search itself.
