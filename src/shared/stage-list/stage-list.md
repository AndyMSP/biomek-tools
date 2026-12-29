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
> **Draft change (2026-12-15, GP_v2 speeds; roadmap item 36; ADR 0026):** replaced by the change
> below before it was released: the eight settings of 2026-12-15 (four Biomek names and two speeds)
> are no longer a stage's settings.
>
> **Draft (2026-12-28, option C, roadmap item 36):** a stage has **five** settings, `sourceMode`,
> `destinationMode`, `mixType`, `sourceMix` and `destinationMix` (section 3): it stores the user's
> **choices**, a pipetting mode's name at each end (or a type of mix, for a mix step), and its mixes,
> never a Biomek technique, liquid type or speed, which are worked out from `config/` when needed
> (`biomek-settings.md`; roadmap item 36, decision 7b, Andy, 2026-12-28). Sections 3 to 6. Settings
> in any earlier form (six or eight properties) are refused as missing the new settings; reading
> older plan files and copies is the transfer designer's `old-settings` module's job
> (`old-settings.md`). Written in the hands-off workflow; still to review: every new message, and
> the order of the combination checks. (Nothing here depends on the T types' aspirate volumes,
> which aren't known yet: roadmap, "Technical debt".)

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
- **Checking settings against the configuration**, such as whether a mode's name is one of the
  pipetting modes in `config/pipetting-modes.js`, a type of mix one of `config/mixing.js`'s, or
  whether a technique suits the tip type. This module checks only that each setting has the right
  form, and that the three names are combined as a transfer stage or a mix step has them
  (section 3). Callers choose names from `config/` and check them (the transfer designer does), and
  techniques aren't checked against tip types (roadmap, "Technical debt").
- **Knowing about transfers.** Removing a stage that still has transfers isn't refused here; the
  transfer designer's logic module removes its transfers with it (section 3).
- **Tips.** Tip changes, and the tip type they load, are the plan's own entries between stages
  (`docs/glossary.md`, "Tip change"), held by the transfer designer, not by stages.
- **Probes.** Since 2026-10-30 each tip change chooses its probes, and every stage using its tips
  uses all of them (ADR 0007, "Tip changes"), so probes are held by the transfer designer with the
  tip changes, not by stages.
- **Replacing only some tips** (an `UnloadProbes` setting, ADR 0007).
- **Checking a mix against the mode or type,** such as a mix at an end whose mode can't mix, or a
  mix in a mix step whose type mixes by itself. The transfer designer checks it (ADR 0007,
  "Mixing"); this module checks each setting's form.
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
    sourceMode: "Slow",
    destinationMode: "Non-Contact",
    mixType: null,
    sourceMix: { share: 90, times: 3, speed: 400 },
    destinationMix: null
  }
}
```
A mix step's settings, for comparison:
```js
{ sourceMode: null, destinationMode: null, mixType: "Standard", sourceMix: null,
  destinationMix: { share: 90, times: 3, speed: 400 } }
```
(The names above are only examples. This module checks a name's form, not whether it's in
`config/`.)

- `id` is made by the list; code never chooses one (below).
- `name` is chosen by the user: text that isn't blank and has no whitespace at the start or end.
  Two stages may have the same name (for example two "Seeding" stages).
- `settings` is an object with exactly five properties. Any missing or extra property is rejected,
  so a typo such as `tiptype` is caught rather than stored. As in the operation list, only properties
  the object holds itself count.

**Settings** (2026-12-28, option C)

| Setting | What it is | Form |
|---|---|---|
| `sourceMode` | the pipetting mode used at the sources, by name (`docs/glossary.md`, "Pipetting mode"), or `null` in a mix step | `null` or a name (below) |
| `destinationMode` | the pipetting mode used at the destinations, by name, or `null` in a mix step | `null` or a name |
| `mixType` | a mix step's type of mix, by name (`docs/glossary.md`, "Type of mix"), or `null` in a transfer stage | `null` or a name |
| `sourceMix` | how the stage mixes its sources before aspirating, or `null` if it doesn't | `null` or a mix (below) |
| `destinationMix` | how the stage mixes its destinations after dispensing, or `null` if it doesn't | `null` or a mix (below) |

- **A stage stores choices, not Biomek values** (Andy, 2026-12-28, roadmap item 36, decision 7b):
  the technique, liquid type and speed each end uses on the Biomek are worked out from the mode's
  or type's name and the mixes, from `config/`, when they're needed (`biomek-settings.md`). So a
  change to a mode in `config/` changes every plan that uses it, as a change to a labware type in
  the deck description already does, and there's no copy of a mode's values in a plan to disagree
  with `config/`. Until 2026-12-28 (unreleased) a stage held a technique, a liquid type and a speed
  at each end.
- A **name** is text that isn't blank and has no whitespace at the start or end (`checkName`,
  `input-checks` module), as before for the Biomek names: a name with stray spaces would never
  match `config/`.
- **The two kinds of stage** (`docs/glossary.md`, "Stage", "Mix step"). The three names are
  combined in one of exactly two ways:
  - a **transfer stage**: `sourceMode` and `destinationMode` are both names, and `mixType` is
    `null`;
  - a **mix step**: `sourceMode` and `destinationMode` are both `null`, and `mixType` is a name.
  Any other combination is refused (section 5), since it would be neither kind: the file writer
  couldn't know what to write. Which kind a stage is can be read from its settings alone
  (`mixType !== null` for a mix step). Whether a mix step's type allows mixes, and which, is the
  caller's rule (the transfer designer's).
- **Sources and destinations each have a mode,** because Transfer From File sets them separately,
  in its source configuration and its destination configuration (B56358AF, 22-13 and 22-14). A
  stage may, for example, aspirate slowly and dispense above the liquid so the tip stays clean.
- **A mix** (`docs/glossary.md`, "Mix") is an object with exactly three properties, as only
  properties the object holds itself count (as for settings):
  - `share`: the share of the well's volume to mix, a percentage: a number above 0 and at most 100;
  - `times`: how many times to mix: a whole number, at least 1 (a technique that mixes refuses 0;
    `biomek.md`);
  - `speed`: how fast, in µL/s: a number above 0.

  The list stores its own copy of a mix, which can't be changed. Whether a stage mixes, and with
  what values, is the caller's choice (ADR 0007, "Mixing"); this module only checks the form. Both
  kinds of stage hold both mixes (each `null` or a mix), so the shape is the same for every stage.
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
stages = stages.changeSettings("1", { ...seedingSettings, sourceMode: "Fast" });
stages.get("1").settings.sourceMode;        // "Fast"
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
| `settings` isn't an object (including `null` and lists) | `A stage's settings must be an object with sourceMode, destinationMode, mixType, sourceMix and destinationMix, but got null.` |
| A setting is missing | `A stage's settings need sourceMode, destinationMode, mixType, sourceMix and destinationMix, but are missing "mixType".` With several, all are listed in that order. |
| Extra settings | `A stage's settings can only have sourceMode, destinationMode, mixType, sourceMix and destinationMix, but also got "probes".` With several, all are listed in the order they appear. |
| A mode or type setting is neither `null` nor a name (text not blank, without whitespace at the start or end) | `null` is accepted; anything else gets `checkName`'s three messages, naming the setting in words: `source mode`, `destination mode`, `type of mix`. E.g. `The source mode " Slow" has spaces at the start or end. Remove them.` |
| A mode at one end only | `A stage has a mode at both ends (a transfer stage) or at neither (a mix step), but this one has a source mode and no destination mode.` (or `a destination mode and no source mode`) |
| Both modes and a type of mix | `A transfer stage has no type of mix, but mixType is "T3". Set mixType to null, or set both modes to null for a mix step.` |
| No modes and no type of mix | `A stage without modes is a mix step, so it needs a type of mix, but mixType is null.` |
| A mix setting is neither `null` nor an object (including lists) | `The source mix must be null (no mixing) or an object with share, times and speed, but got 5.` (or `destination mix`) |
| A mix is missing a property | `The source mix needs share, times and speed, but is missing "speed".` With several, all are listed in that order. |
| A mix has an extra property | `The source mix can only have share, times and speed, but also got "volume".` With several, all are listed in the order they appear. |
| A mix's `share` isn't a number above 0 and at most 100 | `The source mix's share must be a number above 0 and at most 100 (a percentage of the well), but got 0.` |
| A mix's `times` isn't a whole number of at least 1 | `The source mix's times must be a whole number, at least 1, but got 2.5.` |
| A mix's `speed` isn't a number above 0 | `The source mix's speed must be a number of µL/s above 0, but got 0.` |

The checks run in this order: `id` (for `rename`, `changeSettings`, `remove`, `get`), then `name`
(for `add` and `rename`), then `settings`: the object check, missing settings, extra settings, then
each name setting's form in the order of the settings table (section 3): source mode, destination
mode, type of mix; then **the combination** (2026-12-28): a mode at one end only, then both modes
with a type of mix, then neither mode nor a type of mix; then source mix, destination mix (within a
mix, its form, missing properties, extra properties, then `share`, `times` and `speed`). The first
problem found is reported. (The combination comes after the names' forms, so a mode written `5` is
reported as not text, not as a missing mode.)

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
  and `{ share: 100, times: 1, speed: 0.5 }`; in a transfer stage and in a mix step alike.
- A mix's properties may come in any order.

**The two kinds** (2026-12-28, option C)
- A transfer stage's settings (`sourceMode` `"Slow"`, `destinationMode` `"Non-Contact"`, `mixType`
  `null`) are accepted and stored as given; so are a mix step's (`sourceMode` and
  `destinationMode` `null`, `mixType` `"T3"`), with both mixes `null` and with a `destinationMix`.
  (The names are examples only: this module doesn't read `config/`.)
- Names this module has never heard of, such as `"Aspirate_Slow"` as a mode and `"Whirl"` as a type,
  are accepted (callers check names).
- A stage's settings come back from `get` and `listStages()` with exactly the five properties.

**Existing tests** (2026-12-28): every test that builds settings (with eight properties since
2026-12-15) builds the five instead, a transfer stage's unless the test is about mix steps; the
error messages listing the settings name the five; the tests of the name settings' form check the
three new names (`source mode`, `destination mode`, `type of mix`) instead of the four Biomek names;
the **Speeds** tests of 2026-12-15 are removed, since a stage holds no speeds. What each remaining
test checks doesn't change.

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
- Settings missing `mixType` give the missing error; missing `sourceMode` and `mixType` name both,
  in that order.
- Settings in every earlier form give the missing error, naming `sourceMode`, `destinationMode` and
  `mixType` (the missing check runs before the extra one): with `technique` and `liquidType` (the
  first form), with the six GP_v1-era settings (before 2026-12-15), and with the eight settings of
  2026-12-15 (four Biomek names and two speeds).
- Settings with the five and an extra `sourceTechnique` give the extra-setting error naming
  `sourceTechnique`; with an extra `sourceAspirateSpeed`, naming it.
- Settings with an extra `tiptype` give the extra-setting error, and so do settings with a
  `sourceLabwareType`.
- The five settings plus `tipType` and `changeTipsFirst` (the earlier form's) give the extra-setting error,
  naming both, in the order they appear.
- The five settings plus `probes` (the form before 2026-10-30) give the extra-setting error, naming
  `probes`.
- Each of `sourceMode`, `destinationMode` and `mixType` given `5`, `""` and `" Slow"` gives its
  error, naming the setting in words (`source mode`, `destination mode`, `type of mix`); `null` is
  accepted for each where the combination allows it.
- **The combination:** `sourceMode` a name with `destinationMode` `null` and `mixType` `null` gives
  the one-end message (`a source mode and no destination mode`); the reverse names `a destination
  mode and no source mode`; a mode at one end only with a `mixType` gives the one-end message too
  (it's checked first); both modes with `mixType` `"T3"` give the both message, quoting `"T3"`; all
  three `null` give the no-type message.
- `sourceMix` `5`, `"x"` and `[]` give the mix-form error; `destinationMix` `5` names `destination
  mix`.
- A mix `{ share: 90, times: 3 }` gives the missing error, naming `speed`; `{ share: 90, times: 3,
  speed: 400, volume: 50 }` gives the extra error, naming `volume`.
- `share` `0`, `-5`, `100.5`, `"90"` and `null` give the share error; `100` and `0.1` are accepted.
- `times` `0`, `2.5`, `-1` and `"3"` give the times error.
- `speed` `0`, `-1` and `"400"` give the speed error.
- Checks run in order: `rename("9", "")` reports the missing stage; settings with a bad source mode
  (`5`) and a bad destination mode (`""`) report the source mode; settings with a bad `mixType` (`5`)
  and both modes `null` report the type's form, not the combination; settings with a combination
  problem and a bad `sourceMix` (`5`) report the combination.
