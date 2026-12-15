# stage-list — specification

> **Draft (2026-10-23; revised 2026-10-26 and 2026-10-30).** Written for v0.2.0 (ADR 0008). Decided
> by Andy: a stage gets all six settings when it is added (2026-10-30: two of them its mixing,
> `sourceMix` and `destinationMix`; ADR 0007, "Mixing"); probes aren't stage settings (2026-10-30:
> each tip change chooses its probes; ADR 0007, "Tip changes"); tips aren't stage settings
> (2026-10-26: tip changes are the plan's own entries, between stages; ADR 0007, amended
> 2026-10-26); its sources and its destinations each have their own technique and liquid type;
> labware types aren't stage settings (each labware's type is in the deck description in `config/`);
> settings are checked for form only (callers choose names from `config/`; techniques aren't checked
> against tip types yet); `remove` doesn't know about transfers, and the transfer designer's logic
> module removes a stage's transfers with it; an ID can come back after undo. Still to review: the
> wording. (The review point about an empty probes list, PR #37, moves with probes to the transfer
> designer.)
>
> **Draft change (2026-12-15, GP_v2 speeds; roadmap item 36; ADR 0026):** a stage has **eight**
> settings: two new ones, `sourceAspirateSpeed` and `destinationDispenseSpeed`, each `null` or a
> number of µL/s above 0 (section 3), since in the GP_v2 Biomek project the lab's techniques take
> their speeds from the stage worklist rather than from a liquid type. The four names stay, so a
> liquid type can still be chosen (Andy, 2026-12-15). Sections 3 to 6. Settings with six
> properties (the form before 2026-12-15) are refused as missing the two speeds; reading older plan
> files is the plan file's job (`plan-file.md`). Written in the hands-off workflow; it becomes Final
> once built and tested by Andy.

## 1. Purpose
`stage-list.js` holds the stages of a **plan** (`docs/glossary.md`): each stage's ID, name and
settings. A **stage** (`docs/glossary.md`) is a group of operations that run in any order and share
one set of settings. On the Biomek, each stage becomes one row of the stage worklist per substage
(`docs/glossary.md`; ADR 0007, amended 2026-10-26).

It also makes stage IDs. Each transfer in the operation list names its stage by one of these IDs, and
this list is where the tools look up that stage's name and settings (ADR 0008).

It holds no transfers and knows nothing about the run order. The order stages run in is the order of
their transfers in the operation list, and nowhere else. This list's order means nothing; stages are
looked up by ID.

## 2. Scope
Version 1 lets code add a stage (which makes its ID), rename it, change its settings, remove it, and
look stages up.

Not in version 1 (see `docs/roadmap.md`):
- **Checking settings against the configuration**, such as whether a technique is one of
  the pipetting modes in `config/pipetting-modes.js` or suits the tip type. This module checks only that each setting has the
  right form (section 3). For v0.2.0 callers choose names from `config/`, and techniques aren't
  checked against tip types (roadmap, "Technical debt").
- **Knowing about transfers.** Removing a stage that still has transfers isn't refused here; the
  transfer designer's logic module removes its transfers with it (section 3).
- **Tips.** Tip changes, and the tip type they load, are the plan's own entries between stages
  (`docs/glossary.md`, "Tip change"), held by the transfer designer, not by stages.
- **Probes.** Since 2026-10-30 each tip change chooses its probes, and every stage using its tips
  uses all of them (ADR 0007, "Tip changes"), so probes are held by the transfer designer with the
  tip changes, not by stages.
- **Replacing only some tips** (an `UnloadProbes` setting, ADR 0007).
- **Checking a mix against the technique,** such as a mix with a technique that doesn't mix. The
  transfer designer keeps them matched (ADR 0007, "Mixing"); this module checks each setting's form.
- **Saving and loading** the list as a file.

## 3. Data model
**The list**
- A stage list is an instance of the `StageList` class, created with `new StageList()`. A new list
  is empty.
- A list is **immutable**, like the operation list: adding, renaming, changing or removing a stage
  returns a new list and leaves the original unchanged, so code must keep the result. A tool that
  offers undo keeps each version of the operation list and stage list together, so undo can go back
  to both (ADR 0008).
- The list keeps its own copy of everything it's given. Changing an object after passing it in never
  changes the list, and stages read from the list can't be changed.

**A stage**
```js
{
  id: "3",
  name: "Seeding",
  settings: {
    sourceTechnique: "Aspirate_Slow",
    sourceLiquidType: "Cells",
    destinationTechnique: "Dispense_Clean",
    destinationLiquidType: "Cells",
    sourceAspirateSpeed: 50,
    destinationDispenseSpeed: null,
    sourceMix: { share: 90, times: 3, speed: 400 },
    destinationMix: null
  }
}
```
(The names above are only examples. This module checks a name's form, not whether it's in
`config/`.)

- `id` is made by the list; code never chooses one (below).
- `name` is chosen by the user: text that isn't blank and has no whitespace at the start or end.
  Two stages may have the same name (for example two "Seeding" stages).
- `settings` is an object with exactly eight properties. Any missing or extra property is rejected,
  so a typo such as `tiptype` is caught rather than stored. As in the operation list, only properties
  the object holds itself count.

**Settings**

| Setting | What it is | Form |
|---|---|---|
| `sourceTechnique` | the Biomek technique for aspirating from the sources, by name, as in Biomek Software | a name (below) |
| `sourceLiquidType` | the Biomek liquid type at the sources, by name | a name |
| `sourceAspirateSpeed` | how fast the tips aspirate from the sources, in µL/s, or `null` for none given | `null` or a speed (below) |
| `destinationTechnique` | the Biomek technique for dispensing into the destinations, by name | a name |
| `destinationLiquidType` | the Biomek liquid type at the destinations, by name | a name |
| `destinationDispenseSpeed` | how fast the tips dispense into the destinations, in µL/s, or `null` for none given | `null` or a speed (below) |
| `sourceMix` | how the stage mixes its sources before aspirating, or `null` if it doesn't | `null` or a mix (below) |
| `destinationMix` | how the stage mixes its destinations after dispensing, or `null` if it doesn't | `null` or a mix (below) |

- A **name** is text that isn't blank and has no whitespace at the start or end (`checkName`,
  `input-checks` module). Biomek finds these only by their exact names (`biomek.md`), so stray spaces
  would make it fail.
- **Sources and destinations each have a technique and a liquid type,** because Transfer From
  File sets them separately, in its source configuration and its destination configuration
  (B56358AF, 22-13 and 22-14). A stage may, for example, aspirate slowly and dispense above the
  liquid so the tip stays clean.
- **A speed** (new 2026-12-15; ADR 0026) is a number of µL/s above 0, like a mix's `speed`. There's
  no upper limit here, as there's none on a mix's speed: Biomek's limits for a worklist speed aren't
  known (`biomek.md`, "Not yet known"). `null` means the stage gives no speed for that end: the file
  writer then leaves that end's speed column empty (`file-writer.md`), which is right for a
  technique whose speeds don't come from the worklist, such as a mix step's. Which speed goes with
  which technique is the caller's choice (the transfer designer's pipetting modes); this module only
  checks the form. Each end has one speed because Transfer From File aspirates with the source's
  technique and dispenses with the destination's (B56358AF, 22-13 and 22-14), so the source's
  dispense speed and the destination's aspirate speed are never used.
- **A mix** (`docs/glossary.md`, "Mix") is an object with exactly three properties, as only
  properties the object holds itself count (as for settings):
  - `share`: the share of the well's volume to mix, a percentage: a number above 0 and at most 100;
  - `times`: how many times to mix: a whole number, at least 1 (a technique that mixes refuses 0;
    `biomek.md`);
  - `speed`: how fast, in µL/s: a number above 0.

  The list stores its own copy of a mix, which can't be changed. Whether a stage mixes, and with
  what values, is the caller's choice (ADR 0007, "Mixing"); this module only checks the form.
- **Labware types aren't settings.** A labware's type is a fact about the labware, not the stage,
  so it is stated once, in the deck description in `config/`, and looked up from there. That way a
  stage can't disagree with the labware its transfers use. Transfer From File needs all of a step's
  sources to be one labware type, and all its destinations one labware type (B56358AF, 22-13), so
  the file writer splits a stage that mixes them into substages, using the labware its transfers
  name (ADR 0007, amended 2026-10-26).
- **Tips aren't settings** (Andy, 2026-10-26). Changing tips is its own event between stages, with
  its own tip type: a tip change (`docs/glossary.md`). The stages after a tip change use its tips
  until the next one, so stages sharing tips can't disagree about their tip type. Earlier versions
  of this specification had `tipType` and `changeTipsFirst` settings; settings still giving them
  are refused as extra settings (section 5).
- **Probes aren't settings** (Andy, 2026-10-30). Each tip change chooses which probes get tips, and
  every stage using those tips uses all of them (ADR 0007, "Tip changes"): there's never a benefit
  to a stage using fewer probes than have tips. Settings still giving `probes` (as before
  2026-10-30) are refused as extra settings; reading older plan files is the plan file's job
  (`plan-file.md`).

**IDs**
- An ID is text: the number of the stage as it was added, counting from 1: `"1"`, `"2"`, `"3"` … It
  is text because the operation list's `stage` property is text.
- The list keeps a counter of the next ID. Removing a stage never moves the counter back, so a
  removed stage's ID is never given to another stage in later versions of the list.
- An ID carries no meaning: it isn't the stage's name or its position in the run. Code never reads
  anything from an ID except whether two are the same.
- Each version of the list carries its own counter. Going back to an earlier version (undo) also goes
  back to its counter, so after an undo the next stage added can get an ID used in the undone
  version. That's safe, because the operation list kept with that earlier version doesn't name that
  ID either.
- This relies on a tool's undo history being cleared of redo steps whenever a new edit follows an
  undo, as editors usually do; otherwise a redo could bring back a second stage with the same ID.
  The transfer designer's specification says so.

**Removing**
- `remove` takes a stage out. It doesn't check whether transfers still name it, because this module
  doesn't see the operation list. A transfer naming a stage that isn't in the stage list would leave
  the file writer with no settings for it, so a stage's transfers must go with it. The transfer
  designer's logic module (`transfer-designer.js`) removes a stage's transfers along with the stage
  (Andy, 2026-10-26). (The file writer also refuses a transfer whose stage isn't in the stage
  list.)
- A stage with no transfers can stay in the list. It has no place in the run order and isn't run
  (ADR 0008).

## 4. Interface
The module exports one class, `StageList`.

| Member | Visibility | Description |
|---|---|---|
| `constructor()` | public | Creates an empty list. Takes no arguments. |
| `add(name, settings)` | public | Checks `name` and `settings` and returns `{ stageList, id }`: a **new** list holding the new stage, and the ID it was given. The original list is unchanged. Throws if `name` or `settings` isn't valid. |
| `rename(id, name)` | public | Returns a **new** list in which stage `id` has the name `name`; its ID and settings are unchanged. Throws if `id` isn't in the list or `name` isn't valid. |
| `changeSettings(id, settings)` | public | Returns a **new** list in which stage `id` has the settings `settings`, which replace all its settings; its ID and name are unchanged. Throws if `id` isn't in the list or `settings` isn't valid. |
| `remove(id)` | public | Returns a **new** list without stage `id`. Throws if `id` isn't in the list. |
| `has(id)` | public | Returns `true` if stage `id` is in the list, otherwise `false`. Never throws. |
| `get(id)` | public | Returns stage `id`, as `{ id, name, settings }`, which can't be changed. Throws if `id` isn't in the list. |
| `listStages()` | public | Returns every stage, in the order they were added, as a new list each time. That order means nothing about the run order. |
| `#stages` | private | The stored stages. |
| `#nextNumber` | private | The number the next stage's ID will be made from. Starts at 1. |

`add` returns two things because the list is immutable: the caller needs the new list to keep, and
the ID to put on the stage's transfers.

Example:
```js
let stages = new StageList();
const added = stages.add("Seeding", seedingSettings);
stages = added.stageList;
added.id;                                   // "1"

stages = stages.rename("1", "Seeding, part 1");
stages = stages.changeSettings("1", { ...seedingSettings, sourceAspirateSpeed: 250 });
stages.get("1").settings.sourceAspirateSpeed;  // 250
stages = stages.remove("1");
stages.has("1");                            // false
```

## 5. Errors
`add`, `rename`, `changeSettings`, `remove` and `get` check their inputs and throw an `Error` whose
message says what is wrong and how to fix it. Values are shown with `describeValue`
(`error-messages` module).

| Problem | Message |
|---|---|
| `id` isn't in the list (any type of value) | `There's no stage "9" in the stage list.` |
| `name` not text, blank, or with whitespace at the start or end | `checkName`'s three messages, naming `stage name`: `The stage name must be text, but got 5.` |
| `settings` isn't an object (including `null` and lists) | `A stage's settings must be an object with sourceTechnique, sourceLiquidType, sourceAspirateSpeed, destinationTechnique, destinationLiquidType, destinationDispenseSpeed, sourceMix and destinationMix, but got null.` |
| A setting is missing | `A stage's settings need sourceTechnique, sourceLiquidType, sourceAspirateSpeed, destinationTechnique, destinationLiquidType, destinationDispenseSpeed, sourceMix and destinationMix, but are missing "destinationLiquidType".` With several, all are listed in that order. |
| Extra settings | `A stage's settings can only have sourceTechnique, sourceLiquidType, sourceAspirateSpeed, destinationTechnique, destinationLiquidType, destinationDispenseSpeed, sourceMix and destinationMix, but also got "probes".` With several, all are listed in the order they appear. |
| A name setting not text, blank, or with whitespace at the start or end | `checkName`'s three messages, naming the setting in words: `source technique`, `source liquid type`, `destination technique`, `destination liquid type`. E.g. `The source technique " Aspirate_Slow" has spaces at the start or end. Remove them.` |
| A speed setting is neither `null` nor a number above 0 (including `NaN`, `Infinity` and text) | `The source aspirate speed must be null (none given) or a number of µL/s above 0, but got 0.` (or `destination dispense speed`) |
| A mix setting is neither `null` nor an object (including lists) | `The source mix must be null (no mixing) or an object with share, times and speed, but got 5.` (or `destination mix`) |
| A mix is missing a property | `The source mix needs share, times and speed, but is missing "speed".` With several, all are listed in that order. |
| A mix has an extra property | `The source mix can only have share, times and speed, but also got "volume".` With several, all are listed in the order they appear. |
| A mix's `share` isn't a number above 0 and at most 100 | `The source mix's share must be a number above 0 and at most 100 (a percentage of the well), but got 0.` |
| A mix's `times` isn't a whole number of at least 1 | `The source mix's times must be a whole number, at least 1, but got 2.5.` |
| A mix's `speed` isn't a number above 0 | `The source mix's speed must be a number of µL/s above 0, but got 0.` |

The checks run in this order: `id` (for `rename`, `changeSettings`, `remove`, `get`), then `name`
(for `add` and `rename`), then `settings`: the object check, missing settings, extra settings, then
each setting in the order of the settings table (section 3): source technique, source liquid type,
source aspirate speed, destination technique, destination liquid type, destination dispense speed,
source mix, destination mix (2026-12-15; until then all four names came before the mixes, which is
still so within each end); within a mix, its form, missing
properties, extra properties, then `share`, `times` and `speed`. The first problem found is
reported.

A failed call changes nothing: the original list is never touched, and a failed `add` doesn't use up
an ID.

## 6. Test cases
Each becomes at least one unit test in `stage-list.test.js`, inside `describe("stage-list", …)`.

**Adding and IDs**
- A new list is empty: `listStages()` returns `[]`.
- `add` returns `{ stageList, id }`; the new list holds the stage with that ID, name and settings;
  the original list is still empty.
- Three adds give IDs `"1"`, `"2"`, `"3"`.
- Two stages may have the same name; they get different IDs.
- After adding stages `"1"` and `"2"` and removing `"2"`, the next add gets `"3"`.
- A failed `add` doesn't use up an ID: after one, the next good add gets the ID it would have got.
- An earlier version keeps its own counter: adding to it again gives the ID it would have given.

**Mixes**
- `sourceMix` and `destinationMix` `null` are accepted; so is `{ share: 90, times: 3, speed: 400 }`,
  and `{ share: 100, times: 1, speed: 0.5 }`.
- A mix's properties may come in any order.

**Existing tests** (2026-12-15): tests that build settings with six properties gain both speeds
(e.g. `null` or a number), and the error messages listing the settings name all eight; what each
test checks doesn't change.

**Speeds** (2026-12-15)
- `sourceAspirateSpeed` and `destinationDispenseSpeed` `null` are accepted; so are `50`, `150.5`
  and `0.1`, and a large number such as `5000` (no upper limit).
- A stage's speeds are stored as given, and come back from `get` and `listStages()`.

**Renaming, changing, removing, looking up**
- `rename` changes only the name; ID and settings are unchanged; the original list is unchanged.
- `changeSettings` replaces all the settings; ID and name are unchanged; the original list is
  unchanged.
- `remove` takes out only that stage; `has` then gives `false` for it and `true` for the others.
- `has` gives `false` for an ID never used, and for values that aren't text, such as `1` and `null`,
  without throwing.
- `get` returns the stage's ID, name and settings.
- `listStages()` gives stages in the order they were added, including after a rename or a change of
  settings.

**Immutability and copies**
- Changing the settings object passed to `add` afterwards, including its mixes, doesn't change the
  list.
- Changing what `listStages()` returns doesn't change the list.
- Changing a stage returned by `get` or `listStages()`, or its settings, or a mix in them, throws,
  and the list is unchanged.
- An earlier list is unchanged after later adds, renames, changes and removals.

**Errors** (each row of section 5 has at least one test, including:)
- `rename`, `changeSettings`, `remove` and `get` with `"9"`, and with `9`, give the not-in-list error.
- Names `5`, `""`, `"   "` and `" Seeding"` give their errors, in `add` and in `rename`.
- Settings `null`, `"x"` and `[]` give the object error; `[]` ends `but got a list.`
- Settings missing `destinationLiquidType` give the missing error; missing `sourceTechnique` and
  `destinationLiquidType` name both, in that order.
- Settings with `technique` and `liquidType` (the earlier form) instead of the four source and
  destination technique and liquid type settings give the missing error, naming those four and
  both mixes.
- Settings without `sourceMix` and `destinationMix` (the form before 2026-10-30) give the missing
  error, naming both.
- Settings with six properties, without `sourceAspirateSpeed` and `destinationDispenseSpeed` (the
  form before 2026-12-15), give the missing error, naming both, in that order.
- `sourceAspirateSpeed` `0`, `-1`, `"150"`, `NaN`, `Infinity`, `[]` and `{}` give the speed error;
  `destinationDispenseSpeed` `0` names `destination dispense speed`.
- Settings with an extra `tiptype` give the extra-setting error, and so do settings with a
  `sourceLabwareType`.
- Settings in the earlier form, with `tipType` and `changeTipsFirst`, give the extra-setting error,
  naming both, in the order they appear.
- Settings in the form before 2026-10-30, with `probes`, give the extra-setting error, naming
  `probes`.
- Each name setting given `5`, `""` and `" Aspirate_Slow"` gives its error, naming the setting in
  words.
- `sourceMix` `5`, `"x"` and `[]` give the mix-form error; `destinationMix` `5` names `destination
  mix`.
- A mix `{ share: 90, times: 3 }` gives the missing error, naming `speed`; `{ share: 90, times: 3,
  speed: 400, volume: 50 }` gives the extra error, naming `volume`.
- `share` `0`, `-5`, `100.5`, `"90"` and `null` give the share error; `100` and `0.1` are accepted.
- `times` `0`, `2.5`, `-1` and `"3"` give the times error.
- `speed` `0`, `-1` and `"400"` give the speed error.
- Checks run in order: `rename("9", "")` reports the missing stage; settings with a bad source technique
  and a bad destination liquid type report the source technique; settings with a bad source aspirate
  speed and a bad destination technique report the speed (the settings table's order).
