# possible-contamination — specification

> **Draft (2026-11-08).** Written for v0.2.0 (item 27), from a preview Andy shaped on 2026-11-08
> (roadmap, item 27; ADR 0021). Written in the hands-off workflow (CLAUDE.md, "Workflows"), so
> the choices made for Andy are listed in its pull request (#146). Still to review: the whole
> specification, by Andy's test of the build.
>
> **Draft change (2026-12-15, GP_v2 speeds, roadmap item 36):** a pipetting mode also has a speed
> (`transfer-designer.md`, "Pipetting modes"). **Matching here ignores the speed** (section 3): how
> fast a tip dispenses doesn't change whether it touches the liquid, so a Non-Contact dispense
> counts as not touching at any speed. The rule is otherwise unchanged; one test changes
> ("Matching needs both technique and liquid type"), and one is added (section 6). Written in the hands-off workflow.
>
> **Draft (2026-12-28, option C, roadmap item 36):** a stage now stores each end's pipetting mode
> **by name** (`stage-list.md`), so whether a destination touches the liquid is read from its mode,
> not matched from a technique and liquid type: **`destinationTouchesLiquid`** (`biomek-settings.md`)
> says so, from the mode's `touchesLiquid` and the destination's mix (section 3). The rule is
> otherwise unchanged. The 2026-12-15 tests about matching (technique and liquid type, the speed)
> are replaced (section 6). Written in the hands-off workflow; still to review with Andy's test of
> the build.

## 1. Purpose
`possible-contamination.js` works out a plan's **possible traces** (`docs/glossary.md`, "Possible
trace") at a point in the run: for each well, the components a tip could have carried into it
although the plan doesn't put them there.

It follows **tips, not liquid**, so it's a module of its own, beside `contents-tracking`, which
follows the liquid and which it uses for what each well holds. The rules are ADR 0021's: a tip
carries whatever it touches to every well it enters afterwards, until the next tip change, in
either direction (a used tip can contaminate the source it draws from), and the module assumes the
worst wherever the order isn't known.

It's shared, as `tip-groups` is, because it reads a plan as the transfer designer holds it and
isn't about any one page; the transfer designer is its first user.

## 2. Scope
Version 1 works out each well's possible traces at the end of any stage, or at the start.

Not in version 1:
- **Which wells could have reached a well.** Tried in the preview as outlines on the deck and
  dropped (Andy, 2026-11-08): it can't tell a harmless contact from one that matters.
- **How a trace came** (its route: which stage brought it, where the tip picked it up). Tried in the
  preview and dropped for now (Andy, 2026-11-08): too much text in a big experiment.
- **Components that never count**, such as water. Every component counts for now (Andy,
  2026-11-08).
- **How much** of a trace could have arrived. A possible trace is a yes or no; nothing here is
  measured.
- **A point part-way through a stage.** Within a stage the Biomek chooses the order and which probe
  does which transfer (B56358AF, 22-25), so only a stage's end is a point.
- **Checking the plan.** The plan is made only through the transfer designer's checks, so it isn't
  checked again here (as in `tip-groups`).

## 3. The rules
The module goes through the stages that have transfers, in run order (`operationList`'s
`groupByStage()`), up to the point asked for. It keeps, for each well, the components that could
have reached it so far (**what has reached it**), and, for the tips of the current tip group, the
components they could be carrying (**what the tips carry**). Both start empty.

For each stage:
1. **New tips.** If the stage's tip group (`tipGroups`, `tip-groups.md`) differs from the previous
   stage-with-transfers' tip group, or it's the first, the tips carry nothing.
2. **The stage's wells.** Every source and destination of the stage's transfers is **touched**.
   Which of them **pass traces on** to the tips:
   - every source (a tip draws from inside its liquid);
   - every destination, unless the stage's dispense doesn't touch the liquid
     (`destinationTouchesLiquid(settings)` is `false`, `biomek-settings.md`; 2026-12-28): a transfer
     stage whose destination mode (`destinationMode`, by name) has `touchesLiquid` `false`
     (section 7) and which doesn't mix at the destination (`destinationMix` `null`). The speed plays
     no part (2026-12-15: a dispense touches the liquid or not whatever its speed), nor does the
     source's mode. `biomek-settings` is a shared module, so this module can use it (it couldn't use
     the transfer designer's `modeOf`: a shared module doesn't import a tool's code). Everything
     else counts as touching, so the module errs towards showing a trace: a destination that mixes
     (mixing touches the liquid; a mode that doesn't touch can't mix anyway, section 7), and a mix
     step's wells, of any type of mix (they're sources too, since a mix step's transfers go from a
     well into itself). (Until 2026-12-28 the module matched the destination's technique and liquid
     type against `PIPETTING_MODES` itself, and an end matching no mode counted as touching; every
     end is a mode now, `transfer-designer.md`, "Pipetting modes".)
3. **What a well passes on:** every component it holds at the stage's start or at its end
   (`contents-tracking`'s snapshots at those two points), plus what has reached it by the stage's
   start. Both ends count because the order within the stage isn't known. A well that holds
   nothing and has nothing reaching it passes nothing on.
4. **The tips** then carry what they carried, plus what every well passing traces on passes on.
5. **Every touched well**, whether or not it passes traces on (a non-contact destination still
   receives what comes out of the tip with the liquid), has everything the tips now carry added to
   what has reached it.

**A well's possible traces** at the point are what has reached it, less the components it holds
there (`contents-tracking`'s snapshot at the point), in the plan's component order.

What follows from the rules (each is a test, section 6):
- Within one stage, any well can reach any other, in either direction.
- Across stages of one tip group, earlier stages reach later ones, never the reverse.
- A contaminated well passes its traces on to whatever touches it later, in any tip group: new tips
  don't help when a source already carries a trace.
- A component reaches a well only if some well held it, or carried it, when a tip touched that
  well: a reservoir that gets yeast after the last tip touched it passes no yeast on.

## 4. Interface
The module exports one function. It changes nothing.

| Export | Takes | Returns |
|---|---|---|
| `possibleTraces(plan, operationCount)` | a plan, and how many operations have run: 0 (the start) or the number done at the end of a stage with transfers. **Required:** unlike `replay`'s, leaving it out (or `undefined`, or `null`) is an error, not "every operation". | a `PossibleTraces` (below) for that point |

`plan` is read for `components` (their order), `startingContents`, `operationList`, `stageList`
(each stage's `settings`, through `destinationTouchesLiquid`), `stageOrder` and `tipChanges` (through
`tipGroups`). The page gets `operationCount` the way it gets the deck's (`transfer-designer-page.md`,
section 11), so it's always a stage's end or 0.

**`PossibleTraces`** has one method:

| Method | Returns |
|---|---|
| `tracesOf(labware, well)` | the well's possible traces, component names in the plan's component order, e.g. `["Yeast"]`; `[]` for a well with none, including one no transfer touched. A new list each time. |

Example:

```js
const traces = possibleTraces(plan, 6);   // after the stage ending with operation 6
traces.tracesOf("Deep1", "A3");             // ["Yeast"]
traces.tracesOf("Deep1", "A1");             // []
```

Speed: in the preview, a plan of 1,000 transfers in 50 stages took about 70 ms in Node, replaying
the contents once per stage end. That's fast enough for the page to work it out when a contents card
first needs it (`transfer-designer-page.md`, section 6), so the module needn't do better in version
1.

## 5. Errors
`possibleTraces` checks `operationCount`; `tracesOf` checks its arguments, as `contents-tracking`'s
methods do. Messages:

| When | Message |
|---|---|
| `operationCount` isn't a whole number, including left out, `undefined` or `null` | `The operation count must be a whole number, like 3, but got undefined.` (as `replay`'s wording, `contents-tracking.md`, section 5, but checked here first, since `replay` reads `undefined` as every operation) |
| `operationCount` is out of range | as `replay`'s, e.g. `The operation count must be from 0 to 12, the number of operations in the list, but got 13.` |
| `operationCount` falls part-way through a stage | `Possible traces are worked out only at the start or at a stage's end, since the order within a stage isn't known, but 5 operations is part-way through stage 2, “Yeast”. Use 4 or 6.` The stage is named by its place in the stage order (from 1) and its name, as the transfer designer's messages name stages in the middle of a sentence (lowercase `stage`, unlike `stageNamed`'s `Stage` at the start of one); the module builds the text from the plan itself (a shared module doesn't import a tool's). The two counts are those at the stage's start and end. |
| `labware` or `well` isn't text, blank, or has spaces at its ends | as `contents-tracking`'s methods that take a labware and a well (`contents-tracking.md`, section 5), naming `tracesOf`, e.g. `The labware given to tracesOf is blank. Give it at least one character that isn't a space.` |

## 6. Test cases
Each becomes at least one unit test in `possible-contamination.test.js`, inside
`describe("possible-contamination", …)`. The tests build plans with the transfer designer's own
functions (`emptyPlan`, `addComponent`, `addToWells`, `addTransfer`, `addStage`,
`addStageWithNewTips`, `addTipChange`, `renameStage`, `changeStageSettings`, `modeSettings`
(with two arguments since 2026-12-28), `setMixStepType`,
`addMixStep`, `mixWells`, `removeStage`), so they're plans the designer could make. Following CLAUDE.md, "Tests
follow `config/`": pipetting modes are found from `PIPETTING_MODES` by `touchesLiquid` and `ends`,
not by name, and labware are found in `DECK` (`config/deck.js`) by their well grid and capacity, as
`mix-volumes.test.js` finds them by grid: below, "Res1" stands for a 12-well reservoir and "Deep1"
for a 96-well plate with the largest capacity.

The example plan (used by several tests): components in the order Water, Yeast, Hy-Soy, NaOH. Res1 1
holds Water, 2 Yeast, 3 Hy-Soy, 4 NaOH. Stage 1,
"Water": Water to Deep1 A1 to A4. New tips; stage 2, "Yeast": Yeast to A2 and A4. Same tips; stage
3, "Hy-Soy": Hy-Soy to A3 only (so no well stage 3 touches holds Yeast, and any Yeast A3 gets came
on stage 2's tips). New tips; stage 4, "NaOH", destinations with a mode that doesn't
touch the liquid: NaOH to A1 to A4. New tips; stage 5, "More Hy-Soy": Hy-Soy (Res1 3) to A5.

- At 0 (the start), every well's traces are `[]`.
- **Earlier stages of a tip group reach later ones:** after stage 3, A3 has `["Yeast"]`; after
  stage 2, it has `[]`.
- **Not the reverse:** after stage 3, A2 has no Hy-Soy (stage 3's wells don't reach stage 2's).
- **New tips start clean:** after stage 4, A1 has `[]` (stage 4's tips are new, and its
  destinations don't pass anything on).
- **A non-contact destination still receives:** in a plan like the example's but with stage 4 on
  the same tips as stage 3, A1 has `Yeast` and `Hy-Soy` after stage 4.
- **A non-contact destination doesn't pass on:** one stage, on new tips, takes Water from one
  source into two destinations, one starting with Yeast and the other with Hy-Soy. With a
  non-touching mode at the destinations, the Hy-Soy well has no Yeast, the Yeast well no Hy-Soy, and
  the source neither. With a touching mode, each destination has the other's component, and the
  source has both.
- **A contaminated source carries it on, even with new tips:** after stage 5, A5 has `Water` and
  `Yeast` (Res1 3 received them from stage 3's used tips), in the plan's component order.
- **Within a stage, both directions:** two sources and two contact destinations in one stage, each
  source with a different component; each destination has the other source's component, and each
  source has the other's.
- **What a well held at the time:** a reservoir that gets yeast (by a transfer, on new tips) only
  after the last stage whose tips touched it passes no yeast to the wells those tips reached.
- **Held components aren't traces:** after stage 3, A4 holds Water and Yeast, and its traces are
  `[]`; A2 likewise.
- **Within a stage, a destination already holding something passes it on:** in a plan like the
  example's but with stage 3 also dispensing Hy-Soy into A4 (which holds Yeast) and stage 3 on new
  tips, A3 still has `["Yeast"]` after stage 3, carried from A4 within the stage; with stage 3's
  destinations in the non-touching mode, it has `[]`.
- **Reading the mode by name** (2026-12-28, replacing the three tests of 2026-12-15 and before about
  matching a technique and liquid type, "A technique and liquid type that aren't any mode's", "Matching
  needs both technique and liquid type", "Liquid type alone isn't enough either" and "The speed
  doesn't matter", whose cases can no longer be built: a stage holds no technique, liquid type or
  speed): a stage whose `destinationMode` is the non-touching mode's name, with any source mode
  found in `PIPETTING_MODES` (each one in turn), counts as not touching; one whose
  `destinationMode` is a touching mode sharing the non-touching mode's liquid type and speed (found
  by matching both, when one exists; Medium and Non-Contact today) counts as touching, so nothing
  but the mode's own `touchesLiquid` decides.
- **A destination that mixes touches:** a stage with a touching mode at the destination and its
  destination mix on passes its destinations' contents on.
- **Stages without transfers:** in the example plan, an empty stage added between stages 2 and 3
  without a tip change of its own keeps stage 3 on stage 2's tips (A3 still has Yeast after stage
  3); one added there with a tip change of its own (`addStageWithNewTips`) starts new tips, and A3
  has `[]` after stage 3.
- **Mix steps:** a plan whose only stage with transfers is a mix step mixing two wells, one
  starting with Yeast and one with Water: after it, the Water well has `["Yeast"]` and the Yeast
  well `["Water"]` (a mix step's wells are sources, which pass on and receive). The same with the
  mix step set to each type of mix in `MIX_STEP_TYPES` (`setMixStepType`), a T type included
  (2026-12-28).
- Errors: each row of section 5, including a count part-way through a stage, naming the counts
  before and after it; and `tracesOf` with blank and non-text arguments.
- `tracesOf` returns a new list each time: changing it doesn't change the next result.

## 7. Configuration
`config/pipetting-modes.js` (`transfer-designer.md`, "Configuration") gains one property per mode,
**`touchesLiquid`**: `true` if pipetting in this mode touches the liquid in the well, `false` if not.
The lab's modes: Slow, Medium and Fast `true`; Non-Contact `false`. A mode usable at the source must
have `true` (a tip draws from inside the liquid). Non-Contact's `false` is what its name and
technique say; whether a technique's dispense touches the liquid isn't verified on the instrument
yet (`docs/domain/biomek.md`, "Not yet known"), and the config file's comment says so.

A mode with `touchesLiquid` `false` can't mix (its `mixingTechnique` is `null`), since mixing
touches the liquid. `config/pipetting-modes.js`'s header comment, which describes each property,
gains a `touchesLiquid` line, saying Non-Contact's `false` isn't verified on the instrument yet.
The tests of `transfer-designer.js`'s configuration check the new property (`transfer-designer.md`,
"Configuration"); the one existing test that lists a mode's properties exactly (in
`transfer-designer.test.js`, "each pipetting mode has exactly name, technique, mixingTechnique,
liquidType and ends") gains `touchesLiquid`. Since 2026-12-28 this module reads the property only
through `biomek-settings`' `destinationTouchesLiquid` (`biomek-settings.md`).

## 8. REPL
`scripts/repl.js` gets a `possible-contamination` topic (CLAUDE.md, "Keep the REPL complete"),
building a small plan with two stages on shared tips and showing `possibleTraces(plan,
count).tracesOf(…)` at each stage's end, as section 4's example does.
