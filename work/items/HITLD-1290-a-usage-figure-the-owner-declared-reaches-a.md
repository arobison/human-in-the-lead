---
id: HITLD-1290
title: A usage figure the owner declared reaches a fresh successor orchestrator, so the gate does not read STOP until the owner types it in a session they never open
kind: work
state: proposed
created: 2026-12-04
project: HITLD-15
---

## Done when

- A usage figure the owner declared in the chief of staff session reaches a fresh successor orchestrator's quota gate without the owner typing it in the orchestrator's session, and the record keeps who declared it and the owner's words it came from. A successor started on a new device after a hand-over does not read mode stop for want of a reading while a declared figure is current.
- The figure is accepted only when it carries the owner's own turn as its source; an orchestrator or executor cannot make one up, and a figure relayed by another session without that source is still refused.
- The approach is settled first and listed under calls: a declared figure travels in the store with its proof (as the owner's answers do, HITLD-515), or the gate reads it from the chief of staff's own snapshot. Whatever it is, usage snapshots measured on a machine stay machine-local (design 3.2).
- A test covers a fresh device that pulls the store and reads normal from a declared figure, and a forged figure with no owner turn that it refuses. `npm run check`, the offline eval gate and `hitld work check` pass.

## Why

Found 2026-12-04. The owner typed "usage is reset and is at 5% now" in the chief of staff session. The chief of staff declared it and pushed the store; the new orchestrator (orch-23) pulled to version 00000597 and `hitld quota status` still read mode stop with "no reading yet". Usage snapshots are machine-local by design (the store's `.gitignore` lists `/usage/`, design 3.2), so the reading never left the chief of staff's container. The orchestrator's skill records a figure only from the owner's own typed words in its session, and the owner talks only to the chief of staff, so every successor orchestrator starts at stop and holds all dispatch until the figure is typed again somewhere the owner never goes. Orch-22 hit the same wall earlier the same day.

## Notes

Next release by default (the rc.2 freeze, HITLD-874), unless the owner places it. Related, done: HITLD-149 (`quota declare` from the owner's own turn), HITLD-148 (the owner's settings travel in the store), HITLD-164 (how the gate treats a declared figure). Open: HITLD-323 (a cloud session can reach the private store).

Checked: quota declare, usage/snapshots.jsonl, machine-local and fresh successor. Found HITLD-149 (declare exists, writes only the local snapshot file), HITLD-148 (settings, not usage readings, travel), HITLD-323 (store reach, proposed). None covers a declared figure reaching a successor device. No duplicate.
