# biomek-settings — specification

> **Draft (2026-12-28, option C, roadmap item 36).** New module, from Andy's decision 7b of
> 2026-12-28 (a stage stores its choices, and the Biomek values are worked out from `config/` by one
> function that the file writer, the designer's checks and the page all use). Written in the
> hands-off workflow (CLAUDE.md, "Workflows"), so the choices made for Andy are listed in the pull
> request (#160). Still to review: every message; the helpers' names; **T types' aspirate volumes
> not yet known** (roadmap, "Technical debt": nothing here checks a well's volume, but a later
> `aspirateVolume` per type would be read from `config/mixing.js` beside the type's technique). All
> Biomek names are to be reviewed at the Biomek after 2027-01-02 (roadmap item 36, decision 7).

## 1. Purpose
`biomek-settings.js` works out, from a stage's settings (`stage-list.md`) and `config/`, the
**Biomek values** each end of the stage uses: its technique, liquid type and speed. A stage stores
only the user's choices (a pipetting mode's name at each end, or a mix step's type of mix, and its
mixes); this module is the **one place** that turns those choices into what the stage worklist says
(roadmap item 36, decision 7b: one source of truth, no copies of a mode's values to drift).

It also answers the small questions that follow from the same rules, so no other module works them
out again: whether a name is a mode usable at an end, or a type of mix; whether an end of a
transfer stage can mix, given the other end; whether a type of mix takes a mix from the worklist;
and whether a stage's dispense touches the liquid.

It's shared because modules of more than one kind need it: the file writer (`file-writer.md`, a
shared module, which can't import tool code), `possible-contamination` (shared), and the transfer
designer (a tool, which re-exports it for its other modules). It imports only `config/` (and `error-messages` for its messages); never a
tool's code.

## 2. Scope
Version 1 works out a transfer stage's and a mix step's Biomek values, and the helpers in section 4.

Not in version 1:
- **Checking a stage's settings.** Its callers check (the transfer designer on every change of
  settings, `transfer-designer.md`, "Pipetting modes" and "Mixing"); this module throws if given
  names `config/` doesn't have, or a combination its rules can't turn into Biomek values (section 5),
  so a caller that forgot to check finds out at once rather than writing a wrong file.
- **Speeds other than the modes'** (a free speed per stage: roadmap item 36, "Still open"). If it
  comes, it would be an override in a stage's settings that this function applies.
- **T types' aspirate volumes** (roadmap, "Technical debt", "No volume check for T type mix steps").
- **Holding any name itself.** Every mode, type, technique and liquid type comes from `config/`, so a
  rename or a new `_v2` is a change there only (roadmap item 36, decision 6).

## 3. The rules
The module reads `PIPETTING_MODES` (`config/pipetting-modes.js`) and `MIX_STEP_TYPES` and
`MIX_STEP_LIQUID_TYPE` (`config/mixing.js`); what each holds is described in `transfer-designer.md`,
"Configuration".

**A transfer stage** (`mixType` `null`; `sourceMode` and `destinationMode` mode names):
- **The destination** uses its mode (`destinationMode`, a mode usable at the destination): the
  mode's `mixingTechnique` when the stage mixes there (`destinationMix` isn't `null`), else its
  `technique`; its `liquidType`; and its `speed` as the dispense speed.
- **The source** uses its mode (`sourceMode`, a mode usable at the source): its `liquidType`, and
  its `speed` as the aspirate speed; and its technique:
  - **paired** (Andy, 2026-12-28, roadmap item 36, decision 7a): when the destination's mode has a
    `pairedSource` (not `null`), the source's technique is the destination mode's `pairedSource`, or
    its `pairedMixingSource` when the stage mixes at the source (`sourceMix` isn't `null`). The
    source mode's liquid type and speed are kept, so Slow, Medium and Fast still set the aspirate
    speed. Why: some techniques must be used at both ends of a row (`Transfer_Above_v2`,
    `biomek.md`), so the destination's choice decides the source's technique;
  - otherwise, the source mode's `mixingTechnique` when the stage mixes at the source, else its
    `technique`.
- An end that mixes when the technique for mixing is `null` (its mode, or the pair, can't mix) has
  no Biomek values: the function throws (section 5). The transfer designer never stores such a stage.

**A mix step** (`sourceMode` and `destinationMode` `null`; `mixType` a type's name):
- **both ends** use the type's `technique` (`Mix_Only_v1` for Standard, `T1` … `T5`; the names in
  `config/mixing.js`) and `MIX_STEP_LIQUID_TYPE`; **both speeds are `null`**, since every type's
  technique has fixed speeds of its own (Andy, 2026-12-15 and 2026-12-17; `biomek.md`), so the file
  writer leaves the speed columns empty. Its mixes don't change its techniques.

**Whether an end can mix** (`canMix`), for a transfer stage's two modes:
- the **destination** can mix when its mode's `mixingTechnique` isn't `null`;
- the **source** can mix when, with a paired destination (its mode's `pairedSource` not `null`), the
  destination mode's `pairedMixingSource` isn't `null`; otherwise when the source mode's
  `mixingTechnique` isn't `null`. So, with today's `config/`, a Slow source can mix whatever the
  destination, through `Temp_Transfer_Above_Mix_v2` when the destination is Non-Contact.

**Whether a type of mix takes a mix** (`mixStepTypeUsesMix`): the type's `usesMix` in `config/`
(`true` for Standard, which reads the destination mix from the worklist; `false` for T1 to T5, which
read no worklist variables; `biomek.md`).

**Whether a stage's dispense touches the liquid** (`destinationTouchesLiquid`): `false` only for a
transfer stage whose destination mode's `touchesLiquid` is `false` and which doesn't mix at the
destination; `true` otherwise, a mix step included (its wells are touched; ADR 0021). Its speed
plays no part (2026-12-15: a dispense touches the liquid or not whatever its speed).

## 4. Interface
The module exports these functions. None changes what it's given.

| Function | Returns |
|---|---|
| `biomekSettings(settings)` | the stage's Biomek values (section 3), as a new frozen object with exactly these properties, in this order: `{ sourceTechnique, sourceLiquidType, sourceAspirateSpeed, destinationTechnique, destinationLiquidType, destinationDispenseSpeed }`. The speeds are numbers of µL/s, or `null` (a mix step). Throws (section 5) for a name `config/` doesn't have, or an end that mixes and can't. |
| `isModeFor(end, name)` | `true` if `config/` has a pipetting mode called `name` usable at `end` (`"source"` or `"destination"`), else `false`. Never throws: any other value of `end` or `name` gives `false`. |
| `isMixStepType(name)` | `true` if `name` is the name of one of `MIX_STEP_TYPES`, else `false`. Never throws. |
| `canMix(settings, end)` | for a transfer stage's settings, whether `end` can mix (section 3); the mixes in `settings` are ignored. Throws for a mix step's settings, an `end` that isn't one, or a mode name `config/` doesn't have at that end. |
| `mixStepTypeUsesMix(name)` | whether a mix step of type `name` takes a destination mix (its `usesMix`). Throws for a name that isn't a type. |
| `destinationTouchesLiquid(settings)` | whether the stage's dispense touches the liquid (section 3). Reads only the destination's mode (and the kind and the destination mix): an unknown `sourceMode` doesn't throw; an unknown `destinationMode` or `mixType` throws as `biomekSettings` does. |

`settings` is a stage's settings as the stage list holds them (five properties). The functions
don't check their form: only the properties named in section 3 are read.

Example, with today's `config/`:
```js
biomekSettings({ sourceMode: "Slow", destinationMode: "Non-Contact", mixType: null,
                 sourceMix: { share: 90, times: 3, speed: 400 }, destinationMix: null });
// { sourceTechnique: "Temp_Transfer_Above_Mix_v2", sourceLiquidType: "Fluids", sourceAspirateSpeed: 50,
//   destinationTechnique: "Transfer_Above_v2", destinationLiquidType: "Fluids", destinationDispenseSpeed: 150 }
biomekSettings({ sourceMode: null, destinationMode: null, mixType: "T3",
                 sourceMix: null, destinationMix: null });
// { sourceTechnique: "T3", sourceLiquidType: "Fluids", sourceAspirateSpeed: null,
//   destinationTechnique: "T3", destinationLiquidType: "Fluids", destinationDispenseSpeed: null }
canMix({ sourceMode: "Medium", destinationMode: "Non-Contact", … }, "destination");   // false
```

## 5. Errors
These are errors in the calling code, not the user's: every caller checks names first (the
transfer designer refuses a stage whose names aren't in `config/`, with messages of its own). The
messages still say what's wrong, with values shown by `describeValue` (`error-messages` module).

| Problem | Message |
|---|---|
| `sourceMode` or `destinationMode` isn't a mode usable at that end | `biomekSettings: "Fastest" isn't a pipetting mode for the source in config/pipetting-modes.js.` (or `the destination`; the function's name first: `canMix: …`, `destinationTouchesLiquid: …`) |
| `mixType` isn't a type of mix | `biomekSettings: "T9" isn't a type of mix in config/mixing.js.` (`mixStepTypeUsesMix: …` likewise) |
| Settings that are neither kind (a mode at one end only, both modes and a type, or none of them) | `biomekSettings: a stage's settings have a mode at both ends (a transfer stage) or a type of mix (a mix step), but got sourceMode "Slow", destinationMode null and mixType null.` |
| An end mixes, and its technique for mixing is `null` | `biomekSettings: the destination mixes, but Non-Contact at the destination has no technique for mixing.` (at the source with a paired destination: `the source mixes, but Non-Contact at the destination pairs the source with a technique that can't mix.`) |
| `canMix` given a mix step's settings | `canMix: a mix step's ends don't use modes; its type of mix says whether it mixes.` |
| `canMix` given an `end` that isn't one | `canMix: the end must be "source" or "destination", but got "middle".` |

`destinationTouchesLiquid` never reads `sourceMode`, so an unknown source mode isn't an error
there (only the destination decides whether the dispense touches the liquid).

The checks run in this order: the kind (for `biomekSettings` and `destinationTouchesLiquid`); then
the destination's mode, then the source's (the source's technique depends on the destination's
mode), or the type; then mixing, destination first. For `canMix`: the kind, the end, then the
destination's mode, then the source's.

## 6. Test cases
Each becomes at least one unit test in `biomek-settings.test.js`, inside
`describe("biomek-settings", …)`. Following CLAUDE.md, "Tests follow `config/`": modes and types
are found in `PIPETTING_MODES` and `MIX_STEP_TYPES` by their properties (`ends`, `pairedSource`,
`mixingTechnique`, `usesMix`), never by name, and every expected technique, liquid type and speed is
read from the mode or type found. A case whose mode can't be found in today's `config/` (e.g. no
paired destination) is skipped with a message saying why, so a later `config/` change can't make
it fail for the wrong reason.

**Transfer stages**
- For every mode `S` usable at the source and every mode `D` usable at the destination **without**
  a `pairedSource`, with no mixes: the source gets `S.technique`, `S.liquidType`, `S.speed`; the
  destination `D.technique`, `D.liquidType`, `D.speed`.
- The same with a source mix, for every `S` with a `mixingTechnique`: the source gets
  `S.mixingTechnique`; with a destination mix, for every `D` with one: the destination gets
  `D.mixingTechnique`; the other end is unchanged by the other end's mix.
- **Pairing**: for every `S` and every `D` **with** a `pairedSource`: without a source mix, the
  source's technique is `D.pairedSource`; with one (when `D.pairedMixingSource` isn't `null`), it's
  `D.pairedMixingSource`; in both, its liquid type and speed are `S`'s, and the destination is `D`'s
  (`D.technique`). (With today's `config/`: Slow, Medium and Fast sources before Non-Contact get
  `Transfer_Above_v2`, or `Temp_Transfer_Above_Mix_v2` mixing, at 50, 150 and 250 µL/s.)
- The result has exactly the six properties, in section 4's order, and can't be changed.

**Mix steps**
- For every type `T` of `MIX_STEP_TYPES`: both techniques are `T.technique`, both liquid types
  `MIX_STEP_LIQUID_TYPE`, both speeds `null`; the same with a `destinationMix` and with none.

**Helpers**
- `isModeFor` is `true` for each mode at each end in its `ends` and `false` at an end not in them
  (a destination-only mode at the source); `false` for `"Fastest"`, `null`, `5`, `""`, and for an
  end `"middle"`; and `false` for a type of mix's name.
- `isMixStepType` is `true` for each type's name, `false` for a mode's name, `null` and `5`.
- `canMix` at the destination equals `D.mixingTechnique !== null` for every `D`; at the source, for
  every `S` and `D`, equals `D.pairedMixingSource !== null` when `D.pairedSource` isn't `null`, else
  `S.mixingTechnique !== null`; it ignores the stage's mixes (the same answer with and without).
- `mixStepTypeUsesMix` equals each type's `usesMix`.
- `destinationTouchesLiquid`: `false` for a destination mode with `touchesLiquid` `false` and no
  destination mix, at every source mode; `true` for every mode with `touchesLiquid` `true`, mixing or
  not; `true` for every mix step type.

**Errors** (each row of section 5 has a test)
- `biomekSettings` with `sourceMode` `"Fastest"`; with a destination-only mode as `sourceMode`; with
  `destinationMode` `"Fastest"` and a bad `sourceMode` too (reports the destination, by the order of
  checks); with `mixType` `"T9"`; with each of the three wrong combinations.
- An end that mixes and can't: a destination mode with `mixingTechnique` `null` and a
  `destinationMix` (found in `PIPETTING_MODES`; skipped if none).
- `canMix` with a mix step's settings, with `end` `"middle"`, with an unknown mode.
- `mixStepTypeUsesMix("T9")`.
- `destinationTouchesLiquid` with `sourceMode` `"Fastest"` and a known destination mode doesn't
  throw, and gives the destination mode's answer; with `destinationMode` `"Fastest"` it throws.
- Nothing given is changed (the settings and their mixes are as they were).

## 7. REPL
`scripts/repl.js` gets a `biomek-settings` topic (CLAUDE.md, "Keep the REPL complete") showing
section 4's examples: a Slow source mixing before a Non-Contact destination, the same without the
source mix, a Medium-to-Medium stage, a T3 mix step and a Standard one, and `canMix` at each end.
