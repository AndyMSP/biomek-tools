# 26. Speeds as stage settings, read by GP_v2's techniques from the stage worklist

Date: 2026-12-15

## Status
Proposed (Andy, 2026-12-15: decided in a chat that day, with the Biomek changes he had made; written
in the hands-off workflow, so it stands as a proposal until he merges its pull request).

## Context
Until 2026-12-15 a pipetting mode's speeds came from its **liquid type**: Slow, Medium and Fast were
liquid types in Biomek Software, each with its own aspirate and dispense speeds, and otherwise the
same (`docs/domain/biomek.md`). A stage stored a technique and a liquid type at each end, and the
transfer designer told the modes apart by them.

On 2026-12-15 Andy cleaned up the lab's Biomek project as **GP_v2** (`biomek.md`, "Techniques and
liquid types in GP_v2"):
- the lab's techniques were renamed with a version: `Transfer_Submerged_v1`,
  `Transfer_Submerged_Mix_v1`, `Transfer_Above_v1` and `Mix_Only_v1`;
- liquid types Slow, Medium and Fast were deleted; **Fluids** is the only liquid type the lab
  uses, and every well has it;
- every lab technique has **Override Liquid Type Settings** on, so the liquid type's values are
  ignored; the three Transfer techniques' aspirate and dispense speeds are worklist variables,
  `=SrcAspSpeed` and `=DestDispSpeed` (µL/s); `Mix_Only_v1`'s are fixed at 150 µL/s.

A test that day showed such variables work: two rows asking for 50 and 300 µL/s, and the reverse,
moved the plunger at exactly those speeds (`biomek.md`).

So the speed is no longer a property of a named Biomek item, and Slow, Medium and Fast now share
their technique and liquid type: only the speed tells them apart.

## Decision
- **A stage's settings hold two speeds** (`stage-list.md`): `sourceAspirateSpeed` and
  `destinationDispenseSpeed`, each a number of µL/s or `null` (none given). The file writer writes
  them in two new stage-worklist columns, `SrcAspSpeed` and `DestDispSpeed`, added last, empty for
  `null` (ADR 0007).
- **The liquid types stay** in the settings and the files (Andy: "in case we want to use it later").
  Every mode uses Fluids for now.
- **A pipetting mode is a technique, a liquid type and a speed** (`config/pipetting-modes.js`): Slow
  50, Medium 150, Fast 250, Non-Contact 150 µL/s, keeping what GP_v1's liquid types gave. The
  designer reads a stage's mode back from all three.
- **A mix step gives no speed** (`null` at both ends), so its rows leave the columns empty, as a row
  leaves any column it doesn't use: `Mix_Only_v1` has fixed speeds (Andy, 2026-12-15).
- **Plans made for GP_v1 are translated when opened** (plan files version 15, copied items version
  7): each GP_v1 technique and liquid type pair becomes the mode it stood for, with that mode's
  speed, since Biomek no longer has GP_v1's names (`transfer-designer.md`, "Plans made for GP_v1").
- **Names live only in `config/`**: the technique names are written in `config/pipetting-modes.js`
  and `config/mixing.js` alone, so a new version of a technique is a change there.

## Consequences
- Speeds become numbers in the plan and the files, like mix speeds, so they're safe from someone
  editing a liquid type in Biomek Software (`biomek.md`, the lab rule). A free speed per stage, in
  place of the three modes, would need only a page change and no new file format (roadmap, item 36,
  "Still open").
- Every older plan opens with the same behavior it had: the translation keeps each end's mode and
  mixing, and the speeds equal what its old liquid type gave.
- The stage worklist's columns are an interface with the method (ADR 0007, "Consequences"): GP_v1,
  whose techniques read their speeds from liquid types that no longer exist, can't run files written
  after this change, and GP_v2 can't run files written before it. Files are written for one run,
  so this matters only for a run folder written before the change and run after it.
- What a plan naming a `_v1` technique should do once a `_v2` exists is still to decide (roadmap,
  item 36).
