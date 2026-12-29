# old-settings — specification

> **Draft (2026-12-28, option C, roadmap item 36).** New module, from Andy's decisions 6, 7b and 7c
> of 2026-12-28: old plans are translated once, on the way in, by one function in its own module,
> before any checks and only in memory, and an end matching nothing is refused, naming the stage.
> Written in the hands-off workflow (CLAUDE.md, "Workflows"), so the choices made for Andy are listed
> in the pull request (#160). Still to review: every message; whether a version 15 stage whose
> mixing disagrees with its technique should be refused (as here) or translated by its mixes alone;
> **T types' aspirate volumes not yet known** (roadmap, "Technical debt": nothing here depends on
> them, but a translated T step is checked like any other).

## 1. Purpose
`old-settings.js` turns a stage's settings **as an older build of the transfer designer saved
them** into the settings stages have now (`stage-list.md`, five settings: each end's pipetting mode
by name, or a mix step's type of mix, and the mixes). Before 2026-12-28 a stage stored Biomek
values (a technique and a liquid type at each end, and from 2026-12-15 a speed); now it stores the
user's choices, and the Biomek values are worked out from `config/` (`biomek-settings.md`; roadmap
item 36, decision 7b).

It's its own module because one translation serves every way a plan comes in (decision 7c):
`plan-file` uses it when a plan file is opened (Open, the browser copy, a Records `plan.json`;
`plan-file.md`), and the transfer designer's `pasteItems` when copied items are pasted
(`transfer-designer.md`, "Copied items version 8"). Each calls it **before any checks**, and only
in memory: saving always writes the current form. So the checks that follow see only the current
form, and report a damaged file with their usual messages.

It holds **no names of its own**: GP_v1's names, former technique names and former mode and type
names come from `config/former-names.js`, and the modes and types from `config/pipetting-modes.js`
and `config/mixing.js` (all described in `transfer-designer.md`, "Configuration"). So a rename is a
change to `config/` only (decision 6).

## 2. Scope
Version 1 translates the three forms settings have been saved in (section 3).

Not in version 1:
- **Guessing.** An end whose old values match no current mode exactly is refused, never matched to
  the nearest (Andy, 2026-12-28, decision 7b: "an end matching nothing is refused, naming the
  stage"). The stand-in names some plans held before 2026-10-28 are refused this way.
- **Knowing file versions.** The callers know which form each of their versions wrote and say so
  (section 4); this module knows only the forms.
- **Checking.** Apart from refusing what can't be translated, it checks nothing: the stage list and
  the transfer designer check what it returns.

## 3. The forms and how each is translated
**The three forms** (callers name them, section 4):

| Form | Written by | Plan files | Copied items |
|---|---|---|---|
| `"gpV1"` | builds before 2026-12-15 | versions 1 to 14 | versions 1 to 6 |
| `"gpV2"` | builds of 2026-12-15 to 2026-12-28 (#160's and #161's) | version 15 | version 7 |
| `"current"` | builds since 2026-12-28 | version 16 | version 8 |

The **old properties** of a form are what it held instead of the three names: for `"gpV1"`,
`sourceTechnique`, `sourceLiquidType`, `destinationTechnique` and `destinationLiquidType`; for
`"gpV2"`, those four and `sourceAspirateSpeed` and `destinationDispenseSpeed`.

**Always, first:** settings that aren't an object (`null`, a list, text, a number) are **returned
unchanged** (the same value), so the stage list reports them with its usual message.

**`"current"`**: only former names are replaced: an own `sourceMode` or `destinationMode` that is a
key of `FORMER_MODE_NAMES` becomes its value, and an own `mixType` that is a key of
`FORMER_MIX_TYPE_NAMES` becomes its value (decision 6: every plan, of any version, opens with former
names replaced). Everything else is kept as it is. Nothing is ever refused. Whenever it builds a new
object (a name was replaced), it follows step 6 below: no property name is special, a `__proto__`
property is kept as an own property, and the order is kept.

**Every lookup in a former-names table is by own key only** (`Object.hasOwn`), in every form
(`FORMER_MODE_NAMES`, `FORMER_MIX_TYPE_NAMES`, `FORMER_TECHNIQUES`, and finding a pair in
`GP_V1_NAMES`), so a name such as `"toString"` or `"__proto__"` is never found through an object's
prototype: it's simply not a former name.

**`"gpV1"` and `"gpV2"`**, in this order:
1. **Reading an end.** An end's **old values** are its own technique and liquid type (and, for
   `"gpV2"`, its speed: `sourceAspirateSpeed` at the source, `destinationDispenseSpeed` at the
   destination). For `"gpV2"`, a technique that is a key of `FORMER_TECHNIQUES` is first replaced by
   its value (`Transfer_Above_v1` → `Transfer_Above_v2`; Andy, decision 5). An end whose
   technique or liquid type isn't text, or whose `"gpV2"` speed is neither `null` nor a number, or
   any of which is absent, **matches nothing** (step 5). An end's **mixing** is read from its mix:
   `true` when the settings' own `sourceMix` (or `destinationMix`) is present and not `null`,
   `false` when it's `null`, and **unknown** when it's absent (a damaged file: the stage list will
   name it as missing).
2. **Which kind.** The settings are a **mix step's** when either end's technique is a mix step's:
   for `"gpV1"`, the end's technique and liquid type are a `GP_V1_NAMES` pair standing for a
   `mixType`; for `"gpV2"`, the end's technique is the `technique` of one of `MIX_STEP_TYPES`.
   Otherwise they're a transfer stage's.
3. **A mix step's**: both ends must name **the same type** (both the same `GP_V1_NAMES` pair, or
   the same type's technique), the type then being that pair's `mixType` or the type whose
   technique it is; liquid types and speeds aren't compared (a mix step's liquid type never
   mattered, and its speeds were `null`). One end only, or two different types, matches nothing
   (step 5). The result has `sourceMode` `null`, `destinationMode` `null` and `mixType` that type.
   **Its mixes:** for a type whose `usesMix` is `true` (Standard), the mixes are kept as they are
   (present or absent), so the transfer designer's mix step checks report one that was wrong; for
   a type whose `usesMix` is `false` (T1 to T5), **both mixes become `null`**: a T type reads no
   mix from the worklist, so whatever mix the 2026-12-15 build stored for it never ran, and keeping
   it would only make a valid old plan fail to open (decision 7d: a T type stores no mix).
4. **A transfer stage's**, the destination first (the source's technique depends on the
   destination's mode, through its pair):
   - **The destination** matches a mode `D` usable at the destination when: for `"gpV1"`, its
     technique and liquid type are a `GP_V1_NAMES` pair standing for mode `D` (by name), and the
     pair's `mixes` equals the end's mixing (or the mixing is unknown); for `"gpV2"`, its technique
     is `D.technique` with mixing `false` (or unknown), or `D.mixingTechnique` (not `null`) with
     mixing `true` (or unknown), and its liquid type is `D.liquidType` and its speed `D.speed`.
   - **The source** matches a mode `S` usable at the source when: for `"gpV1"`, as the destination
     (GP_v1 had no pairs); for `"gpV2"`, its liquid type is `S.liquidType`, its speed `S.speed`, and
     its technique is **either** `S`'s own (`S.technique` with mixing `false` or unknown,
     `S.mixingTechnique` with mixing `true` or unknown), as #160's build wrote it, **or**, when the
     destination matched a mode `D` with a `pairedSource`, the pair (`D.pairedSource` with mixing
     `false` or unknown, `D.pairedMixingSource`, not `null`, with mixing `true` or unknown), as
     #161's build wrote it.
   - Each end must match **exactly one** mode; none, or more than one, matches nothing (step 5).
     (With today's `config/` no end matches two: `config/`'s tests keep each end's techniques,
     liquid types and speeds apart, `transfer-designer.md`, "Configuration".)
   - A `GP_V1_NAMES` mode that is a key of `FORMER_MODE_NAMES` is looked up by its current name.
   - The result has `sourceMode` `S.name`, `destinationMode` `D.name` and `mixType` `null`; the
     mixes are kept as they are.
   - **Why the mixing is part of the match:** an old stage whose technique disagreed with its mix
     (a mix with `Operation`, or no mix with `OperationMix`) was refused before 2026-12-28 by the
     mixing rule. Matching it by its mix alone would quietly open it as a different stage than it
     was saved as (it would now mix, or not, with another technique); matching nothing refuses it
     as before, naming the stage.
5. **Matching nothing** throws an `Error` (section 5) saying which end, what its old values were and
   what to do. The caller adds which stage it is (section 4), so the user is told the stage (Andy,
   decision 7b).
6. **What else is kept** (a lesson from #160's review, 2026-12-15): the result is a **new object**
   holding the new settings (`sourceMode`, `destinationMode`, `mixType`) and **every own property of
   the given settings except the form's old properties**, with its value as given (the mixes and
   any extra property, such as `probes` in a version 3 to 6 file, `tiptype`, `sourceLabwareType`,
   or speeds in a `"gpV1"` file). So:
   - a property that was missing stays missing (`sourceMix` in a version 5 file): **nothing is ever
     added as `undefined`**, and the stage list names it as missing;
   - an extra property stays, and the stage list refuses it as an extra setting, naming it;
   - **a property named `__proto__`** (which a plan file's JSON can hold as an ordinary property) is
     kept as an own property, never treated specially: the result is built so no name is special
     (e.g. by defining each property), its prototype is `Object.prototype`, and the stage list
     refuses it as an extra setting.
   - **Property order:** the stage list's five settings first, in its order, each only if present
     (the three names always are; the mixes if given), then every other kept property in the order
     it had, so the stage list's extra-setting message lists extras in their original order.
7. It **changes nothing it's given** (the settings and their mixes are as they were; a mix in the
   result may be the same object as the given one, since nothing changes it before the stage list
   copies it).

**Former names after translating:** the mode and type names a translation gives are current names
(found in `config/`, or looked up through `FORMER_MODE_NAMES` and `FORMER_MIX_TYPE_NAMES` for
`GP_V1_NAMES`), so nothing further is replaced.

Example, with today's `config/`:
```js
toCurrentSettings({ sourceTechnique: "OperationMix", sourceLiquidType: "Slow",
                    destinationTechnique: "NonContact", destinationLiquidType: "Medium",
                    sourceMix: { share: 90, times: 3, speed: 400 }, destinationMix: null }, "gpV1");
// { sourceMode: "Slow", destinationMode: "Non-Contact", mixType: null,
//   sourceMix: { share: 90, times: 3, speed: 400 }, destinationMix: null }
toCurrentSettings({ sourceTechnique: "Transfer_Submerged_v1", sourceLiquidType: "Fluids",
                    sourceAspirateSpeed: 150, destinationTechnique: "Transfer_Above_v1",
                    destinationLiquidType: "Fluids", destinationDispenseSpeed: 150,
                    sourceMix: null, destinationMix: null }, "gpV2");
// { sourceMode: "Medium", destinationMode: "Non-Contact", mixType: null, sourceMix: null, destinationMix: null }
```

## 4. Interface
The module exports one function for its callers, one for tests, and one constant. None changes what
it's given.

| Export | Returns |
|---|---|
| `toCurrentSettings(settings, form)` | the settings in the current form (section 3), or `settings` itself when it isn't an object. Throws an `Error` (section 5) when an end, or a mix step, matches nothing, and for a `form` that isn't one of `SETTINGS_FORMS`. |
| `toCurrentSettingsWith(settings, form, names)` | the same, with the former names given as `names` (`{ GP_V1_NAMES, FORMER_TECHNIQUES, FORMER_MODE_NAMES, FORMER_MIX_TYPE_NAMES }`) instead of read from `config/former-names.js`; `toCurrentSettings` calls it with `config/`'s. For tests and the REPL only (section 6), so replacing a former name can be tested while `config/`'s maps are empty. |
| `SETTINGS_FORMS` | (a constant, frozen) `["gpV1", "gpV2", "current"]`. |

**How callers name the stage.** The thrown message doesn't name a stage (this module doesn't know
it). Each caller prefixes it as it prefixes the stage list's messages: `plan-file` with `stage 2: `
(its place in the file's `stages`, from 1; `plan-file.md`), or `randomization 1's settings: `;
`pasteItems` with `Can't paste: item 2: stage 1: ` (`transfer-designer.md`, "Copied items version
8"). So the user always learns which stage it is.

## 5. Errors
Values are shown with `describeValue` (`error-messages` module).

| Problem | Message |
|---|---|
| A transfer stage's end matches no mode (none, or more than one) | `The source's settings from an older version (technique "Transfer_Submerged_v1", liquid type "Fluids", aspirate speed 75 µL/s, mixing) match no pipetting mode for the source, so the plan can't be opened as it is. The modes for the source are "Fast", "Medium", "Slow"; a stage needing another would need it added to config/pipetting-modes.js.` (or `The destination's …`, `dispense speed`; the speed only for `"gpV2"`; `mixing` or `not mixing`, left out when unknown; a value that isn't text shown with `describeValue`, `missing` when absent, e.g. `liquid type missing`; the modes for that end, `listNames`) |
| A mix step's ends match no type of mix | `The settings from an older version use "T3" at the source and "Mix_Only_v1" at the destination, which match no type of mix: a mix step uses one type at both ends.` (the two techniques, or `GP_V1_NAMES` pairs written `"MixOnly2" with "Medium"`) |
| `form` isn't one of `SETTINGS_FORMS` (a caller's mistake) | `The form of the settings must be one of "gpV1", "gpV2", "current", but got "v15".` |

The ends are checked destination first, then source, for a transfer stage (section 3, step 4); the
first problem found is reported. A technique replaced by `FORMER_TECHNIQUES` is shown with its
current name, after "(was "Transfer_Above_v1")", so the user can tell what the file held.

## 6. Test cases
Each becomes at least one unit test in `old-settings.test.js`, inside `describe("old-settings", …)`.
Following CLAUDE.md, "Tests follow `config/`": every expected mode or type name is read from
`config/` (`GP_V1_NAMES` for `"gpV1"`; for `"gpV2"`, the old values are built from each mode's own
`technique`, `mixingTechnique`, `pairedSource`, `pairedMixingSource`, `liquidType` and `speed`), and
modes needed for a case are found by property (a mode with a `pairedSource`; a destination-only
mode), never typed out, except the fixed GP_v1 names, which are history.

**`"gpV1"`**
- Each `GP_V1_NAMES` pair at the end(s) where its mode is usable, with mixes that match its `mixes`
  (a mix for `true`, `null` for `false`), gives that mode's name; both ends translated
  independently (a source pair and a different destination pair in one call); the `MixOnly2` pair at
  both ends gives a mix step of its `mixType`, mixes kept.
- An `OperationMix` pair with no mix, and an `Operation` pair with a mix, match nothing (the
  message names the end and says `not mixing` / `mixing`).
- A pair not in the table (`Aspirate_Slow` with `Cells`), `NonContact` with `Medium` at the source,
  `Operation` with `Fluids`, a technique that isn't text, and a missing liquid type each match
  nothing, with the message showing what was found (`liquid type missing`).
- `MixOnly2` with `Medium` at the source only matches no type (the mix step message).
- Given exactly GP_v1's six settings, the result has exactly the five, in the stage list's order.

**`"gpV2"`** (as #160's and #161's builds wrote it)
- For every source mode `S` and destination mode `D`, without mixes and, where each can mix, with
  them: settings built with each end's own technique (or mixing technique), liquid type and speed
  give `S.name` and `D.name` (#160's form).
- For every `D` with a `pairedSource` and every `S`: the source with `D.pairedSource` (no source
  mix) or `D.pairedMixingSource` (a source mix) and `S`'s liquid type and speed gives `S.name` (#161's
  form).
- A destination technique that is a key of `FORMER_TECHNIQUES` (`Transfer_Above_v1`, built from the
  map, not typed) with the liquid type and speed of the mode whose technique is its value gives that
  mode; the same at the source when it's a former name of a pair.
- A speed no mode at that end has (the largest plus 1), `null` at a transfer stage's end, a liquid
  type no mode has, and a mode's mixing technique with no mix, each match nothing.
- **Mix steps:** each type's technique at both ends gives that type; for a type with `usesMix`
  `false`, given a destination mix (as #161's build stored), both mixes are `null` in the result; for
  Standard, the destination mix is kept; two different types' techniques, and a type's technique at
  one end with a mode's at the other, match no type.
- Given exactly the eight settings of 2026-12-15, the result has exactly the five, in order.

**`"current"`**
- Settings already current come back equal (a new object or the same: either is allowed) with no
  property changed; with `FORMER_MODE_NAMES` and `FORMER_MIX_TYPE_NAMES` empty, nothing changes.
- **Own keys only:** `sourceMode` `"toString"` (and `destinationMode` `"__proto__"`, `mixType`
  `"constructor"`) in the current form comes back unchanged, with the real `config/` maps and with a
  test map; in `"gpV2"`, a technique `"toString"` isn't taken for a former technique (it matches
  nothing, with its message).
- **`__proto__` in the current form** (plan-file's version 16 path): current settings with an own
  `__proto__` property (made with `JSON.parse`), with a former mode name replaced through a test
  map, come back with `__proto__` as an own property, after the five, the prototype
  `Object.prototype`; the same with nothing replaced.
- Former names are replaced: tested by giving the function's lookup a small map in the test
  (`toCurrentSettingsWith`, section 4, with `FORMER_MODE_NAMES` `{ Old_mode: <a current mode's
  name> }` and `FORMER_MIX_TYPE_NAMES` `{ Old_type: <a current type's name> }`), so the replacement
  is known to work before a rename needs it; and a `"gpV1"` translation whose `GP_V1_NAMES` mode
  has been renamed (a test table naming `Old_mode`, with `Old_mode` in `FORMER_MODE_NAMES`) gives the
  current name.
  (Chosen over adding an example rename to `config/`: a former name with no real rename behind it
  would be speculative, CLAUDE.md, "YAGNI".)

**Everything else is kept** (#160's review)
- Settings that are `null`, `5`, `"x"` and a list come back as the same value, in every form.
- `"gpV1"` settings with an extra `probes` come back translated with `probes` kept, after the five;
  settings without `sourceMix` come back without it (not `undefined`), for a pair whose mixing
  needn't be known; an own `__proto__` property (made with `JSON.parse`) comes back as an own
  property, after the five, with the result's prototype `Object.prototype`.
- `"gpV1"` settings holding `sourceAspirateSpeed` keep it, as an extra.
- The given settings and their mixes are unchanged after every call (deep-equal to a copy made
  before).

**Errors**
- Each row of section 5, including the destination reported when both ends match nothing, and a
  former technique shown with `(was "Transfer_Above_v1")`.
- `form` `"v15"`, `undefined` and `5` throw the form message.

## 7. REPL
`scripts/repl.js` gets an `old-settings` topic (CLAUDE.md, "Keep the REPL complete") showing section
3's two examples, a T3 mix step saved by #161's build, and one end that matches nothing (its
message).
