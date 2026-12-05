---
id: HITLD-1308
title: The chief-of-staff digest lists each outside request with its whole Need record, and curate flags a general-form Need only on a proposed item
kind: work
state: proposed
created: 2026-12-05
project: HITLD-15
---

## Done when

- The digest line for an outside request carries its whole five-line Need record, or a link to it, not only its source, item and Recommended line.
- `skills/curate/SKILL.md` flags a Need block that recommends a general form naming no other case only on a proposed item, as the standing rule says.
- The skill text and its plugin copies match, and `npm run check` and `hitld work check` pass.

## Why

The independent read of PR 806 (HITLD-1130) found the digest line narrower than the Done-when wording, and curate flagging a general-form Need in any state, which goes past the rule that only proposed items are held. Both were accepted at merge as nits.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Owner-held at merge (skill text). Related: HITLD-1130, HITLD-1131.

Checked: searched work/items for Need record and Need block; found HITLD-1130 and HITLD-1131 which built the rule; neither fixes these two nits.
