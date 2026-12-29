# 26. Stages store pipetting modes by name; their Biomek values, speeds included, come from config

Date: 2026-12-15; rewritten 2026-12-28 (option C)

## Status
Proposed (Andy, 2026-12-15, and 2026-12-28: decided in chats those days, with the Biomek changes he
had made; written in the hands-off workflow, so it stands as a proposal until he merges its pull
request, #160). The decision of 2026-12-15 (below, "History") was never released; this one replaces
it before release. (The file keeps its first name, `0026-speeds-as-stage-settings.md`, so links to
it still work.)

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

A test that day showed such variables work (`biomek.md`). So the speed was no longer a property of
a named Biomek item, and Slow, Medium and Fast shared their technique and liquid type: only the
speed told them apart. The first decision (2026-12-15) added two speeds to a stage's stored
settings, beside its four Biomek names.

Then, on 2026-12-16 and 17 (`biomek.md`), Biomek gained techniques that don't fit "one mode, one
technique per end": **`Transfer_Above_v2`** must be used at **both** ends of a Non-Contact row, so
the destination's choice decides the source's technique (and **`Temp_Transfer_Above_Mix_v2`** is
its partner for a source that mixes); and mix steps gained **types**, `T1` to `T5`, techniques that
read no worklist variables. A quick build (#161, closed unmerged) wrote them into stored settings.
Storing Biomek values meant every such rule had to be copied into each stage when it was set, kept
in step when either end changed, and guessed back into a mode when reading a stage, and each change
of a technique name made old plans hold names Biomek no longer has.

Labware and mixes already work another way: a stage never stores its labware type (it's read from
`config/deck.js`, ADR 0007), and a mix is stored as a share, its volume worked out when it's needed
(`mix-volumes.md`). And each run already writes a **Records folder** (ADR 0023), the snapshot of
exactly what ran, including the stage worklist with every technique, liquid type and speed.

## Decision
- **A stage stores its choices, not Biomek values** (Andy, 2026-12-28, "option C", chosen over
  storing a mode's name and its values, or its values only; roadmap item 36, decision 7b): each end
  of a transfer stage holds its **pipetting mode's name**, a mix step its **type of mix**'s name,
  and each its mixes (`stage-list.md`: `sourceMode`, `destinationMode`, `mixType`, `sourceMix`,
  `destinationMix`).
- **The technique, liquid type and speed of each end are worked out from `config/` when they're
  needed**, by one function, `biomekSettings`, in a shared module (`biomek-settings.md`) that the
  file writer, the transfer designer's checks and its page all use. It applies the **pairing**: a
  destination mode may name the technique its row uses at the source (Non-Contact:
  `Transfer_Above_v2`, or `Temp_Transfer_Above_Mix_v2` when the source mixes), keeping the source
  mode's liquid type and speed.
- **A pipetting mode in `config/pipetting-modes.js` is a technique, a technique for mixing (or
  none), a liquid type, a speed, and an optional pair** (Slow 50, Medium 150, Fast 250, Non-Contact
  150 µL/s, keeping what GP_v1's liquid types gave). **A type of mix in `config/mixing.js`** is a
  technique and whether it reads the stage's mix (Standard, `Mix_Only_v1`, does; T1 to T5 don't, so
  a T type stores no mix and its rows leave the mix columns empty).
- **The stage worklist keeps its 19 columns** (ADR 0007): `SrcAspSpeed` and `DestDispSpeed`, added
  on 2026-12-15, hold each row's modes' speeds; a mix step's are empty (every type has fixed
  speeds).
- **Every end must be a mode.** A plan whose stage isn't one is refused, naming the stage.
- **Old plans are translated once, on the way in** (decision 7c): plan files of versions 1 to 15,
  the browser copy and copied items of versions 1 to 7 go through one function
  (`old-settings.md`) before any check, only in memory; saving writes the new form (plan files
  version 16, copied items version 8). GP_v1's names map to modes by a fixed table, and the values
  written between 2026-12-15 and 2026-12-28 are matched to the modes they came from.
- **Old names live only in `config/former-names.js`** (decision 6): GP_v1's names (fixed history),
  former technique names (`Transfer_Above_v1` → `Transfer_Above_v2`), and former mode and type
  names, so a rename is a change to `config/` alone.

## Why
- **One source of truth.** A mode's values are written once, in `config/`; nothing in a plan can
  drift from them, and nothing has to guess a mode back from values (the 2026-12-15 design matched a
  stage's technique, liquid type and speed against every mode to show its menu).
- **Modes work as labware and mixes already do**, so the tools have one way of handling "what this
  choice means on the Biomek".
- **Rules that span both ends** (the pairing), and types that ignore the worklist, are a function
  of the choices, applied in one place, rather than state kept matched by every edit.
- **The Records folder is the record of what ran**: a plan is a description of intent, and the
  folder written with each run keeps the exact Biomek values used.

## Consequences
- **A change to a mode in `config/` changes every plan that uses it**, as a change to a labware type
  in `config/deck.js` or to a mix rule already does. **The lab rule** (Andy, 2026-12-28): to change
  what a mode does while old plans keep the old behavior, make a new mode with a new name, don't
  edit the old one, as for techniques (`_v2`; `biomek.md`, "Naming rules").
- **Liquid types live per mode in `config/`**, no longer per stage. Using another liquid type means
  a new mode.
- **Renaming a mode or a type** needs its old name in `config/former-names.js`, or plans saved
  with it are refused on opening.
- **A free speed per stage**, if wanted later (roadmap item 36, "Still open"), would be an override
  in a stage's settings that `biomekSettings` applies, not a return to stored values.
- A plan whose stage can't be matched to a mode (stand-in names from before 2026-10-28, or a mode
  since removed from `config/`) can't be opened; it's refused with a message naming the stage.
- The stage worklist's columns are an interface with the method (ADR 0007, "Consequences"): GP_v1,
  whose techniques read their speeds from liquid types that no longer exist, can't run files written
  since 2026-12-15, and GP_v2 can't run files written before. Files are written for one run, so this
  matters only for a run folder written before the change and run after it.
- **Not yet known** (roadmap item 36, "To check at the Biomek"): how much each T type aspirates, so
  the designer checks no volume for a T type mix step beyond its placeholder transfer (roadmap,
  "Technical debt").

## History
- **2026-12-15 (Andy), never released:** a stage's settings held the two speeds,
  `sourceAspirateSpeed` and `destinationDispenseSpeed`, beside its four Biomek names (kept "in case
  we want to use it later"); the designer read a stage's mode back from its technique, liquid type
  and speed; plans made for GP_v1 were translated on opening (plan files version 15, copied items
  version 7). Replaced on 2026-12-28 by the decision above, for the reasons in "Context" and "Why".
