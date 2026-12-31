# transfer-designer — specification

> **Draft (2026-10-26).** Written for v0.2.0, from the transfer designer preview, where these rules
> were tried with Andy (2026-10-24 to 2026-10-26). It becomes Final once its code is built and Andy
> has tested the page.
>
> **Draft change (2026-10-30):** each tip change chooses its probes, and stages no longer have
> probes (ADR 0007, "Tip changes"; sections 3, 4, 5 and 6), from the mixing preview.
>
> **Draft change (2026-10-30, mixing settings):** a stage's settings hold its mixes, `sourceMix` and
> `destinationMix` (ADR 0007, "Mixing"); a new stage copies them with its other settings (sections 3
> and 6).
>
> **Draft change (2026-10-30, mixing layer (b)):** each pipetting mode names its mixing technique;
> `setStageMix` switches an end's mixing on or off, and its technique with it; settings whose
> technique doesn't match their mixing are refused; and stages with a mix problem are reported, as
> overdraws are (sections 2 to 6).
>
> **Draft change (2026-10-30, well capacities and dead volume, item 11 of v0.2.0):** contents
> tracking now reports three kinds of problem (a draw into the dead volume, an overdraw and an
> overfill; `contents-tracking.md`), so `stagesWithOverdraw` becomes `stagesWithContentsProblem`
> (sections 3, 4 and 6).
>
> **Draft change (2026-10-30, mixing layer (c1)):** the default mix, `DEFAULT_MIX`, from
> `config/mixing.js`, for a tool switching mixing on (sections 3, 4 and 6).
>
> **Draft change (2026-10-30, mixing layer (c2)):** mix steps: `addMixStep`, `isMixStep`,
> `mixWells`, `unmixWell`; a mix step takes only mixed wells; and a new stage copies the nearest
> stage of its own kind (sections 3 to 6).
>
> **Draft change (2026-11-01, seams, the first part of v0.2.0's item 9):** `addStageWithNewTips`
> and `addMixStepWithNewTips` add a stage or a mix step in a tip group of its own, for the page's
> seams between tip groups (sections 3, 4 and 6; `transfer-designer-page.md`, section 7). Nothing
> else changes. It becomes Final once built and tested by Andy.
>
> **Draft change (2026-11-01, well labels, the second part of v0.2.0's item 9):** a plan holds
> **well labels**, the names a user gives wells (`docs/glossary.md`, "Well label"):
> `wellLabels`, `wellLabelOf`, `setWellLabel` and `setWellLabels` (sections 3 to 6), from the
> randomizer preview Andy shaped on 2026-11-01. Plan files hold them from format version 5
> (`plan-file.md`). It becomes Final once built and tested by Andy.
>
> **Draft change (2026-11-01, randomizations, the third part of v0.2.0's item 9; ADR 0012):** a plan
> holds **randomizations** (`docs/glossary.md`), which own the stages they make (sections 3 to 6),
> from the randomizer preview Andy shaped on 2026-10-31 and 2026-11-01. Written in one sitting while
> Andy was away (2026-11-01), so still to review with him: the choices listed in its pull request.
> It becomes Final once built and tested by Andy.
>
> **Draft change (2026-11-01, constituents and concentrations; ADR 0013):** each component carries
> **constituents** (`docs/glossary.md`): `setConstituents` and `concentrationsOf` (sections 3 to
> 6), from the preview Andy shaped on 2026-11-01. Plan files hold them from format version 7
> (`plan-file.md`). It becomes Final once built and tested by Andy.

> **Draft change (2026-11-01, moving and copying; ADR 0014):** stages, tip groups and
> randomizations can be moved and copied in the column, and copied items pasted into this plan or
> another: `columnBoxes`, `moveItems`, `copyOf`, `copyItems` and `pasteItems`, following the
> container rule (sections 2 to 6), from the preview Andy shaped on 2026-11-01. Written in the
> hands-off workflow (CLAUDE.md, "Workflows"), so the choices made for Andy are listed in its pull
> request. It becomes Final once built and tested by Andy.

> **Draft change (2026-11-02, moving wells, item 12 of v0.2.0):** everything the plan does with one
> well can be moved to a well the plan doesn't use: `isWellUsed`, `isWellToFill` and `moveWell`
> (sections 3 to 6), from the preview Andy shaped on 2026-11-02, so a trough warped in the
> autoclave can be swapped for another. Written in the hands-off workflow (CLAUDE.md, "Workflows"),
> so the choices made for Andy are listed in its pull request. It becomes Final once built and
> tested by Andy.

> **Draft change (2026-11-02, a filler of several wells, item 13 of v0.2.0):** a randomization's
> filler can be several **filler wells**, used in order, each giving the whole transfers that fit
> above its dead volume, all in one stage on one set of tips; they must hold one liquid; and a
> randomization whose stages no longer match what a run would make now is **out of date**, and a
> run renames its stages too: `fillerShares` and `isRandomizationOutOfDate` (sections 3 to 6), from
> the preview Andy shaped on 2026-11-02 and 2026-11-03. Plan files hold several filler wells from
> format version 8 (`plan-file.md`). Written in the hands-off workflow (CLAUDE.md, "Workflows"), so
> the choices made for Andy are listed in its pull request. It becomes Final once built and tested
> by Andy.

> **Draft change (2026-11-05, osmolality; ADR 0016):** each component may have an **osmolality**
> (`docs/glossary.md`), its stock's measured value in mOsm/kg, and a well's osmolality is estimated
> from its components' (the new shared module `osmolality`): `setOsmolality` and `osmolalityOf`
> (sections 1 to 6), from what Andy decided on 2026-11-05. Plan files hold it from format version 9
> (`plan-file.md`). Written in the hands-off workflow (CLAUDE.md, "Workflows"), so the choices made
> for Andy are listed in its pull request. It becomes Final once built and tested by Andy.
>
> **Draft change (2026-11-05, shared tips, item 18 of v0.2.0; ADR 0018):** a randomization's
> sources can **share tips**: each source says whether its stage shares the tips of the source
> before it (`sharesTips`), so related sources (one drug at rising concentrations, lowest first) run
> on one set of tips; a randomization still never shares tips with stages outside it. A run puts
> its stages in the sources' order, existing stages included, and gives new tips only where a
> **source group** starts. The list functions `sourceGroups`, `setSourceSharesTips`, `moveSource`
> and `removeSources` move sources and set their sharing by the container rule (ADR 0014), for a
> caller editing a list of sources. A randomization's stages may now share tip groups with each
> other (`columnBoxes`, `setRandomizations`, copied items version 3). Sections 3 to 6. Plan files
> hold the sharing from format version 10 (`plan-file.md`). Shaped in a preview Andy approved on
> 2026-11-05 and written in the hands-off workflow (CLAUDE.md, "Workflows"), so the choices made
> for Andy are listed in its pull request. It becomes Final once built and tested by Andy.

> **Draft change (2026-11-05, cell density, item 16 of v0.2.0):** cells are a constituent in
> cells/mL (`concentrations.md`, "Cells"), and `seedingDensitiesOf` gives a well's cells per cm² of
> its growth area, on labware types that have one (sections 3, 4 and 6), decided with Andy on
> 2026-11-05. Plan files don't change. Written in the hands-off workflow (CLAUDE.md, "Workflows"),
> so the choices made for Andy are listed in its pull request. It becomes Final once built and
> tested by Andy.

> **Draft change (2026-11-05, tips used, item 17 of v0.2.0):** `tipsUsed`, how many tips of each
> tip type the run loads, for a tool to show (sections 2, 3, 4 and 6; Andy, 2026-11-05). It counts
> exactly the tips the Biomek files load, so it changes no Biomek files. Written in the hands-off
> workflow (CLAUDE.md, "Workflows"), so the choices made for Andy are listed in its pull request.
> It becomes Final once built and tested by Andy.

> **Draft change (2026-11-05, transfer tables, item 19 of v0.2.0; ADR 0019):** a plan holds
> **transfer tables** (`docs/glossary.md`), each a table of how many µL of each component go into
> each labeled well, owning one stage per component: `readTransferTable`, `stockWellsOf`,
> `transferTableProblems`, `sourceSplit`, `transferTableStages`, `addTransferTable`,
> `updateTransferTable`, `removeTransferTable`, `canRemoveTransferTable`, `transferTableAt`,
> `transferTableOf`, `isTransferTableOutOfDate` and `setTransferTables`; their stages' pipetting and
> tips are edited as any stage's, and every other edit of them is refused here, in the logic;
> `renameComponent` renames their columns; moving wells, moving and copying know them (copied items
> version 4). Sections 2 to 6. Plan files hold them from format version 11 (`plan-file.md`). Shaped
> in previews with Andy on 2026-11-05 and written in the hands-off workflow (CLAUDE.md,
> "Workflows"), so the choices made for Andy are listed in its pull request. Still to review: every
> message, and whether `renamedFrom` should also carry a column's source wells. It becomes Final
> once built and tested by Andy.

> **Draft change (2026-11-05, a randomization's settings on its stages, item 20 of v0.2.0):** once a
> randomization has run, its pipetting settings and tips live only on its stages and their tip
> changes (one source of truth, as for transfer tables): its own `settings`, `tipType` and `probes`
> are `null` then, and hold only what its first run gives while it has no stages. A run keeps each
> stage's settings and each source group's tips, a new stage starting from its neighbor's; a run may
> set every stage's mode, mixing, tip type or probes at once (`runRandomization`'s `forAll`); a
> randomization's stages and tip changes take `changeStageSettings`, `setStageMix`, `setTipType`
> and `setTipProbes`, and every other edit of them is now refused in the logic;
> `randomizationStageValues` gives the values its stages share. `addRandomization` starts its
> first-run settings from the nearest transfer stage, as `addStage` does.
> Copied items go to version 5. Sections 3 to 6. Plan files go to format version 12
> (`plan-file.md`). Shaped in a preview with Andy on 2026-11-05 and written in the hands-off
> workflow, so the choices made for Andy are listed in its pull request. Still to review: every new
> message. It becomes Final once built and tested by Andy.

> **Draft change (2026-11-05, stock tables, item 22 of v0.2.0):** a **stock table**
> (`docs/glossary.md`) adds many components at once, each with its constituents and osmolality,
> and the plan's components can be written out as one: `readStockTable`, `addStocks` and
> `stockTable`; `UNIT_SPELLINGS` in `config/concentration-units.js` (sections 3 to 6). Nothing new
> is kept in the plan, so plan files and the Biomek files don't change. Shaped in a preview with
> Andy on 2026-11-05 and written in the hands-off workflow (CLAUDE.md, "Workflows"), so the choices
> made for Andy are listed in its pull request. Still to review: every new message. It becomes
> Final once built and tested by Andy.

> **Draft change (2026-11-06, copied decks, item 23 of v0.2.0):** a **copied deck**
> (`docs/glossary.md`): what every well holds at one point of a plan, with the components' details
> and the labels, pasted as another plan's starting contents (only into an empty start): `copyDeck`, `pasteDeck`,
> `COPIED_DECK_FORMAT` and `COPIED_DECK_VERSION` (sections 3 to 6). Nothing new is kept in the plan,
> so plan files and the Biomek files don't change. Shaped in a preview on 2026-11-06 and written in
> the hands-off workflow (CLAUDE.md, "Workflows"), so the choices made for Andy are listed in its
> pull request. Still to review: every new message. It becomes Final once built and tested by Andy.

> **Draft change (2026-11-06, label-named sources, item 24 of v0.2.0):** a transfer table's column
> can be named by a **well label** as well as by a component (Andy, 2026-11-06), and then draws from
> the wells with that label, whatever they hold: section 3, "Transfer tables" (its column's name,
> `sourceWellsOf`, the draft's problems, `removeComponent` and pasting), with sections 4 to 6.
> Nothing new is stored, so plan files and the Biomek files don't change. Written in the hands-off
> workflow (CLAUDE.md, "Workflows"); the choices made for Andy are listed in its pull request.
> Still to review: every new message. It becomes Final once built and tested by Andy.

> **Draft change (2026-11-08, randomization names, item 26 of v0.2.0):** each randomization has a
> **name** (Andy, 2026-11-08), following the experiment name's rule and unique in the plan, which
> names its well map (`well-maps.md`): `name` in section 3, "Randomizations", `addRandomization`'s
> default, `renameRandomization`, and `setRandomizations` and pasting (sections 3 to 6). Plan files
> go to version 13 (`plan-file.md`). Shaped in a preview on 2026-11-08 and written in the hands-off
> workflow (CLAUDE.md, "Workflows"), so the choices made for Andy are listed in its pull request.
> Still to review: every new message. It becomes Final once built and tested by Andy.

> **Draft change (2026-11-08, possible traces, item 27 of v0.2.0):** each pipetting mode in
> `config/pipetting-modes.js` gains `touchesLiquid`, used by `possible-contamination` ("Configuration";
> ADR 0021). This module's behavior doesn't change. Written in the hands-off workflow (CLAUDE.md,
> "Workflows"), so the choices made for Andy are listed in its pull request (#146). It becomes Final
> once built and tested by Andy.

> **Draft change (2026-11-11, deleting and the trash):** several things can be deleted at once,
> `deleteItems` (sections 3 to 6, "Deleting"), from the preview Andy shaped on 2026-11-11; and
> removing the first stage of a tip group now **moves its tip change to the next stage of the
> group**, so the group keeps its own tips (section 3, "Stages"; Andy found the old behavior, which
> joined the rest of the group to the tips before it, on 2026-11-11). The trash, which keeps what's
> deleted so it can be pasted again, is a module of its own (`trash.md`). Plan files don't change;
> what a plan writes changes only after a removal of a tip group's first stage, which now keeps the
> group's tips. Written in the hands-off workflow (CLAUDE.md, "Workflows"), so the choices made for
> Andy are listed in its pull request. Still to review: every new message. It becomes Final once
> built and tested by Andy.

> **Draft change (2026-11-11, every transfer's volume at once, item 33 of v0.2.0):**
> `changeStageVolumes` gives every transfer of a stage one volume, as one edit, for a tool to set
> them all (sections 3 to 6). Nothing new is stored, so plan files and the Biomek files
> don't change. From a preview Andy approved on 2026-11-11; written in the hands-off workflow
> (CLAUDE.md, "Workflows"), so the choices made for Andy are listed in its pull request. Still to
> review: every new message. It becomes Final once built and tested by Andy.

> **Draft change (2026-11-11, mixing boxes, item 34 of v0.2.0; ADR 0025):** a plan holds **mixing
> boxes** (`docs/glossary.md`), each owning mix steps it makes from a set of wells and a **way to
> mix**: a fresh tip for every well, or one tip for wells with the same contents. `MIXING_WAYS`,
> `mixingGroups`, `addMixingBox`, `updateMixingBox`, `removeMixingBox`, `canRemoveMixingBox`,
> `mixingBoxAt`, `mixingBoxOf`, `mixingBoxDraft`, `mixedContentsOf`, `isMixingBoxOutOfDate`,
> `SAME_SHARE_ALLOWANCE`, `holdSameContents` and `setMixingBoxes`; every other edit of its mix steps is refused in the
> logic; moving, copying (copied items version 6), moving wells and deleting (`deleteItems`, a
> mixing box taken whole) know them (sections 2 to 6).
> Plan files hold them from format version 14 (`plan-file.md`). From a preview Andy approved on
> 2026-11-11; written in the hands-off workflow (CLAUDE.md, "Workflows"), so the choices made for
> Andy are listed in its pull request. **Not verified:** "a fresh tip for every well" assumes the
> Biomek mixes each well of a mix step with its own probe when the mix step has no more wells than
> probes (`biomek.md`, "Not yet known"); a simulation run must check it before any real run.
> **Decided by Andy** (2026-11-11; section 3, "Its groups"; roadmap, item 34): wells share a mix
> step only if they also hold about the same volume (`MIX_VOLUME_TOLERANCE`); a fresh-tip batch
> holds wells of one column of one labware, in rows right next to each other (11:42); reservoir troughs are refused for a fresh tip until
> checked in simulation; empty wells can be picked. Still to review: every new message. It becomes
> Final once built, tested by Andy and checked in simulation.

> **Draft change (2026-12-15, GP_v2 names and speeds, roadmap item 36; ADR 0026):** on 2026-12-15
> the lab's Biomek project became **GP_v2** (`biomek.md`): its techniques were renamed with a
> version, liquid types Slow, Medium and Fast were deleted, and the techniques take their speeds
> from the stage worklist. So a **pipetting mode is a technique, a liquid type and a speed**, and a
> stage's settings hold two speeds (`stage-list.md`): `modeSettings` gives the speed, `modeOf`
> matches it, and `setStageMix` keeps it (section 3, "Pipetting modes", "Mixing"); a mix step's
> speeds are `null` (section 3, "Mix steps"); `config/pipetting-modes.js` gives each mode a `speed`
> and the GP_v2 names, and `config/mixing.js`'s `MIX_STEP_MODE` the GP_v2 names (section 3,
> "Configuration"). **Plans made for GP_v1** are translated by a new function,
> `fromGpV1Settings`, which plan files (`plan-file.md`, format version 15) and copied items
> (version 7) use on older settings (section 3, "Plans made for GP_v1"). Decided by Andy,
> 2026-12-15 (roadmap, item 36): keep the liquid types and add speeds; translate old plans; mix
> steps write no speed; the shared-tips regression fixture stays untouched, its test translating the
> expected `Stages.csv` (section 6). Written in the hands-off workflow (CLAUDE.md, "Workflows"), so
> the choices made for Andy are listed in its pull request. It becomes Final once built, tested by
> Andy and run in simulation on GP_v2. *(Partly replaced on 2026-12-28, below, before release:
> stages no longer hold techniques, liquid types or speeds, and `fromGpV1Settings` is gone.)*

> **Draft (2026-12-28, option C, roadmap item 36).** Andy's decisions 5 to 7e of 2026-12-28: **a
> stage stores its choices, not Biomek values** (decision 7b): each end of a transfer stage holds
> its pipetting mode's **name**, a mix step its **type of mix** (`stage-list.md`, five settings);
> the technique, liquid type and speed of each end, the **pairing** included (a destination mode
> such as Non-Contact deciding the source's technique, decision 7a), are worked out from `config/`
> by `biomekSettings` (`biomek-settings.md`). So: `modeOf` reads the stored name and `modeSettings`
> stores one (section 3, "Pipetting modes"); **an end may mix only if it can** (`canMix`; "Mixing");
> mix steps have a **type of mix**, Standard or T1 to T5, a T type having no mixes at all
> (`mixStepType`, `setMixStepType`, `mixStepTypes`, `DEFAULT_MIX_STEP_TYPE`; "Mix steps"); a mixing
> box's draft has an optional `type` ("Mixing boxes"); **copied items version 8** ("Moving and
> copying"); settings saved by older builds are translated on the way in by the `old-settings`
> module (`old-settings.md`), and `fromGpV1Settings` and `GP_V1_NAMES` leave this module
> (`GP_V1_NAMES` moves to `config/former-names.js`); `config/` gains the pairs, `MIX_STEP_TYPES`,
> `MIX_STEP_LIQUID_TYPE`, `DEFAULT_MIX_STEP_TYPE` and `config/former-names.js`, and loses
> `MIX_STEP_MODE` ("Configuration"). No new check on empty wells: a mix step's placeholder transfer
> from an empty well is an overdraw for every type (decision 7d, keeping decision D of 2026-11-11).
> Written in the hands-off workflow (CLAUDE.md, "Workflows"), so the choices made for Andy are listed
> in the pull request (#160). Still to review: every new message; **T types' aspirate volumes not
> yet known** (roadmap, "Technical debt", "No volume check for T type mix steps"), so a well holding
> less than a T type aspirates passes; all Biomek names at the Biomek after 2027-01-02 (decision 7).
> It becomes Final once built, tested by Andy and run in simulation on GP_v2 with a Non-Contact
> stage mixing at its source and a T type mix step.
>
> **Draft change (2026-12-31, the run's folder, roadmap item 37):** `stageNamedInText` is exported,
> unchanged, for `run-folder.md`'s messages (sections 4 and 6). It becomes Final once built.

## 1. Purpose
`transfer-designer.js` holds the transfer designer's rules: what a **plan** (`docs/glossary.md`) is,
and every edit that can be made to one, each checked so that a plan is always valid. A tool shows a
plan and passes on what the user does; every rule about what that means lives here, so it can be
tested in Node (CLAUDE.md, "Separate logic from the UI").

It builds on the shared modules, and doesn't repeat what they do:
- `operation-list`: the transfers, in run order, by stage (ADR 0008);
- `stage-list`: each stage's ID, name and settings;
- `contents-tracking`: what every well holds at any point, and its problems (a draw into the
  dead volume, an overdraw, an overfill);
- `mix-volumes`: how much each row mixes, and mix problems;
- `deck`: the labware on the deck, their grids, and which wells exist;
- `concentrations`: what a well's mixture carries, from what its components carry (ADR 0013);
- `osmolality`: a well's estimated osmolality, from its components' measured ones (ADR 0016).

Beside it in this tool are two other logic modules, `plan-history` (undo and redo of plans) and
`plan-file` (saving and opening plans; ADR 0010), and the page (`transfer-designer-page.md`).

## 2. Scope
Version 1 creates an empty plan; adds, removes, changes, moves, copies and deletes stages (and
moves, copies and deletes tip groups, randomizations, transfer tables and mixing boxes, several at once); adds, removes and changes transfers, tip changes,
components (with their constituents and osmolality), starting contents, labware labels, well
labels and the experiment name; adds, updates and removes transfer tables and mixing boxes; and answers questions about a plan: its stage order, its tip
groups, the tips it uses, the stages with a contents problem or a mix problem, where each stage
ends, the labware it uses, and what each well carries (its concentrations and osmolality, and its
cells per cm² where its labware has a growth area).

Not in version 1 (see `docs/roadmap.md`):
- **Moving a transfer** to another stage, or within its stage (ADR 0014). A transfer can be removed
  and added again.
- **Smarter staging** (the tool forming stages itself).
- **Converting between families of units** (g/L to mM needs a molecular weight): a constituent
  keeps one family (section 3, "Constituents").
- **Checking techniques against tip types** (roadmap, "Technical debt").
- **Which transfer runs short when a stage draws from an overdrawn well more than once** (roadmap,
  "Technical debt"): within a stage the Biomek chooses the order (B56358AF, 22-25), but contents
  tracking replays the planned order, so the wells it marks are one possible outcome. The stage
  with the overdraw is known for certain.

## 3. Data model

### The plan
A plan is an object that is **never changed after it's made**: every edit returns a new plan and
leaves the old one as it was, so undo can keep old plans (`plan-history.md`). It holds plain data
(text, numbers, lists and objects) and two immutable lists, an `OperationList` and a `StageList`.

A new plan shares every part the edit didn't change with the plan it came from, and the operation
list shares unchanged transfers (`operation-list.md`, "Unchanged operations are shared"), so
keeping many plans costs little. So every edit here changes only what it must: for example,
changing a transfer's volume uses the operation list's `replace`, never a rebuilt list.

```js
{
  components:       [{ name: "Media", color: "#4e79a7", constituents: [], osmolality: 300 },
                     { name: "Dye stock", color: "#f28e2b",
                       constituents: [{ name: "Dye", amount: 10, unit: "mM" }],
                       osmolality: null }, …],
  startingContents: [{ labware: "Res", well: "1", components: { Media: 12000 } }, …],
  operationList:    /* an OperationList */,
  stageList:        /* a StageList */,
  stageOrder:       ["1", "3", "2"],
  tipChanges:       { start: { tipType: "BC1070", probes: [1, 2, 3, 4, 5, 6, 7, 8] },
                      "2": { tipType: "BC230", probes: [1, 2, 3, 4] } },
  labwareLabels:    { Plate: "Assay plate" },
  wellLabels:       { Deep: { A1: "Cond 1", A2: "Cond 2" } },
  randomizations:   [/* a randomization, below */],
  transferTables:   [/* a transfer table, below */],
  mixingBoxes:      [/* a mixing box, below */],
  experimentName:   "Exp36",
}
```

- **`components`**: the liquids the user has named (`docs/glossary.md`, "Component"), in the order
  they were added. Each has a `name` (a name: text, not blank, no whitespace at the start or end,
  as `checkName` in `input-checks`) and a `color` (text, e.g. `"#4e79a7"`; which colors are
  offered is up to the tool) and `constituents` (`concentrations.md`, section 3: a list of
  `{ name, amount, unit }`, in the user's order, possibly empty; "Constituents", below) and
  `osmolality` (a number of mOsm/kg, 0 or more, or `null` for none; "Osmolality", below), its
  properties in that order (`name`, `color`, `constituents`, `osmolality`), since plan files
  write them as they are. No two
  components share a name, or a color, so they can always be told apart where colors are drawn. A
  component may be in the list without being in any well yet.
- **`startingContents`**: what each well holds before the run, in the form `contents-tracking`
  takes (`contents-tracking.md`): one entry per well that holds something, its `components` giving
  microliters (µL) of each. Every well is on the deck, and every component named is in `components`.
- **`operationList`**: the transfers. Every transfer's `stage` is a stage in `stageList`, and its
  wells are on the deck.
- **`stageList`**: the stages, with their five settings (`stage-list.md`): each end's pipetting
  mode by name (a transfer stage) or a type of mix (a mix step), and the two mixes (since
  2026-12-28; eight settings, with Biomek names and speeds, from 2026-12-15, and six before).
- **`stageOrder`**: the stage order (below), as a list of stage IDs holding every stage in
  `stageList` exactly once (ADR 0011).
- **`tipChanges`**: the plan's tip changes (`docs/glossary.md`, "Tip change"), each `{ tipType,
  probes }`, by where they happen: **`START`** (the text `"start"`), before the first stage, always
  there; or a stage's ID, just before that stage. (Stage IDs are numbers written as text, so none is
  `"start"`.) There is never one keyed by the first stage in the stage order: that stage's tips
  are the `START` ones. A tip change's **`probes`** are the probes that get its tips, and every
  stage using those tips uses all of them (Andy, 2026-10-30; ADR 0007, "Tip changes"): a list of at
  least one probe number, each a whole number from 1 to 8 (the Span-8's probes, numbered as in
  Biomek Software), none twice, stored smallest first (`[3, 1]` is stored as `[1, 3]`).
- **`labwareLabels`**: the label the user gave each labware (`docs/glossary.md`, "Labware label"),
  by the labware's name in the deck description. A labware without one is labeled by that name.
  No two labware have the same label.
- **`wellLabels`**: the label the user gave each well (`docs/glossary.md`, "Well label"), by the
  labware's name in the deck description, then the well's name on its grid (`A1`, or `5` on a
  reservoir). Only labware with at least one labeled well are listed, and only labeled wells.
  Each label is text, not blank, with no whitespace at the start or end (as `checkName`). Labels
  may repeat. A label belongs to the well's position for the whole run, not to what the well holds.
  Like the experiment name, labels are part of the plan, so labeling is an edit like any other:
  undone and redone, kept in the browser copy, and saved in the plan file (`plan-file.md`; Andy,
  2026-11-01). They're for people only: the file writer never reads them.
- **`randomizations`**: the plan's randomizations (section 3, "Randomizations"), in the order they
  were added, except that a move or a paste that changes something puts the whole list in column
  order (section 3, "Moving and copying"); several sitting at one place are in this list's order. The file writer never reads them: their stages are ordinary stages to it.
- **`transferTables`**: the plan's transfer tables (section 3, "Transfer tables"), in the order they
  were added, except that a move or a paste that changes something puts the whole list in column
  order (section 3, "Moving and copying"). The file writer never reads them: their stages are
  ordinary stages to it.
- **`mixingBoxes`** (2026-11-11): the plan's mixing boxes (section 3, "Mixing boxes"), in the order
  they were added, except that a move or a paste that changes something puts the whole list in
  column order (section 3, "Moving and copying"). The file writer never reads them: their mix steps
  are ordinary mix steps to it, and their tip changes ordinary tip changes.
- **`experimentName`**: the experiment's name (`docs/glossary.md`, "Experiment name"), or `""`
  until the user gives one (Andy, 2026-10-28). A name follows the file writer's rule,
  `checkExperimentName` (`file-writer.md`): letters, digits, hyphens and underscores, 1 to 40
  characters. It's part of the plan, so renaming is an edit like any other: undone and redone, kept
  in the browser copy, and saved in the plan file (`plan-file.md`).

### Stage order
The **stage order** is the order of all the plan's stages, with or without transfers: the order a
tool shows them in, and the order they will run in. The plan keeps it as its own list,
`stageOrder`, the one source of truth for it (ADR 0011). It changes only when a stage is added
(its ID is inserted), removed (its ID is taken out) or moved (ADR 0014; section 3, "Moving and
copying"). Adding or removing transfers never changes it.

**The operation list follows it.** Its blocks, one per stage with transfers (ADR 0008), are always
in the same order as those stages in `stageOrder`: a stage's first transfer is placed to keep it so
(section 3, "Transfers"); a move rebuilds the operation list in the new stage order (section 3,
"Moving and copying"). So the **run order** of ADR 0008, the stages with transfers in the
operation list's order, is the stage order with the stages without transfers left out. A stage
without transfers isn't run.

### Stages
- A new stage is called **`NEW_STAGE_NAME`**, `"New stage"` (Andy, 2026-10-25: a number in the name
  stopped matching the stage's place once one was inserted). Stage names needn't be unique
  (`stage-list.md`).
- A new stage's settings are copied from the **nearest stage of its own kind** (Andy, 2026-10-30):
  a transfer stage from the nearest transfer stage, a mix step from the nearest mix step (section 3,
  "Mix steps"); the nearest before it in the stage order, or, with none before it, the nearest
  after it; **mixes included**, so it mixes as that stage does (and a mix step has that mix step's
  type of mix) (Andy, 2026-10-30: one rule, and a new stage is often "another one like the last").
  With no stage of its kind, it has the default settings (a transfer stage) or the default mix step
  settings (below). The stage of a new plan has the **default settings**: the default pipetting
  mode, `DEFAULT_PIPETTING_MODE` in `config/` (below), at both ends, and no mixing:
  `{ sourceMode: DEFAULT_PIPETTING_MODE, destinationMode: DEFAULT_PIPETTING_MODE, mixType: null,
  sourceMix: null, destinationMix: null }` (Andy, 2026-10-26: named in `config/`, so the menus
  keep their order and the default can change without changing code).
- A stage is added **before** a given stage (or last). With **take tips**, a tip change keyed by that
  stage moves onto the new stage, so the new stage is the first to use those tips; without it, the
  new stage uses the tips before that tip change (Andy, 2026-10-25: so a stage can be added at the
  top of a tip group, or at the end of the group before).
- **Any stage can be removed unless it's the only one**, and its transfers go with it (Andy,
  2026-10-26). **A tip change keyed by it moves to the next stage in the stage order, when that
  stage has no tip change of its own** (Andy, 2026-11-11), so the rest of its tip group keeps the
  group's tips, as moving a group's first stage away already does (section 3, "Moving and
  copying", the container rule). Otherwise (the stage was the only one of its tip group, or the
  last in the stage order) the tip change goes with it. (Until 2026-11-11 the tip change always
  went, so removing a group's first stage joined the rest of the group to the tips before it; Andy
  found this while trying the trash, and it had been there since the first build.) For example,
  with tip groups [1, 2] and [3, 4] (BC1070, keyed by 3), removing stage 3 leaves [1, 2] and [4],
  stage 4 now keyed with the BC1070 tip change; removing stage 1 leaves stage 2 on the `START`
  tips, as before. Every removal of a stage goes through this one rule, whichever edit makes it:
  `removeStage`, `deleteItems`, and the removals inside `removeRandomization`,
  `removeTransferTable`, `updateTransferTable` and a randomization's run. For those last four nothing
  changes: a transfer table's stages, and the stage just after a randomization or transfer table,
  have tip changes of their own, and a run already keeps a source group's tips when its first source
  goes (section 3, "Sharing tips").
- **A stage may mix labware types.** The file writer splits it into substages (ADR 0007, amended
  2026-10-26), so nothing here refuses it.


### Pipetting modes
A transfer stage's ends are pipetted in **pipetting modes** (`docs/glossary.md`), listed in
`config/pipetting-modes.js` (below). **A stage stores each end's mode by name**, `sourceMode` and
`destinationMode` (`stage-list.md`; Andy, 2026-12-28, roadmap item 36, decision 7b), and nothing
else about it: the technique, liquid type and speed each end uses on the Biomek are worked out from
`config/` when they're needed, by `biomekSettings` (`biomek-settings.md`), the one function the
file writer, this module and the page all use.
- **Why** (decision 7b; Andy chose it over storing a mode's name and values, or values only): one
  source of truth, no copies of a mode's values to drift from `config/`, no guessing a mode back
  from its values, and modes then work as labware and mixes already do (a labware's type is read
  from `config/deck.js`, a mix's volume worked out when needed). So **a change to a mode in
  `config/` changes every plan that uses it**; the Records folder written with each run is the
  snapshot of what actually ran (ADR 0023). **The lab rule** (decision 7b): to change what a mode
  does while old plans keep the old behavior, make a new mode with a new name, don't edit the old
  one (as for techniques, `_v2`; `biomek.md`, "Naming rules"). Renaming a mode needs its old name
  in `config/former-names.js` (below, "Configuration"), so plans saved with it still open.
- **Reading a mode** (`modeOf(end, settings)`) gives the name stored at that end (`null` for a mix
  step, whose ends have none). **Setting a mode** stores its name and nothing else
  (`modeSettings(end, name)` gives `{ sourceMode: name }` or `{ destinationMode: name }`, to put in
  the settings given to `changeStageSettings`; it checks the name is a mode for that end). It never
  resets the other end's mode or either end's mix (decision 7a: "nothing chosen is reset").
- **Every end is a mode** (decision 7b): `changeStageSettings` refuses a mode name that isn't a mode
  usable at that end in `config/` (section 5), so a plan never holds an end that isn't one, and a
  caller never has to show one. Settings from older builds
  that match no mode are refused on the way in, naming the stage (`old-settings.md`).
- **The pairing** (decision 7a): a destination mode may name the techniques its row must use at the
  source (`pairedSource`, and `pairedMixingSource` for a source that mixes, in `config/`).
  Non-Contact does: its `Transfer_Above_v2` must be used at both ends of a row (`biomek.md`). Nothing
  about it is stored: `biomekSettings` gives the source the pair's technique, keeping the source
  mode's liquid type and speed. So changing the destination can change the source's Biomek technique
  (pair or its own mode's), but **never the source's stored choices** (its mode and mix); changing
  the source never touches the destination. Pairs are only on modes usable only at the destination
  (a config check, below): no mode needs a pair at the source, and two ends both demanding a pair
  would need a rule for which wins that nobody can write yet (decision 7a).
- **A mode's speed is its speed at both ends** it's usable at: Medium aspirates at 150 µL/s at the
  sources and dispenses at 150 µL/s at the destinations (the values are in `config/`). In GP_v2 the
  lab's modes share one liquid type, Fluids, and Slow, Medium and Fast share their techniques too,
  so only the speed tells them apart (2026-12-15; ADR 0026).

### Settings saved by older builds
Plans, browser copies and copied items saved before 2026-12-28 hold Biomek values (a technique, a
liquid type and, from 2026-12-15, a speed at each end), not names. They're turned into the five
settings **once, on the way in, before any checks and only in memory**, by the transfer designer's
`old-settings` module (`old-settings.md`; Andy, 2026-12-28, decision 7c): `plan-file` for plan files
of versions 1 to 15 (Open, the browser copy, a Records `plan.json`; `plan-file.md`), and this
module's `pasteItems` for copied items of versions 1 to 7 (section 3, "Moving and copying").
Saving always writes the five settings. This module translates nothing itself: `fromGpV1Settings`
(2026-12-15) is removed, and `GP_V1_NAMES`, the table of GP_v1's names, moves to
`config/former-names.js` (below, "Configuration"; decision 6).

### Mixing
A transfer stage holds a mix for each end, or `null` (`stage-list.md`). Biomek mixes only with a
technique that mixes, and such a technique refuses 0 mix times (`biomek.md`, "Mixing"), so **an end
may mix only if it can** (Andy, 2026-12-28, decision 7a; ADR 0007, "Mixing"):
- Each pipetting mode names two techniques: `technique`, used when that end doesn't mix, and
  `mixingTechnique`, used when it does, or `null` if the mode can't mix (Non-Contact can't;
  `biomek.md`). Its liquid type and speed are the same either way. `biomekSettings` picks the
  technique from the stage's mixes, so nothing about techniques is stored or matched here.
- **Whether an end can mix** is `canMix(settings, end)` (`biomek-settings.md`): the **destination**
  when its mode has a `mixingTechnique`; the **source** when its mode has one, or, when the
  destination's mode has a pair (`pairedSource`), when the pair has a `pairedMixingSource`. With
  today's `config/`, every source can mix (before Non-Contact through `Temp_Transfer_Above_Mix_v2`),
  and a Non-Contact destination can't.
- **The rule is checked on every change of a stage's settings** (`changeStageSettings`), so a plan
  file or a paste can't bring in a stage that breaks it (`plan-file.md`): an end that mixes and
  can't is refused, with a message saying how to fix it (section 5). **Refusals happen when the
  settings are changed**, not when files are written (decision 5), so the stage holding them can
  always be written.
- **Switching mixing on or off** (`setStageMix`) sets the end's mix and nothing else, on a transfer
  stage. Switching it on at an end that can't mix is refused. If the end already has that mix (equal
  `share`, `times` and `speed`, or both `null`), the same plan is returned, as an unchanged
  experiment name is. A mix step's mixing follows its type of mix (below), so `setStageMix` refuses
  a mix step.
- **Choosing a mode keeps both ends' mixing**: a new mode with which a mixing end can't mix
  (choosing Non-Contact at a mixing destination, or a destination whose pair can't mix while the
  source mixes) is refused, never quietly unmixed; a caller turns the mixing off in the same
  change. A caller that, when a destination mode that can't mix (Non-Contact) is chosen, unchecks
  that end's mixing in its own draft before saving is doing exactly that: the caller turning mixing
  off in the same change, which the rule allows. "Nothing chosen is reset" and "never quietly
  unmixed" are about this module: it never drops a mix by itself.
- **The default mix** is `DEFAULT_MIX` in `config/mixing.js` (below): what a tool gives an end
  when it switches mixing on, since it offers mixing only as on or off (Andy, 2026-10-29). An end
  that already mixes keeps its own mix, so a plan made with another default still runs as made.
- **Mix problems:** a stage whose mix volume in any row is under the minimum mix volume (`MIN_MIX_VOLUME`, `mix-volumes.md`) has a **mix problem**
  (`mix-volumes.md`). It's reported as soon as it appears, as an overdraw is (Andy, 2026-10-30), and
  the file writer refuses the plan until it's fixed (`file-writer.md`).

### Mix steps
A **mix step** (`docs/glossary.md`) is a stage that only mixes: it moves no liquid, and mixes each
of its wells in place (ADR 0007, "Mixing"). It's still a stage, in the stage list and the stage
order, using its tip group's tips, and becoming stage-worklist rows; the plan file needs nothing
new for it (`plan-file.md`).
- **Its settings** (2026-12-28, option C): no modes (`sourceMode` and `destinationMode` `null`)
  and a **type of mix** (`mixType`; `docs/glossary.md`, "Type of mix"), the name of one of
  `MIX_STEP_TYPES` in `config/mixing.js` (below): **Standard** (the technique `Mix_Only_v1`, which
  mixes at the dispense end with the stage's destination mix, ADR 0007) or **T1 to T5** (techniques
  of the same names, which mix as set in Biomek and read no worklist variables; Andy, 2026-12-17 and
  2026-12-28, decision 7d; `biomek.md`). Its Biomek values come from `biomekSettings`: the type's
  technique at both ends, `MIX_STEP_LIQUID_TYPE`, and no speeds (every type's technique has fixed
  speeds; the file writer leaves the speed columns empty; Andy, 2026-12-15). A stage **is a mix
  step** (`isMixStep`) exactly when its `mixType` isn't `null`.
- **Its mixes follow its type** (decision 7d): a type that takes a mix (`usesMix` in `config/`:
  Standard) has no source mix and a destination mix, as every mix step had until 2026-12-28; a type
  that doesn't (T1 to T5) has **no mixes at all** (both `null`), since it reads none: a mix stored
  for it would never run, and a shown one would mislead. So a T type also **skips the share-based
  mix volume checks** (`mix-volumes.md` works out volumes only for ends that mix): it's never a mix
  problem or a short mix, and its rows leave the mix columns empty (`file-writer.md`).
- The **default mix step settings**, for a mix step with none to copy: the type
  `DEFAULT_MIX_STEP_TYPE` (`config/mixing.js`: Standard), no modes, `sourceMix` `null`,
  `destinationMix` `DEFAULT_MIX` (a config check makes sure the default type takes a mix, below).
  Mix steps a mixing box makes have **the default settings of the box's type** (section 3, "Mixing
  boxes"): for a type that takes a mix, as above with that type; for one that doesn't, that type and
  both mixes `null`.
- **Its type** (`mixStepType(plan, id)`, `setMixStepType(plan, id, type)`; 2026-12-28): reading gives
  the stored `mixType`; setting stores a type's name, as one edit, and its mixes follow: from a type
  without a mix to one with, the destination mix becomes `DEFAULT_MIX` (Andy, decision 7d: "switching
  back to Standard starts from the default mix"); from one with a mix to one without, both mixes
  become `null`; between two with a mix, the mix is kept. The same type gives back the same plan.
  Refused: a stage that isn't a mix step, a name that isn't a type, and a mixing box's mix step
  (its type changes in the box, section 3, "Mixing boxes").
- **Its settings are checked** whenever a stage's settings change (`changeStageSettings`, so plan
  files and pastes too; from #112's review), in this order: the type is one of `MIX_STEP_TYPES`;
  for a type that takes a mix, no source mix and a destination mix; for one that doesn't, no source
  mix and no destination mix; then **a stage with transfers keeps its kind**, so a transfer stage's
  transfers never become a mix step's row, nor a mix step's mixed wells a transfer stage's. (A stage
  without transfers may change kind: a plan file's stages are given their settings before their
  transfers, `plan-file.md`.) That both modes are `null` and the type isn't is the stage list's
  check (`stage-list.md`).
- **Empty wells: no new check** (decision 7d, keeping decision D of 2026-11-11, which lets a mixing
  box pick empty wells): a mixed well holding less than `MIX_STEP_VOLUME` is an overdraw of its
  placeholder transfer (below), a contents problem, which holds back the Biomek files, **for every
  type of mix**. How much a T type aspirates isn't known yet, so a well holding more than
  `MIX_STEP_VOLUME` but less than that passes (roadmap, "Technical debt", "No volume check for T
  type mix steps"; a simulation run comes before any real run with a T step).
- **Its transfers are its mixed wells:** each is a transfer from a well into itself of
  `MIX_STEP_VOLUME` (`config/mixing.js`), a placeholder (Andy, 2026-10-30: 1 µL; whether the
  volume matters is to be checked at the Biomek). A mix step takes no other transfer, and a mixed
  well's volume can't be changed. A well is mixed at most once in a mix step (the operation list's
  stage rule refuses it twice).
- **Mixing wells** (`mixWells`) adds a mixed well for each well given that the mix step doesn't mix
  yet, as one edit, leaving out the rest; **unmixing a well** (`unmixWell`) removes its mixed well.
- A mixed well is a transfer like any other to the modules that work on transfers: the operation
  list, contents tracking (it leaves the well's contents as they were, and is an overdraw if the
  well holds less than `MIX_STEP_VOLUME`), `mix-volumes` (its mix volume is the share of what the
  emptiest well holds as the stage starts) and the file writer (a row with the mix step's settings).

### Transfers
- A transfer is added to a stage. If that stage already has transfers, it goes after them (the
  operation list's `add`). If it's the stage's first, it goes just before the next stage in
  `stageOrder` that has transfers (`insertBeforeStage`), or last if none does, so the operation
  list's blocks stay in the stage order.
- Several transfers can be added as **one edit** (for example, one source into each of many
  wells): all are added, or, if any can't be, none.
- A transfer's volume can be changed in place, keeping its position and stage (`replace`).
- **Every transfer of a stage can be given one volume, as one edit** (`changeStageVolumes`;
  Andy, 2026-11-11): each keeps its position, stage, source and destination, and only its volume
  changes, so the operation list's order and every other stage's transfers are untouched. It's for
  a transfer stage of the plan's own: a randomization's or a transfer table's stage takes its
  volumes from its owner, and a mix step's mixed wells have a fixed placeholder volume
  (`MIX_STEP_VOLUME`), so both are refused, as `changeVolume` refuses them. A stage whose transfers
  all have that volume already gives back the same plan, so a caller can tell nothing changed.
  "Have that volume" means **exact equality** (`===`) of the stored volume with the one given: no
  rounding, so 33.3333 and 33.33 differ (and, as `===` has it, `-0` and `0` don't).
- Removing a stage's last transfer leaves the stage in its place: the stage order doesn't change.
- Positions are positions in the operation list, counting from 0, as in `listOperations()`.

### Tip changes and tip groups
- The run starts with the `START` tip change, which can't be removed. A new plan's `START` tips go
  on the first `DEFAULT_PROBE_COUNT` probes, from `config/` (below): 4 (Andy, 2026-10-30). Another tip change can be added just before any stage except the first in
  the stage order, at most one per place. It loads the tip type and probes already in use there,
  until changed. Removing one leaves the stages after it on the tips before it.
- How many probes a tip change loads is chosen as a number: it gets the first that many probes
  (`probesFor(4)` → `[1, 2, 3, 4]`; Andy, 2026-10-24: choosing which probes would be too much).
  `setTipProbes` accepts any probes, though, so the rules here don't assume they're the first ones.
- A **tip group** (`docs/glossary.md`) is a group of stages that run on the same tips: the stages
  after one tip change, up to the next, in stage order, all using that tip change's tip type and
  probes (`tip-groups.md`).
- After stages are added or removed, a tip change keyed by the stage that's now first in the stage
  order becomes the `START` one (its tip type and probes replace the `START` one's), so there's
  never one before the first stage but `START`.
- **Adding a stage in a tip group of its own** (`addStageWithNewTips`, `addMixStepWithNewTips`;
  Andy, 2026-10-31), for a caller that starts a new tip group with a new stage. The
  new stage is added as `addStage` (or `addMixStep`) adds it, without `takeTips`; then it gets a tip
  change of its own (none is added when it's the first stage, whose tips are the `START` ones), and
  the stage just after it, if there is one and it has no tip change, gets one too. Each added tip
  change loads the tip type and probes in use there, as `addTipChange` does. So the new stage
  shares tips with nothing, and the stage after it keeps the tips it had. For example, adding
  before the first stage of a plan whose `START` tips are BC230 on `[1, 2, 3, 4]`: the new stage is
  first, with the `START` tips, and the old first stage gets a tip change of BC230 on
  `[1, 2, 3, 4]`.
- **Tips used** (`tipsUsed`; Andy, 2026-11-05): how many tips of each tip type the run loads, so a
  tool can show what a run needs. It's the sum, by tip type, of the tips each tip change loads, one
  per probe it loads (its tip group's `probes`), with no special cases. Only the tip changes whose
  tips the run actually loads count, so the count is what the Biomek files load (`file-writer.md`,
  `Stages.csv`):
  - **A tip group counts when any of its stages has transfers** (a mix step's mixed wells
    included, since they're transfers): the file writer writes a tip-change row for it. A tip group
    whose stages have no transfers counts nothing, since the file writer writes no row for it and
    the Biomek loads no tips there. So the `START` tips count like any other, when their group has
    transfers.
  - **Every such tip change counts in full**, even when the one before it loaded the same tip type
    on the same probes: the Biomek unloads all tips and loads new ones at each (ADR 0007, "The
    method").
  - **Randomizations count through their stages only:** a randomization's own `tipType` and
    `probes` (its settings for the stages it makes) are never read. Only the tip changes of its
    stages, as they stand in the plan, count, like any others; a randomization that hasn't run has
    no stages, so it counts nothing.
  - **Problems don't matter:** a plan with an overdraw, a mix problem or a randomization out of date
    is counted as it stands, though the file writer refuses it until the problem is fixed.
  - **Order:** by tip type, in `TIP_TYPES` order (`config/`, below), leaving out a tip type the run
    loads none of. A plan's tip types are always in `TIP_TYPES` (`setTipType` and plan files check
    them).

  For example, `START` tips BC230 on `[1, 2, 3, 4]` before stages 1 and 2 (with transfers), a tip
  change of BC1070 on `[1, 2]` before stage 3 (with transfers), BC230 on all eight probes before
  stage 4 (with transfers), and BC1070 on `[1]` before stage 5 (no transfers): `[{ tipType: "BC230",
  count: 12 }, { tipType: "BC1070", count: 2 }]`.

### Components and starting contents
- Components are added by name and color, renamed, recolored and removed. Renaming changes the name
  in every well too, and in every transfer table (section 3, "Transfer tables", "Components");
  removing takes the component out of every well (a well left empty is no longer listed) and out of
  every transfer table's `sources`. Renaming a component to its own name changes nothing.
- **Adding to wells adds**: a volume of a component added to wells goes on top of what each holds,
  like pipetting it in (Andy, 2026-10-25): 500 µL of Media plus 1000 µL of Media is 1500 µL; other
  components stay. The volume must be a number above 0. A well listed more than once gets the
  volume once.
- Emptying wells removes everything they hold at the start. The components stay in the list. A well
  that's already empty is left as it is.

### Constituents
A component's constituents (`docs/glossary.md`; ADR 0013) are set as a whole list, replacing what
it carried: `checkConstituents` (`concentrations.md`) checks the list's form, names, amounts and
units. A new component carries nothing, `[]`.

**One family per constituent name**, across the plan: the same name in different components is the
same thing, whose amounts add up in a well, and adding g/L to mM would need a molecular weight the
tool doesn't know. So a constituent whose unit's family (`familyOf`, `concentrations.md`) differs
from the family that name already has in **another** component is refused, naming the first
component in the plan's order (other than the one being set) that carries that name, and the unit
it carries it in.
Within the list being set, the first constituent with a name sets the family the plan must agree
with (names are unique in a list, so no two entries of one list share a name). Changing a
constituent's family where only this component has that name is fine, since the list replaces the
old one.

Renaming a component doesn't touch constituents, even one with the component's own name: a
component and a constituent are different things (ADR 0013). Removing a component removes its
constituents with it.

**Concentrations.** What a well carries after any number of operations: `concentrationsOf` gives
`wellConcentrations` (`concentrations.md`) of the well's volume fractions in a contents snapshot of
the plan (`contents-tracking.md`, `volumeFractionsOf`) and the plan's components. A tool makes the
snapshot (it already has one for the point it shows) and asks per well. The well is checked by the
snapshot alone (`end?.labware` and `end?.well` are passed to `volumeFractionsOf`, so an `end` that
isn't an object gets the snapshot's message for a labware of `undefined`); `deck.checkWell` isn't
used, since a well the snapshot has no record of is simply empty.

**Seeding densities** (2026-11-05; `concentrations.md`, "Cells"). On a labware whose type has a
growth area (`growthAreaOf`, `deck.md`), a well's cells are also given as a **seeding density**,
in cells/cm²: `seedingDensitiesOf` takes each entry of `concentrationsOf` in the cells' family
(`isCellFamily`) and gives `seedingDensity(entry.value, snapshot.totalVolumeOf(labware, well),
growthAreaOf(labware))`, as `{ name, value }`, in `concentrationsOf`'s order. On labware without a
growth area (`growthAreaOf` gives `null`) it gives `[]`, so its cells stay a cell density in
cells/mL, like any concentration. The well's volume is everything it holds, dead volume included,
since those cells settle too. It assumes every cell settles onto the bottom.
`end` is checked as `concentrationsOf` checks it, first; then `growthAreaOf(end.labware)`, called
even when the well carries no cells, so the result never depends on the well's contents to throw;
it throws the deck's message for a labware not on the deck (a well that reaches it has a labware that
is text, so the message is the deck's, e.g. `There's no labware "Bench" on the deck. …`).

### Osmolality
A component's **osmolality** (`docs/glossary.md`; ADR 0016) is its stock's measured osmolality, in
mOsm/kg, or `null` when it has none. It's a property of the whole component, set on its own,
separate from its constituents (Andy, 2026-11-05: osmolality isn't a constituent). A new component
has none, `null`; water is given `0` by the user like any other value, never automatically.

`setOsmolality` sets it, checked by `checkOsmolality` (`osmolality.md`): a finite number, 0 or
more, or `null` to remove it. There's no upper limit (`osmolality.md`, section 2: a concentrated
stock can be far above 300 mOsm/kg, and a limit would refuse some real stock). Setting the value
the component already has gives the same plan back, as an unchanged experiment name does.

Renaming a component keeps its osmolality; changing its color or constituents doesn't touch it;
removing a component removes it with the component.

**A well's osmolality.** At any point in the plan: `osmolalityOf` gives `wellOsmolality`
(`osmolality.md`) of the well's volume fractions in a contents snapshot of the plan
(`contents-tracking.md`, `volumeFractionsOf`) and the plan's components: `{ value, missing }`, an
estimate in mOsm/kg when every component the well holds has an osmolality, else `value` `null` and
the names of those that have none. A tool makes the snapshot and asks per well, and the well is
checked by the snapshot alone, exactly as for `concentrationsOf` (above).

### Stock tables
(Andy, 2026-11-05; roadmap, item 22 of v0.2.0.) A **stock table** (`docs/glossary.md`) is a table,
usually pasted from a spreadsheet, of components to add, one row each, with what each carries and its
osmolality. It isn't kept in the plan: adding one adds ordinary components, and the plan can be
written back out as one, to copy into another plan or a spreadsheet.

Its form is a transfer table's (section 3, "Transfer tables"): a list of rows, each a list of cell
texts, every row the same length, at least one row and one cell. Row 0 is the **header**; column 0
holds the **names**.

**Reading it** (`readStockTable(plan, table, colors)`). Each cell's text is trimmed before it's read.
A **fully blank column** after column 0 (its header and every cell blank) and a **fully blank row** after the header
(every cell blank) are ignored: no problem, nothing read, but still counted by their place.
- **Column 0** is always the names, even when it's fully blank (then every row with text has a
  blank name); its header isn't read (`Name`, `Stock`, anything, or blank).
- **An osmolality column**: a header that reads `Osmolality`, in any capitals, alone or followed by
  `(mOsm/kg)` (spaces allowed inside and before the brackets; `mOsm/kg` exactly, as written here),
  e.g. `Osmolality`, `osmolality (mOsm/kg)`. Optional. A second one is a problem.
- **A constituent column**: any other header, read as a constituent's **name** and **unit** in
  brackets at its end, `Hy-Soy (g/L)`: the text before the last `(`, trimmed, is the name; the text
  inside the brackets, trimmed, is the unit. The unit must be a unit of `CONCENTRATION_UNITS`
  exactly, capitals included, or a key of `UNIT_SPELLINGS` (below), read as that unit; nothing else
  (Andy, 2026-11-05: "keep it tight"). Problems: a blank header over a column with any text; no
  brackets at the end; a blank name (`(mM)`); a unit the tool doesn't know; a name already given by
  a column to its left (names compared as `checkConstituents` compares them: trimmed, exactly;
  only columns read as constituents count, so a column with a header problem, such as `Drug A (g)`,
  doesn't make a later `Drug A (mM)` a second column).
- **Each row after the header** is one **stock**: its name is its first cell. Problems: a blank name
  (in a row that isn't fully blank); a name a component in the plan already has (Andy, 2026-11-05: a
  paste never changes an existing component); a name a row above already has.
- **Each cell** under a constituent column is the **amount** that stock carries, in the column's
  unit; under the osmolality column, its osmolality in mOsm/kg. Commas are removed first
  (thousands separators, `1,500,000`, as transfer tables read amounts); what's left must match
  `/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/` (digits with at most one decimal point, `4.` included as
  transfer tables accept `190.`, optionally an exponent: `4`, `0.5`, `.5`, `4.`, `1.5e6`, `1e-7`; no
  sign before it), and `Number` of it must be finite (`1e400` is a problem at its cell). Blank means the stock doesn't carry that constituent, or has no osmolality (`null`). An
  amount of 0 also means it doesn't carry it (as a blank). An osmolality of 0 is a value (water).
  Anything else is a problem. A cell under an ignored, blank-header or problem header isn't read.
  Cells in a row whose name has a problem are still read (unlike a transfer table's rows), so all
  of a row's problems show at once.
- **Then the plan's rules**, row by row, top to bottom. A row is **tried** when its name cell and its
  own cells have no problem; problems in the header don't stop it (the columns under them just
  aren't read), so the caller can still show which color each row would take. Trying a row is: `addComponent` with its color (below),
  then `setConstituents` with its constituents (in column order), then `setOsmolality`, on the plan
  with every earlier tried row already added. A throw is a problem of the whole row, with that
  message (e.g. a constituent in a unit family that clashes with another component's,
  section 3, "Constituents").
- **Colors**: each tried row takes the first color of `colors` (a list of color texts, in order,
  given by the caller) that no component in the plan and no earlier **added** row has. A row whose
  try fails isn't added and takes no color, so the next tried row may take the same one. With none
  left, the row isn't tried and has a whole-row problem instead (as does each later row that would
  be tried).

It gives `{ stocks, problems }`:
- `stocks`: one per row after the header that isn't fully blank, in row order: `{ row, name, color,
  constituents, osmolality }`, `row` its index, `name` its trimmed first cell (possibly `""`),
  `constituents` a list of `{ name, amount, unit }` in column order (only the amounts above 0 that
  were read), `osmolality` a number or `null`, and `color` the color it takes, or `null` for a row
  that wasn't added (not tried, or its try failed) (so a caller can show which rows will be added).
- `problems`: `{ row, column, message }` each, `column` `null` for a whole-row problem, in reading
  order (the header row left to right, then each row: its name, then its cells left to right, then
  its whole-row problem); a row has at most one whole-row problem.

**Adding it** (`addStocks(plan, table, colors)`): the plan with every stock of `readStockTable(plan,
table, colors)` added, in row order, each as its try added it: one new plan, so a caller records it
as one edit and one Undo takes them all out. Throws the first problem's message if there are any
problems; then, if there are no stocks, `The stock table has no stocks to add. Give it at least one
row under the header.`

**Writing the plan out** (`stockTable(plan)`): the plan's components as a stock table, rows of text,
in the form `readStockTable` reads:
- The header: `Name`; then `Osmolality` if any component has one (not `null`); then one column per
  constituent name, in the order first met (components in the plan's order, each one's
  constituents in its order), headed `Name (unit)` in the unit that name is first met in.
- Then one row per component, in the plan's order: its name; its osmolality as `String(n)`, or blank
  for `null`, if there's an osmolality column; then, for each constituent column, its amount of that
  constituent **converted into the column's unit** (amount × its unit's `factor` ÷ the column unit's
  `factor`; the same family, since a name keeps one family across the plan), written as
  `String(Number(value.toPrecision(12)))` so a conversion's floating-point noise doesn't show
  (500 µM in a column in mM is `0.5`), or blank if it doesn't carry it.
- A plan without components gives `[["Name"]]`.

So a stock table written from a plan reads back, into a plan without those names, as the same
components: names, osmolalities, and constituents with the same amounts (perhaps in another unit of
the same family, by the conversion), with no problems, given enough colors. A name or cell holding
a tab or a line break can't travel as pasted text (`tableToText`, `pasted-table.md`, refuses it).

### Copied decks
(Andy, 2026-11-06; roadmap, item 23 of v0.2.0.) A **copied deck** (`docs/glossary.md`) is what every
well holds at one point of a plan, with the components' details and the plan's labels, as plain
data, so it can become another plan's starting contents: the end of one experiment becomes the
start of the next. It isn't kept in the plan.

```js
{
  format:        "biomek-tools copied deck",   // COPIED_DECK_FORMAT
  version:       1,                             // COPIED_DECK_VERSION
  point:         "At the end, after all stages",
  components:    [{ name: "Media", color: "#4e79a7", constituents: [], osmolality: 300 }, …],
  wells:         [{ labware: "Plate1", well: "A1", components: { Media: 180, "Drug A": 20 } }, …],
  wellLabels:    { Plate1: { A1: "Cond 1" } },
  labwareLabels: { Plate1: "Assay plate" },
}
```

**Copying** (`copyDeck(plan, snapshot, point)`): `snapshot` is a `ContentsSnapshot` of this plan at
the point being copied (the caller makes it, as for `concentrationsOf`); `point` is the caller's
non-blank text naming that point, kept so a paste can say where it came from. In this order:
1. `point` is checked (non-blank text).
2. **Refused** when the snapshot has a problem that isn't an overfill (a draw into the dead volume
   or an overdraw), since then what the wells hold isn't what the Biomek would leave. An overfill is
   copied as tracked (the volume that was put in; the tool can't know what spilled), as the deck
   shows it.
3. **Wells**: `snapshot.listContents()`, in its order, each `{ labware, well, components }` with its
   components exactly as the snapshot gives them (contents tracking already tidies arithmetic
   leftovers and keeps small real amounts, such as the tail of a serial dilution); a well whose
   components are `{}` isn't listed. A well's mixture stays its components (Andy, 2026-11-06: so
   concentrations and osmolality keep working from the original stocks).
4. **Components**: the plan's components that any listed well holds, in the plan's order, each
   `{ name, color, constituents, osmolality }` as the plan has it (Andy, 2026-11-06).
5. **Labels**: the plan's `wellLabels` and `labwareLabels`, all of them (Andy, 2026-11-06), since a
   label belongs to a place on the deck for the whole run, not to a point.

A point where no well holds anything gives `wells: []` and `components: []` (the caller says so).

**Pasting** (`pasteDeck(plan, copied, colors)`): the plan whose starting contents are the copied
deck's wells, with its components and labels added, as one new plan, so a caller records it as one
edit. `colors` is the list new components' colors come from, in order (as for stock tables).
Checked in this order, throwing the first problem's message and pasting none:
1. **The form** (section 5), in this order: an object whose `format` is `COPIED_DECK_FORMAT` (else
   not a copied deck); then, if `version` is a whole number above `COPIED_DECK_VERSION`, the
   newer-version message (before the properties are checked, so a newer copy with new properties
   gets it); then exactly the properties above, and `version` a whole number from 1 (else not a
   copied deck); then each part in property order, **shapes only** (its values are checked by the
   plan's own edits below, with their usual messages): `point` non-blank text; `components` a list
   of objects with exactly `name`, `color`, `constituents` and `osmolality`, no `name` twice;
   `wells` a list of objects with exactly `labware`, `well` and `components` (an object), no well
   twice, and every component name a well holds among `components`' names; `wellLabels` an object
   (not a list) whose values are objects of text; `labwareLabels` an object (not a list) whose
   values are text.
   Then `colors`, checked as stock tables check it (section 5, "`readStockTable`, `addStocks`:
   `colors` isn't a list of text"), with the same message.
2. **Start must be empty** (Andy, 2026-11-06): if any well holds something at the start (the plan's
   starting contents aren't `[]`), it's refused, so a deck is never pasted on top by accident (a
   deck pasted into its own plan would double every well). Components and labels already in the
   plan, and stages and transfers, don't count: only liquid at the start.
3. **Components**, in the copy's order. A component whose name **is already in the plan** must carry
   the same constituents (as `checkConstituents` gives them, compared as JSON, in order) and the
   same osmolality; it keeps the plan's color. Otherwise the paste is refused (Andy, 2026-11-06: a
   stock is never changed behind the user's back). A **new** component is added (`addComponent`,
   then `setConstituents`, then `setOsmolality`) with its **copied color** if no component in the
   plan has it; the others, in order, take the first color of `colors` that no component in the
   plan has and that **no copied component carries**, so a later component's own color isn't taken
   by an earlier one; with none left, refused.
4. **Wells**, in the copy's order, each component's volume added to the empty start (`addToWells`),
   so its messages apply (a labware or well not on the deck, a volume not above 0). An overfill
   this gives isn't refused; it's shown like any other.
5. **Well labels**, labware by labware and well by well in the copy's order: a well with **no label
   of its own** (`wellLabelOf` gives `null`) gets the copy's (`setWellLabel`, so its checks
   apply); a well whose own label equals the copy's is left alone; a well with a **different** own
   label is refused.
6. **Labware labels**, in the copy's order: a labware with **no label of its own** (no entry in
   `labwareLabels`; `labelOf` falling back to the name doesn't count) gets the copy's (`setLabel`,
   so its checks apply, including a label another labware has); one whose own label equals the
   copy's is left alone; one with a **different** own label is refused.

Plan files don't change: a pasted deck is ordinary starting contents, components and labels.

### Contents problems
`contents-tracking` reports each transfer that asks a well for more than its usable volume (a
`"dead-volume"` or `"overdraw"` problem) and each transfer that fills a well over its capacity (an
`"overfill"`; `contents-tracking.md`). A stage **has a contents problem** if any of its transfers
has one of any kind (but see "Not in version 1"). A well that starts over its capacity is a problem
of the starting contents, not of any stage. The glossary's "overdraw" keeps its everyday meaning,
a transfer asking for more than it can get; in contents tracking's terms that is a
`"dead-volume"` or `"overdraw"` problem.

### Labware
- The labware a plan **uses** are those in its starting contents, in any transfer, or with a well
  label (Andy, 2026-11-01, to confirm: so a plate whose wells are only named is brought out), in the deck's
  order.
- A labware's label is text; spaces at the ends are removed, and a blank label, or one equal to the
  labware's name, goes back to the name.
- **No two labware have the same label** (Andy, 2026-10-26), so the page never shows two labware by
  one name. A labware without a label counts as labeled by its name, so a plate can't be
  labeled "Deep" while another labware called Deep has no label.
- **Setting all the labels at once** (`setLabels`) replaces the whole table, and checks it as a
  whole: whether two labware share a label is judged on the new table, not one label at a time. So
  swapping two labels, or labeling Deep "D1" and Plate "Deep", works in one step. It's **strict**:
  it refuses what `setLabel` would tidy (spaces at the ends, a blank label, a label equal to its own
  labware's name), because it's for a table already in the plan's own form, such as one read from a
  plan file (`plan-file.md`), not for what someone types.

### Well labels
(Andy, 2026-11-01, from the randomizer preview: labeling the wells that hold each condition makes
a plate's wells easy to recognize.)
- **Labeling a well** (`setWellLabel`): the label's spaces at the ends are removed; a label that's
  blank after that removes the well's label. Any text is a label, and two wells may share one, so
  nothing else is checked. Giving a well the label it already has, or removing a label it doesn't
  have, gives back the same plan, as `setExperimentName` does, so a caller can tell nothing
  changed.
- **Setting all the well labels at once** (`setWellLabels`) replaces the whole table, and is
  **strict**, as `setLabels` is: it refuses what `setWellLabel` would tidy (spaces at the ends, a
  blank label), and a labware listed with no wells, because it's for a table already in the plan's
  own form, such as one read from a plan file.

### Randomizations
(Andy, 2026-10-31 and 2026-11-01; ADR 0012.) A **randomization** (`docs/glossary.md`) spreads
replicates of several **sources** over a set of **wells to fill**, at random, and makes one stage
per source moving them. It's part of the plan, so it's undone and saved like any edit. Each is:

```js
{
  id:        "r1",                 // "r" and one more than the largest number in use (addRandomization)
  name:      "HySoy_dose",         // unique in the plan, capitals aside (below); Randomization1 … when added
  beforeId:  "4",                  // where it sits while it has no stages (below)
  sources:   [{ labware: "Deep", well: "A1", replicates: 4, filler: false, sharesTips: false }, …],
  fill:      [{ labware: "Plate1", well: "B2" }, …],
  seed:      37,                   // or null
  volume:    50,                   // µL per transfer, or null
  settings:  { /* a stage's five settings */ },    // its first run's; null once it has stages
  tipType:   "BC230",                             // its first run's; null once it has stages
  probes:    [1, 2, 3, 4],                        // its first run's; null once it has stages
  stages:    [{ labware: "Deep", well: "A1", stage: "5" }, …],   // what its last run made
}
```

- **`name`** (Andy, 2026-11-08): what the user calls it, naming its well map (`well-maps.md`). It
  follows **the experiment name's rule** (`checkNameRule`, `file-writer.md`, with the words
  `{ subject: "A randomization's name", example: "HySoy_dose", blank: 'Type a name for the
  randomization, such as "HySoy_dose".' }`: letters, digits, hyphens and underscores, 1 to 40
  characters; Andy, 2026-11-08, so the well map's file is named exactly what's typed), and **no two
  randomizations of a plan share a name, ignoring capitals** (`HySoy_dose` and `hysoy_dose` count as
  the same: their well maps' files would be one file to Windows; 2026-11-08). A new one is named **`Randomization` and the
  smallest whole number from 1 up that no randomization of the plan has**, e.g. `Randomization1`,
  then `Randomization2`; with `Randomization1` renamed `HySoy_dose`, the next new one is
  `Randomization1` again ("no randomization has it" ignoring capitals, as above). It changes only
  through `renameRandomization`, which never needs a run: a name changes no stage or transfer, so it
  never makes a randomization out of date.
  - **It isn't one of `setRandomization`'s changes**: `setRandomization` can't rename (its "changes
    must be an object of …" message is unchanged), and copied items don't hold it, so their format
    stays version 5. In code, `name` joins the list of a randomization's stored properties (after
    `id`) but not the list of `setRandomization`'s changes.
  - **Property order:** every randomization built (by `addRandomization`, `setRandomizations` and
    pasting) has `name` right after `id`, as above, since plan files write randomizations as stored.
- **`sources`**: wells on the deck, each once, in the order given. `replicates` is a whole number of
  at least 1, or `null` (not given yet). Any number of sources may be **filler wells** (`filler:
  true`), each with `replicates` always `null`; together they're the **filler**, which fills the
  wells the replicates leave over, drawing from the filler wells in their order in `sources` (Andy,
  2026-11-02: one well can't always hold enough filler). Any well may be
  a source, whatever it holds (Andy, 2026-11-01: never guessed from contents); one that holds
  nothing at that point just makes overdraws. **`sharesTips`** is `true` or `false`: whether the
  source's stage shares the tips of the source just before it in `sources` (below, "Sharing tips");
  always `false` for the first source.
- **`fill`**: the wells to fill, on any labware, each once, none of them a source, kept in the
  deck's order of labware and each labware's grid order (`wellNames()`), whatever order they were
  given in, so the same wells always form the same pool.
- **`seed`**: a whole number from 1 to 999,999, or `null`. **`volume`**: a number above 0, or
  `null`.
- **`settings`**, **`tipType`** and **`probes`**: **what its first run gives**, only while it has no
  stages, and `null` (all three) once it has (Andy, 2026-11-05, item 20: one source of truth; until
  then they were the settings and tips every run gave every stage). While it has no stages:
  `settings` are the settings every stage its first run makes gets (`stage-list.md`; the mixing
  rule of section 3 applies; they're a transfer stage's, `mixType` `null`), and `tipType` and
  `probes` the tips each of its source groups loads (as `setTipType` and `setTipProbes` check them;
  `probes` stored smallest first). Once it has stages, **its stages' own settings and their tip
  changes are its settings and tips**, and nothing else holds a copy: a caller shows them from the
  stages (e.g. the value they share, or that they differ) and changes them on the stages, one at a
  time (`changeStageSettings`, `setStageMix`, `setTipType`, `setTipProbes`) or all at once on a run
  (`runRandomization`'s `forAll`, below). A run always leaves it with stages (a source taking
  replicates always gets wells: more replicates than wells is a problem), and only a run gives it
  stages, so the three are `null` exactly when `stages` isn't empty.
- **`stages`**: the stages it **owns**, one per source its last run gave a stage, in stage order,
  each with its source's well. Only running and removing change it, so a source taken out of
  `sources` keeps its stage here until the next run removes it.

**Where it sits.** Once it owns stages, it sits where they are: they're consecutive in the stage
order, its first stage starts a tip group, and so does the stage just after its last (if any), so
**no stage outside it shares a tip group with its stages** (Andy, 2026-11-05: its stages may share
tips with each other, as its sources say, "Sharing tips" below; before then each was the only stage
of its tip group). Until then, it sits just before stage
`beforeId` (or last, for `null`). Several randomizations sitting at one place are in the order of
`randomizations`. `beforeId` is always the first stage of a tip group, a randomization's first
stage, or `null`, and never a stage another randomization owns other than its first:
- `addRandomization` refuses any other `beforeId`;
- `removeStage`, removing the stage a randomization sits before, moves it to the next stage in the
  stage order (or `null`), giving that stage a tip change loading the tips in use there if it isn't
  the first of a tip group (the tool adds tips where a randomization needs them);
- `placeRandomization(plan, id, beforeId)` moves one that hasn't run (for a caller adding a stage
  just below it, so it stays above the new stage);
- each run sets `beforeId` to the stage just after its last stage (or `null`), and every edit keeps
  it so while it has stages, so it's ready if a later run has no stages (from the build, 2026-11-01:
  otherwise a plan could be saved that its file can't open);
- `addStage` with `takeTips` before the stage a randomization without stages sits before moves the
  randomization onto the new stage, which now starts the tip group;
- on a first run, randomizations without stages sitting at the same place and earlier in
  `randomizations` move onto its first stage, so they stay above it.

**It owns its stages** (Andy, 2026-11-01): their transfers, names and places are changed only
through it, so they always match what it last ran with. `randomizationOf(plan, stageId)` says which
randomization owns a stage. **Their pipetting settings and tips are theirs to edit** (Andy,
2026-11-05, item 20): `changeStageSettings` and `setStageMix` on an owned stage, and `setTipType`
and `setTipProbes` on an owned stage's tip change (or `START`'s, when its first stage is the plan's
first), work as on any stage; a run keeps what they set (below, "Running"). **Every other edit of
them is refused, in the logic** (2026-11-05, item 20, as for transfer tables: until then only the
page kept them, and a plan that lost a run randomization's stages couldn't be saved and opened
again, since its settings are `null`):
- `addTransfer`, `addTransfers`, `changeVolume`, `changeStageVolumes`, `removeTransfer` on an owned stage;
- `renameStage` of an owned stage (it's named after its source);
- `removeStage` of an owned stage;
- `removeTipChange` of an owned stage's tip change (whether its stages share tips is its sources'
  `sharesTips`), and, as before, of the stage just after its last stage;
- `addTipChange` before an owned stage (splitting one of its source groups);
- `addStage`, `addMixStep` (with or without `takeTips`), `addStageWithNewTips`,
  `addMixStepWithNewTips`, `addRandomization`, `placeRandomization` and `addTransferTable` with a
  `beforeId` that is an owned stage other than its first, and `addStage` and `addMixStep` with
  `takeTips` before its first stage (the new stage would take its first group's tips);
- `addStage` and `addMixStep` without `takeTips` whose new stage would land just after its last
  stage, joining its last tip group (a `beforeId` that's the stage just after its last stage, or
  `null` when its last stage is the plan's last); `addStageWithNewTips` and
  `addMixStepWithNewTips` there are allowed;
- `moveItems` as before (section 3, "Moving and copying").

`addStage` and `addMixStep` without `takeTips` before its first stage when that's the plan's first
stage are allowed: the new stage becomes the first, on the `START` tips, and the randomization's
first stage gets a tip change of its own loading the tips it had, as `addStageWithNewTips` gives.
**The refusals are for calls from outside**: a randomization's own edits (`runRandomization`,
`removeRandomization`, `moveItems`, `pasteItems`, `moveWell`) change its stages through internal
helpers that skip them but keep every other rule of the edit they stand for (the stage rule, the
tip rules, and `removeStage`'s rules for randomizations). Two rules keep its stages off the tips of
stages outside it whatever else is edited:
- `removeTipChange` refuses the tip change of the stage just after a randomization's last stage:
  `This tip change keeps stage 7, “Media”, off the randomization's tips. A randomization never
  shares tips with other stages.` (Until 2026-11-05 it ended `A randomization never shares tips.`;
  its stages may now share tips with each other, so the message says with whom.)
- `removeStage`, removing the stage just after a randomization's last stage, gives the next stage
  a tip change loading the tips the removed one used, if it has none.
- `removeTipChange` also refuses the tip change of a stage a randomization without stages sits
  before: `A randomization sits before stage 2, “Top up”, between tip groups, so these tips can't
  be removed.`

**Sharing tips** (Andy, 2026-11-05, from a preview he approved; ADR 0018). A randomization is a
point of heavy tip use, and related sources, such as one drug at rising concentrations run lowest
first, can safely share tips. So each source says whether its stage **shares the tips** of the
source just before it in `sources` (`sharesTips`): sources choose only *whether* new tips come
before them. Which tips each source group loads is its first stage's tip change (since 2026-11-05,
item 20; until then one `tipType` and `probes` for the whole randomization). The rules:
- **Source groups** (`docs/glossary.md`): the sources split into groups that share tips: a group
  starts at each source with `sharesTips` `false` and holds the sources just after it with
  `sharesTips` `true`. `sourceGroups(sources)` gives them, as lists of indexes into `sources`, e.g.
  `[[0, 1, 2], [3], [4, 5]]`.
- **The first source never shares tips** (`sharesTips` is always `false` for it), so a
  randomization still never shares tips with a stage outside it (Andy, 2026-11-01, kept). A new
  source, from any caller, starts with `false` (new tips of its own), so every source starts in a
  group of its own, as before this change.
- **A run's tips**: the stages of one source group share one set of tips (the group's first stage
  that the run makes starts new tips, the others have no tip change); which tips each group loads is step 7 of
  "Running", below. A source that gets no stage
  (on an exact fit, the filler) leaves its group as it is: the group's other stages still share.
- **The filler's stage**, one for all filler wells (step 3 of "Running"), is in the source group of
  the **first filler well**, and sits at its place; the other filler wells' `sharesTips` matter only
  for where groups start, as any source's do.
- **Order matters**: the pool numbers sources by their place in `sources` (step 1 of "Running"),
  so reordering sources changes the random layout even with the same seed (Andy accepted this,
  2026-11-05), and the run puts every stage in the sources' order, existing stages included (step 6).
- **Editing a list of sources** by the container rule (ADR 0014; glossary "Container rule"), with
  source groups as the containers and sources as what goes inside them. These functions work on
  any list of objects that each have a `sharesTips` of `true` or `false` (other properties are
  kept as they are), so a caller can edit its own unsaved copy of a randomization's sources and
  then save it with `setRandomization`. Each returns a new list; an entry whose `sharesTips`
  doesn't change is the same object, and one that changes is a shallow copy with only `sharesTips`
  changed.
  - **`setSourceSharesTips(sources, index, shares)`**: source `index` shares the tips before it
    (`true`: it joins the group above, with any sources sharing its tips after it) or starts new
    tips (`false`: it splits its group there). Setting the first source to `true` is refused. An
    unchanged value gives back the same list.
  - **`moveSource(sources, from, place)`**: the source at `from` moved to `place`, a place in the
    list's source groups (before the move), one of:
    - `{ kind: "between", index }`: between groups, just before group `index` (`0` above the first;
      the number of groups, below the last). The source becomes a group of its own: `sharesTips`
      `false`.
    - `{ kind: "inGroup", index, position }`: inside group `index`, just before its source at
      `position` (`0` at its top; the group's length, at its bottom). The source shares that
      group's tips (`true`), unless it lands **at the top** of the group (no source of the group
      that stays comes before it): then it starts the group (`false`) and the source that was the
      group's first now shares its tips (`true`), so the group keeps one set of tips whichever
      source is first.
    - **Taking it out** first: if the moved source starts a group (`false`, or the first source)
      and the source just after it shares its tips, that source now starts the group (`false`): a
      group a source leaves keeps its tips.
    - A place may point at the moved source itself, as `moveItems`' places may: inside a group, it
      means just before the first source of that group, at `position` or after it, that isn't the
      moved one, or the group's end; between groups, just before the first source, at the start of
      group `index` or after it, that isn't the moved one, or the list's end. Moving a group's only
      source to a place in its own group leaves it a group of its own.
    - After the move the first source's `sharesTips` is `false` (so a source moved to the very top
      starts new tips, and the old first shares them only if it was dropped inside group 0).
    - If the result has every entry in the same place with the same `sharesTips`, the **same list**
      is given back, so a caller can tell nothing moved.
    - E.g. sources A, B, C, D with groups `[[0, 1], [2, 3]]` (A and B share; C and D share): moving
      D (`3`) to `{ kind: "inGroup", index: 0, position: 1 }` gives A, D, B, C with D and B sharing
      A's tips and C alone; moving A (`0`) to `{ kind: "between", index: 2 }` gives B, C, D, A,
      groups `[[0], [1, 2], [3]]` (B now starts A's old group); moving C (`2`) to `{ kind:
      "inGroup", index: 0, position: 0 }` gives C, A, B, D: C starts the group, A and B share its
      tips, and D, left alone, starts new tips.
  - **`removeSources(sources, indexes)`**: the sources at `indexes` (each once; any order) taken
    out; each group they leave keeps its tips: the first source left of a group whose first was
    taken out starts it (`false`). After it the first source's `sharesTips` is `false`.
    `removeSources(sources, [])` gives back the same list (only if its first source's `sharesTips`
    is already `false`; see the next point).
  - **The first source is always made `false`** by `setSourceSharesTips`, `moveSource` and
    `removeSources`, so their result never holds a first source sharing tips, even when the list
    given did (a caller's list may; `sourceGroups` reads such a first source as starting a group
    anyway). **A result that differs from the list given only by that is a change**: a new list,
    its first entry a shallow copy with `sharesTips` `false`, not the same list. (Decided in the
    hands-off workflow, 2026-11-05: "the same list" means "nothing differs", so a caller saving
    the result with `setRandomization`, which refuses a first source sharing tips, always gets a
    list it accepts; the other choice would hand back a list `setRandomization` refuses.) E.g.
    `setSourceSharesTips(list, 2, true)` on a list whose first source holds `true` and whose source
    2 already shares gives a new list whose first source holds `false`.
  - Adding a source is the caller's: it appends `{ …, sharesTips: false }` (new tips of its own).

**Where a new randomization's settings come from** (2026-11-05, item 20): `addRandomization`
gives it, for its first run, the settings of the **nearest transfer stage** to its place, as
`addStage` copies them (section 3, "Stages": the nearest before it in the stage order, else the
nearest after it, else `defaultSettings()`), and the tips **in use just before its place** (the tip
type and probes of the tip group of the stage just before `beforeId` in the stage order, or of the
plan's last stage for `null`, or `START`'s when `beforeId` is the first stage). So a mix step just
before the place is passed over, as `addStage` passes it over.

**Running** (`runRandomization(plan, id, forAll)`), when it has no problems (below), as one edit.
Whether it's a **first run** (no `stages` before it) is noted first, with, for a later run, its
stages before the run, their settings and the tips each one's tip group loaded.
1. **The pool** (`random-pool.md`): an item per source, keyed `"source 1"`, `"source 2"` … by its
   place in `sources`, with its replicates, except that the filler wells are one item, keyed by the
   **first filler well**'s place, the others left out; the filler's key (the first filler well's),
   or `null`; the wells to fill, keyed `"well 1"`, `"well 2"` … by their place in `fill`; the seed.
   `assignPool` gives each well to fill its source, or the filler. (So the pool, and the shuffle,
   are the same however many filler wells there are.)
1a. **The filler's shares** (`fillerShares`, below): the wells given to the filler, taken in
   `fill`'s order, go to the filler wells in their order in `sources`: the first takes as many as
   its share, the next the next ones, and so on.
2. **The place**: the stage just after its last owned stage, or, with none, `beforeId` (`null`:
   last). Noted before anything changes.
3. **New stages first**: each source that gets wells but has no stage in `stages` gets one (the
   filler may get none, on an exact fit: then it gets no stage, as decided for one filler).
   **The filler has one stage for all its filler wells** (Andy, 2026-11-02: the liquid is the same,
   so one set of tips). The filler **gets wells** when its shares add up to more than 0, whatever
   the first filler well's own share. **Its stage** is the first entry in `stages`, in stage order,
   that names any of its current filler wells; it's kept (same stage ID and tips), and the run
   re-keys its entry to the first filler well. With none, a new one is made, its entry naming the
   first filler well. Every other entry naming a filler well is removed with its stage in step 4.
   An entry naming a well that's now a source taking replicates is that source's stage, as for any
   source. So the other filler wells have no entry. Each new stage is added with
   `addStageWithNewTips` (section 3, "Tip changes and tip groups") before the place, in `sources`'
   order, **named** as its source is (below). So every new stage has new tips for now (step 7 takes
   away those its source group shares), and the stage after keeps the tips it had. **A new stage's
   settings** (Andy, 2026-11-05, item 20), as `changeStageSettings`: on a first run, the
   randomization's `settings`. On a later run, the first of these that applies:
   - **the filler's new stage**, when this run removes stages (step 4): the settings of the last of
     the stages it removes, in stage order before the run (normally the old filler stage, as the
     filler wells are usually the last sources);
   - the settings of the **nearest stage the randomization keeps** (one it had before the run and
     this run doesn't remove) whose source comes before the new stage's source in `sources` (the
     filler's stage at its first filler well's place), else the nearest whose source comes after it;
   - when it keeps none of its stages (every source replaced): the settings of its **old first
     stage** (the first of its stages before the run).
   So a new stage takes its settings from the randomization's own stages, never from a stage
   outside it. (`addStageWithNewTips` copies the nearest transfer stage, which may be outside the
   randomization; this replaces it.)
4. **Then old stages go**: each stage in `stages` whose source is no longer in `sources`, or now
   gets no wells (for the filler's stage: the filler as a whole gets none), and each other entry
   naming a filler well (step 3), is removed (`removeStage`). (New stages come first, so a run never
   tries to remove a plan's only stage.)
5. **Each source's stage**: its transfers replaced by one transfer of `volume` from the source to
   each of its wells, in `fill`'s order (the filler's stage: from the filler well each well was
   shared to, in `fill`'s order). **Its settings aren't changed** (Andy, 2026-11-05, item 20: until
   then every run set them to `settings`): a kept stage keeps its own, a new one has step 3's. (Its
   tips are set in step 7.) It's **named** as its source is now: `sourceName` of its source, and for the filler's
   stage, of the first filler well that holds something just before the randomization (its label,
   if it has one, counts as for any source), or of the first filler well if none holds anything.
   So a run renames a stage whose source holds something else since the last run (Andy,
   2026-11-03). Contents just before the randomization are replayed once per run, not once per
   source.
6. **Stages in the sources' order** (Andy, 2026-11-05; before this, a run left the stages it had
   already made where they were, so reordering sources didn't reorder stages): the randomization's
   stages are put in the order of their sources in `sources` (the filler's stage at the first
   filler well's place), consecutive, starting where its first stage now is in the stage order.
   Only the randomization's own stages move; every other stage keeps its place. A randomization
   without stages that sat before one of this randomization's stages now sits before its new
   first stage, so it stays above it (section 3, "Where it sits"). Each stage keeps
   its ID, name, settings and transfers; the operation list is rebuilt in the new stage order as a
   move rebuilds it (section 3, "Moving and copying", "The operation list after a move"), or left
   as it is if its blocks already follow it.
7. **Tips, by source group**: for each source group (above, "Sharing tips") that has stages, its
   first stage in stage order **starts the group's tips** (its own tip change, added if it has
   none; or, if it's now the plan's first stage, `START`'s, and a tip change keyed by it is taken
   out, since none is ever keyed by the first stage), and every other stage of the group has **no
   tip change** (one it had is taken out), so it shares those tips. **Which tips** (Andy,
   2026-11-05, item 20), taking the groups in `sources`' order: on a first run, the randomization's
   `tipType` and `probes`. On a later run, the first of these that applies:
   - **a group with a stage the randomization keeps**: the tips the tip group of its first such
     stage (in stage order before the run) loaded before the run, whether or not that stage
     started its tip group; so a group whose first source was taken out (A1 and A2 sharing, A1
     removed) keeps the tips it had;
   - **a group with only new stages**, whose first stage took its settings from a stage this run
     removes (step 3: the filler's new stage, or every source replaced): the tips that removed
     stage's tip group loaded;
   - otherwise the tips of the source group before it in `sources` (as just worked out), else of
     the nearest group after it that has a stage the randomization keeps.
   So a group keeps the tips set on it, and a new group starts like its neighbor. The stage just
   after the randomization's last stage, if any, keeps its own tip change (step 3 gives it one when
   a new stage goes before it, and a run never takes it away). So no stage outside the
   randomization shares its tips, and nothing about tip changes outside it changes.
8. `stages` lists them in stage order, and `beforeId` is set (above).
9. **All at once** (`forAll`; Andy, 2026-11-05, item 20: "otherwise you'd need to set dozens of
   settings manually"): an object (default `{}`) giving any of `sourceMode`, `sourceMixes`,
   `destinationMode`, `destinationMixes` (a pipetting mode's name for that end, `modesFor`; whether
   that end mixes, `true` or `false`), `tipType` (in `TIP_TYPES`) and `probes` (as `setTipProbes`
   takes them). Each one given is applied to **every** stage the randomization now owns (the four
   settings) or **every** tip change starting one of its source groups (`tipType`, `probes`; for a
   group whose first stage is the plan's first, `START`'s tip change); each one left out leaves
   every stage or tip change as it is. For an end, on each stage: the mode is `forAll`'s if given,
   else the stage's own; whether it mixes is `forAll`'s if given, else the stage's own, except that
   when a mode is given at either end and, with the modes the stage then has, that end can't mix
   (`canMix`: the source's ability to mix depends on the destination's mode, through its pair), and
   no mixing is given for it, that end's mixing turns off (as a stage's box does); its mix is the
   stage's own if it already mixed, else `DEFAULT_MIX`, or `null` when it doesn't mix. The stage's
   settings store the modes' names (section 3, "Pipetting modes"). **Refused, changing nothing**
   (the whole run): mixing turned on (`true`) at an end that, on any stage, can't mix with the modes
   that stage then has (2026-12-28: every end is a mode now, so the refusals of 2026-11-05 about an
   end that isn't one are gone). Stages are checked in stage order; the first is reported
   (section 5). (A caller showing "the value they share, or that they differ" passes only the
   values the user chose.)
10. `settings`, `tipType` and `probes` are set to `null` (above: the stages hold them now).

**Its stages' shared values** (`randomizationStageValues(plan, id)`; 2026-11-05, item 20, for a
caller showing its settings): `{ sourceMode, sourceMixes, destinationMode, destinationMixes,
tipType, probeCount }`. Once it has stages, each is the value **every one** of its stages (for the
modes and mixing: `modeOf` and whether the end's mix isn't `null`) or every tip change starting one
of its source groups (for `tipType` and `probeCount`, the number of probes; `START`'s for a group
whose first stage is the plan's first) shares, or `null` when they differ. With no stages, they're
its own `settings`', `tipType` and number of `probes`. E.g.
three stages aspirating Medium, Medium and Slow, each dispensing Fast without mixing, on BC230 4
probes: `{ sourceMode: null, sourceMixes: false, destinationMode: "Fast", destinationMixes: false,
tipType: "BC230", probeCount: 4 }`. Throws if there's no randomization `id`.

So a run with every source starting new tips (`sharesTips` `false` everywhere, as every
randomization had before 2026-11-05) gives exactly what it gave before: each stage the only stage
of its tip group.

**The filler's shares** (`fillerShares(plan, id)`): how many of the filler's wells each filler well
fills, as `[{ index, count }]`, one per filler well in `sources`' order (`index` its place in
`sources`, from 0). The filler's wells number the pool's spare wells (`random-pool`'s
`spareWellCount`). Every filler well but the last takes as many whole transfers of `volume` as fit
in its **usable volume** (contents tracking's `usableVolumeOf`: what it holds above its labware
type's dead volume) just before the randomization (as `sourceName` replays it), or the wells still
left if fewer; the last takes all the wells still left, and may draw into its dead volume or be
overdrawn (a contents problem, as any other). A transfer is never split between two wells, so a
filler well may be left with a little more than its dead volume (Andy, 2026-11-02). A well's fit is
`floor((usable + 0.000001) / volume)`, the 0.000001 µL being contents tracking's allowance for
arithmetic leftovers ("Tiny amounts"), so a usable volume of exactly `n` transfers gives `n`. E.g.
three filler wells each 750 µL above their dead volume, 100 µL transfers and 18 wells for the
filler: `7`, `7` and `4`. `[]` if it has no filler wells; `null` if `volume` is `null`, or a
source's replicates aren't known yet (`spareWellCount` gives `null`). When `spareWellCount` gives
`0` (an exact fit, or more replicates than wells to fill), every share is `0`; with only filler
wells, every well to fill is spare. Throws if there's no randomization `id`.

With the same sources (in the same order), replicates, filler, wells to fill and seed, a run gives
every well the same source as before, so running again only applies changed tip sharing, volume or
`forAll` (each stage keeping its own settings and each group its tips otherwise); a new seed, or sources in a new order, shuffles again (Andy, 2026-11-01 and
2026-11-05). Changing only `sharesTips` changes no well's source.

**Out of date** (`isRandomizationOutOfDate(plan, id)`; Andy, 2026-11-02 and 2026-11-03). A
randomization's stages are what its last run made; other edits never rerun it. A run's result
depends on its own values and, through the filler's shares, on what the filler wells hold, and a
stage's name on what its source holds, so an edit elsewhere can leave its stages different from
what a run would make now. A randomization is **out of date** when it has run (its `stages` isn't
empty) and either it now has problems (checked first: a run would refuse), or running it now (on a
copy, thrown away) would give different stages: a different number of stages, or, for any of its
stages in order, a different source well, name, list of transfers (each one's source,
destination and volume, in order), or **whether it starts new tips** (has a tip change of its own,
or is the plan's first stage; Andy, 2026-11-05, shared tips: so stored sharing that its stages
don't follow, such as from `setRandomization` without a run, reads as out of date). Stage IDs
aren't compared, since a run may make them fresh. **Settings and tips aren't compared** (2026-11-05,
item 20): they're the stages' own, so changing them never makes it out of date, and the trial run
has no `forAll`. (Since stages are compared in stage order and a
run puts them in the sources' order, sources reordered without a run also read as out of date.)
**Plans saved before this change whose stages aren't in their sources' order** (plan files
versions 6 to 9, and copied items versions 1 and 2): before 2026-11-05 a run left stages it had
already made where they were and put new ones just before the place, so a randomization's stage
order could differ from its sources' order, e.g. a first filler well unmarked so it takes
replicates (its old filler stage stays first, as its own, and the new filler stage comes after the
other sources'), or a filler toggled on a row above sources that already had stages. Such a
randomization now **opens out of date** (a trial run puts its stages in the sources' order, so its
stages in order name different source wells), and **Update reorders its stages**, which changes
the order of their rows and Transfer From File files in the Biomek files (the same transfers, in
the sources' order). Nothing reorders them without Update.
One that hasn't run is never out of date. Throws if there's no randomization `id`. (A plan saved
before names were compared, whose sources' contents changed after a run, opens out of date; one
Update clears it.) A tool shows it and lets the user run it again; nothing
reruns it by itself (Andy: it could rearrange a plate already checked).

**Sets of new tips a run makes** (`tipSetsToMake(plan, id)`, for a caller describing a run before
it's made): the number of tip groups among the stages a trial run (as "Out of date" makes one, on a
copy, thrown away) gives the randomization: the source groups that get at least one stage. E.g.
A1, A2 and A3 sharing and the filler on new tips: `2`; every source on new tips: the number of
stages. `null` while it can't run (it has problems). Throws if there's no randomization `id`. (A
count of `sourceGroups` alone would be wrong where a source gets no stage, such as a filler on an
exact fit that starts a group of its own.)

**A source's name** (`sourceName`; for a new stage, and for the caller to show): its well label if
it has one (section 3, "Well labels"); otherwise the component it holds most of just before the
randomization (contents tracking's `replay` over the operations of the stages with transfers before
its place in the stage order), the first in the well's component order on a tie, followed by ` +N`
when it holds N other components too, e.g. `Drug A +2`; otherwise, if it holds nothing then, its
labware's label and well name, e.g. `Deep A1`.

**Problems** (`randomizationProblems`), each a short message (they're the pool's problems, plus the
designer's own, in the designer's words), in this order:

| Problem | Message |
|---|---|
| no sources | `Pick at least one source.` |
| no wells to fill | `Pick the wells to fill.` |
| only the filler | `Add a source that isn't the filler.` |
| a source's replicates are `null` | `Drug A needs a number of replicates.` (the source's name) |
| too many replicates | `64 replicates, but only 60 wells to fill.` (`1 well to fill` for one) |
| wells left over, no filler | `12 wells left over: make a source the filler, or unpick them.` (`1 well`) |
| no seed | `Type a seed.` |
| no volume | `Set the volume.` |
| two filler wells holding something hold different liquids (different components, or a component's share of the well differing by more than 0.000001, just before the randomization; filler wells holding nothing are left out; since 2026-11-11 judged by `holdSameContents`, section 3, "Mixing boxes", one function for both rules, with the same result) | `The filler wells hold different liquids.` (Andy, 2026-11-02: they share a stage and tips) |

With no sources, or no wells to fill, the pool's problems (replicates, too many, left over) aren't
listed, since they'd only follow from that one.

**Removing** (`removeRandomization`) takes out the randomization and every stage it owns, as one
edit (Andy, 2026-11-01). Tip changes its runs added elsewhere (on the stage after it) stay: the
tool never takes tips away or joins tip groups by itself.

### Transfer tables
(Andy, 2026-11-05; roadmap, item 19 of v0.2.0; ADR 0019.) A **transfer table** (`docs/glossary.md`)
is a table, usually pasted from a spreadsheet, saying how many µL of each component go into each
labeled well, kept in the plan as one unit that **owns** one stage per component. It's part of the
plan, so it's undone and saved like any edit. Each is:

```js
{
  id:      "t1",          // "t" and one more than the largest number in use (addTransferTable)
  table:   [["Dest Well Label", "Media", "Drug A"],
            ["Control",         "190",   ""],
            ["A low",           "190",   "2"]],
  sources: { Media: [{ labware: "Res1", well: "1" }, { labware: "Res1", well: "2" }],
             "Drug A": [{ labware: "Deep1", well: "A1" }] },
  stages:  [{ component: "Media", stage: "5" }, { component: "Drug A", stage: "6" }],
}
```

- **`table`**: the grid as text, a list of rows, each a list of cell texts, kept exactly as given
  (spaces included), so the caller can show it as the user left it. At least two rows, every row
  the same length, at least two cells. Row 0 is the **header**; column 0 holds the **well labels**.
- **`sources`**: for each column's **name** (below), the wells its column draws from, **in order**:
  a non-empty list of wells on the deck, each once. Its keys are names: any text that isn't blank,
  in any order (since 2026-11-06, item 24: a name is a component's or a well label, so a key isn't
  checked against the plan's components); a key whose column isn't in the table is kept and unused
  (so a column deleted and brought back keeps its wells).
- **`stages`**: the stages it owns, one per column with an amount, **in column order**, each with
  its column's name in `component` (the property keeps its name from when a name was always a
  component; item 24, 2026-11-06). Only adding, updating and removing change it (and
  `renameComponent`, below).
- **No pipetting settings or tips** are stored here (Andy, 2026-11-05: one source of truth). They
  live only on its stages and their tip changes, and are edited there as any stage's are (below,
  "What can be edited").

**Reading the table** (`readTransferTable(plan, table)`). Each cell's text is trimmed before it's
read (the stored text keeps its spaces). Each column after the first is an **amount column** (a
"component column" before 2026-11-06):
- **Its header** is the column's **name**, after trimming, and must be, exactly (Andy, 2026-11-06,
  item 24), **a component** in the plan, **a well label** some well in the plan has
  (`wellLabels`), or both. Matching is exact, case included: `premix` doesn't match a `Premix`
  label, and gets the plain "isn't a component or a well label" problem (deliberately: no "did you
  mean", as for components). A blank header makes no column; that's a problem only if the column has
  any amount (below). A header that is neither, or the same name as a column to its left, is a
  problem.
- **Each row after the header** is one **well label**: its first cell, which must be a label some
  well in the plan has (`wellLabels`), and not the label of a row above it. A row fills **every
  well with that label** (labels may repeat: replicate wells; Andy, 2026-11-05), in deck order
  (the deck's labware order, then each grid's `wellNames()` order).
- **Each cell** of a row and an amount column is an **amount**, µL to add to each of the row's
  wells, drawn from the column's source wells (of its component, or of whatever its labeled wells
  hold): blank or a number. Commas are removed first (thousands separators,
  `1,500`); what's left must be digits with at most one decimal point (`190`, `2.5`, `.5`; no sign,
  no exponent). Blank, `0`, `0.0` and the like **add nothing**.
- A cell under a blank header or a problem header, or in a problem row, isn't read as an amount.
- **A fully blank row** (every cell blank after trimming) is ignored: it fills nothing and is no
  problem, so stray empty lines are harmless. Rows are still counted by their place in the grid.
- A table of only the header row, or only the label column, is read as any other: it has no
  amounts, so its draft's problem is that it adds nothing (below).

It gives `{ columns, problems }`:
- `columns`: one per amount column with a valid header, left to right, `{ column, component,
  isComponent, labelWells, amounts }`, `column` its index in the rows, `component` its name (the
  trimmed header; the property keeps its name, as in `stages`), `isComponent` `true` if the name is
  a component in the plan, `labelWells` the wells labeled with the name, in deck order (`[]` if
  none), `amounts` one per row with a valid label and an amount above 0, in row order: `{ row,
  label, wells, volume }`, `wells` the label's wells in deck order. A column with no amounts is
  still listed (it makes no stage).
- `problems`: `{ row, column, message }` each, `row` and `column` the cell's indexes, in reading
  order (the header row left to right, then each row: its label, then its amounts left to right),
  with these messages:

| Problem | `row`, `column` | Message |
|---|---|---|
| a header is neither a component nor a well label | `0`, the column | `“Drug C” isn't a component or a well label in the plan.` |
| a header is the same name as a column to its left | `0`, the column | `“Drug A” is in more than one column. Each component or label gets one column.` (a label alike: `“Premix” is in more than one column. …`) |
| a blank header whose column has an amount (any cell not blank) | `0`, the column | `Column 5 has amounts but no component or label.` (counting from 1) |
| a row's label is blank | the row, `0` | `Row 4 has no well label.` (counting from 1, the header being row 1) |
| a label is a row above's | the row, `0` | `“Control” is in more than one row.` |
| no well has the label | the row, `0` | `No well is labeled “Cond 9”.` |
| an amount isn't blank or a number | the row, the column | `Control, Media: “lots” isn't an amount in µL.` |

**Stock wells** (`stockWellsOf(plan, component)`): the wells that hold **only** that component at
Start (their starting contents name no other), in deck order (Andy, 2026-11-05: a well holding a
mix is never mistaken for a stock).

**A column's source wells** (`sourceWellsOf(plan, name)`; Andy, 2026-11-06, item 24), the wells it
may draw from: the **stock wells** of its name, if the name is a component, in deck order; then
the **wells labeled** with its name, in deck order, leaving out any already listed (a labeled stock
well is listed once, among the stock wells). So a name that's a component only offers its stock
wells, as before; a name that's a label only offers its labeled wells; a name that's both offers
both. A labeled well may hold **anything**, a mix or a well filled earlier in the run, and what it
holds is never checked (Andy: its transfers are ordinary transfers, and an empty or overdrawn well
shows as a contents problem, as any other): what it holds matters only to how a column's transfers
split among several wells (below). `[]` for a name that's neither. E.g. Media in Res1 1 and Res1 2
at Start, and Deep1 B1 labeled "Media": `[Res1 1, Res1 2, Deep1 B1]`.

**A draft** is `{ table, sources }`, a transfer table's values before they're in the plan, as a caller
edits them. **Its problems** (`transferTableProblems(plan, draft, at)`), `at` being where its stages
go (below): `readTransferTable`'s problems, then, if there are none:

| Problem | Message |
|---|---|
| no column has an amount | `The table adds nothing: every amount is blank or 0.` |
| for each column with an amount, in column order: it has no source wells (`sourceWellsOf` is `[]`: a component with no stock well and no well with its label) | `No well holds only Media at Start. Fill one with Media at Start first, or label the well to draw from “Media”.` |
| its `sources` entry is missing | `Choose a well for Media to draw from.` (a label-only column: `Choose a well for “Premix” to draw from.`) |
| one of its wells isn't one of its source wells (the first such) | a component only: `Res1 1 doesn't hold only Media at Start, so Media can't draw from it.`; a label only: `Res1 1 isn't labeled “Drug A 1:10”, so “Drug A 1:10” can't draw from it.`; both: `Res1 1 doesn't hold only Media at Start and isn't labeled “Media”, so Media can't draw from it.` |
| one of its wells is a destination of any column of the table (a source well carrying a label a row uses, or a well another column fills) | `Res1 1 is both a source of Media and a well the table fills. Choose another well.` (the first such; a label-only column's name quoted: `… a source of “Premix” and …`) |

(The last one keeps the operation list's stage rule from refusing the table's stages with a message
about operations: a well can't be both drawn from and filled in one table, so it's caught here, in
the table's terms.)

**Naming a column in messages** (item 24): a column whose name is a component is named as a
component is now (`Media`, unquoted); a column whose name is only a well label is named in curly
quotes (`“Premix”`), as labels are everywhere (`No well is labeled “Cond 9”.`).

These are `{ row: null, column, message }`, so all of a draft's problems have one form: `column` is
the index of the column whose sources the problem is about, or `null` for "adds nothing" (since
2026-11-06, item 24, so a caller can tell which column a problem is about without reading its
message; `null` for every one of them before).
`sources` itself must be in its form (an object of names, each not blank, and lists of wells on the
deck, each once); a draft that isn't is refused with a thrown message (section 5), not a problem, since a
caller builds it.

**`at`**: the stage the transfer table's stages go just before: for a transfer table in the plan,
its first stage; for a new one, the stage it's added before, or `null` for the end of the run.
What a well holds **just before the transfer table** is the starting contents with the transfers
of the stages before `at` in the stage order replayed (contents tracking's `replay`, as for a
randomization); for `null`, after every stage.

**A column's transfers**: one per amount and well, rows in table order and each row's wells in deck
order, of that amount, into that well. **Several source wells** (Andy, 2026-11-05: as a
randomization's filler wells): its transfers draw from its wells in order; each well gives **whole
transfers**, in the column's transfer order, until the next transfer would draw more than it has
left above its dead volume (its usable volume just before the transfer table, contents tracking's
`usableVolumeOf`, less the transfers it has given), and then the next well takes over; the last
well takes all the rest (and may draw into its dead volume or be overdrawn: a contents problem, as
any other). A transfer is never split between two wells. A well "has room" for a transfer when the
transfer's volume is at most what it has left plus 0.000001 µL (contents tracking's allowance for
arithmetic leftovers). A well that can't give the first transfer it's offered is passed over for
the rest, even if a later, smaller transfer would fit (the column's wells are used one after
another, never gone back to). **How the transfers split** (`sourceSplit(plan, draft, component,
at)`): `[{ well, count }]`, one per well in the column's `sources` order, `count` how many of its
transfers draw from it. E.g. Res1 1 with 1,000 µL above its dead volume and Res1 2 with plenty,
and 12 transfers of 190 µL: `[{ Res1 1, 5 }, { Res1 2, 7 }]`.

**What the stages will be** (`transferTableStages(plan, draft, at, { id, renamedFrom })`), for a
caller to show before adding or updating; `id` is the transfer table's ID when it's in the plan
(`null` for a new one), `renamedFrom` as for updating (below). With an `id`, `at` is ignored: it's
worked out as that transfer table's first stage (a caller may pass `null`). One entry per column with an amount,
in column order: `{ component, stage, transfers, settings, tips }`, `stage` the ID of the stage it
keeps (below; `null` for a new one), `transfers` the column's transfers (each `{ source,
destination, volume }`), `settings` the stage settings it will have and `tips` `{ tipType, probes
}` the tips its tip change will load. Throws the first problem's message if the draft has any.

**Settings and tips** (Andy, 2026-11-05: settings follow the liquid, by component; since
2026-11-06, item 24, by the column's name, a component or a label):
- A column whose name already has a stage in the transfer table **keeps that stage**: its ID,
  name, settings and tip change's tip type and probes. Only its transfers are replaced.
- **`renamedFrom`**, an object of new column names and old ones, e.g. `{ "DMEM": "Media" }`,
  given by a caller that knows a column's header was changed (Andy, 2026-11-05): a column whose
  name is listed there, with no stage of its own in the table, keeps the stage of the old name (if
  the table has one and no other column keeps it), and that stage is renamed to the new name
  (since 2026-11-06, item 24, a name is a component or a well label). Entries that don't apply are ignored. Only an update uses it; the plan stores nothing
  of it.
- Any other column's stage is new, with the settings and tips of the **column before it** (as it
  will be after this edit), or, for the first column, of the stage just before `at` in the stage
  order if it's a transfer stage (the nearest transfer stage before `at` otherwise, as `addStage`
  copies its own kind), and that stage's tips (its tip group's tip type and probes), or, with
  none before `at`, `defaultSettings()` and the `START` tips' tip type and probes.

**Adding** (`addTransferTable(plan, draft, beforeId)`), as one edit, when the draft has no problems
(`at` = `beforeId`):
1. `beforeId` is a place a transfer table can sit: `null`, or the first stage of a tip group that
   isn't inside a randomization or another transfer table (the first stage of a randomization's or
   transfer table's box is allowed: the new one goes above it).
2. Each column with an amount gets a new stage, added with `addStageWithNewTips(plan, beforeId)` in
   column order, so each starts its own tip group and the stage below keeps its tips; it's named
   after its component (`renameStage`), given its settings and its tip change its tip type and
   probes (as `changeStageSettings`, `setTipType`, `setTipProbes`; or the `START` tips, if it's now
   the plan's first stage), and its transfers (`addTransfers`), as `transferTableStages` gives them.
3. The new transfer table is last in `transferTables`, with the next free ID (`t` and one more than
   the largest number in use, from `t1`), `table` and `sources` as given (copied), and `stages` in
   column order.

It gives `{ plan, id }`.

**Updating** (`updateTransferTable(plan, id, draft, { renamedFrom })`), as one edit, when the draft
has no problems (`at` = its first stage):
1. **The place**: the stage just after its last stage (or `null`). Noted first.
2. **New stages first**: each column that keeps no stage (above) gets one, added with
   `addStageWithNewTips` before the place, named, set and filled as in adding.
3. **Then stages no column keeps** are removed (`removeStage`), so the plan is never left without a
   stage.
4. **Each kept stage**: its transfers replaced by the column's (in the column's order), unless they
   are the same transfers in another order (the same multiset, as "Out of date" compares them):
   then they're kept as they are, so an update that changes nothing gives back the same plan; and,
   if it was kept through `renamedFrom`, renamed to its new component. Its settings and tips don't change.
5. **Stages in column order**: the transfer table's stages are put in the order of its columns,
   consecutive, starting where its first stage now is, as a randomization's run orders its stages
   (section 3, "Randomizations", step 6): only its own stages move; each keeps its ID, name,
   settings and transfers; the operation list is rebuilt as a move rebuilds it, or left as it is if
   its blocks already follow the new order. A randomization whose `beforeId` was its old first
   stage (one without stages sitting above it, or one that has run just above it, whose `beforeId`
   is the stage just after its last) now has its new first stage (section 3, "Where randomizations
   sit afterwards"); this holds wherever a transfer table's or a randomization's stages are
   reordered.
6. **Tips**: every one of its stages starts a tip group of its own, its tip change loading the tip
   type and probes it had (a kept stage) or was given (a new one); one that is now the plan's first
   stage has the `START` tips set to those, and a tip change keyed by it is taken out. The stage
   just after its last stage keeps its own tip change (step 2 gives it one when a new stage goes
   before it).
7. **Randomizations sitting here**: a randomization without stages whose `beforeId`, before the
   update, was the transfer table's first stage, or is now one of its stages, sits before its new
   first stage (step 3 can move one onto a later stage of it, and step 5 can reorder its first
   stage away), so it stays above the transfer table and never inside it.
8. `table`, `sources` and `stages` are set; its place in `transferTables` doesn't change.

A draft equal to the stored one with nothing to change gives back the same plan.

**Removing** (`removeTransferTable(plan, id)`) takes out the transfer table and every stage it owns,
as one edit. Tip changes on the stage after it stay. A randomization without stages sitting before
its first stage then sits before the stage just after it (or `null`), as `removeStage`'s rule moves
it. It's refused when its stages are all the plan's
stages (`canRemoveTransferTable` is `false`), as for a randomization: a plan needs at least one stage.

**Out of date** (`isTransferTableOutOfDate(plan, id)`; Andy, 2026-11-05). A transfer table's stages
are what it last made; other edits never update it. It's **out of date** when its draft (`table`
and `sources`) now has problems (checked first), or `transferTableStages` now gives different
stages: a different number, or, for any of its stages in order, a different component, or
different transfers: each stage's transfers are compared **ignoring their order**, as a multiset of
(source, destination, volume) (from the build's review, 2026-11-05: the Biomek orders a stage's
transfers itself, B56358AF 22-25, and the tool's own transfer order only follows deck order, so a
well moved past another with the same label changes only the order). The order of its stages
(column order) and their components still count. Settings and tips aren't compared: they're the
user's, edited on the stages. So relabeling a destination well, emptying or
refilling a stock at Start, or editing a stage before it that draws from its source wells (changing
the split), makes it out of date; so do changes to a source well's label, and removing a component
named by a header, when they leave a chosen well that's no longer one of its column's source wells,
or a header that's neither a component nor a label (item 24, "Components", below); nothing updates it but
`updateTransferTable` (Andy: as for a randomization, a checked plate never changes by itself).

**Where it sits**: its stages are consecutive in the stage order, each the only stage of its own tip
group (so none shares tips with any other stage, inside it or out), in the order of its `stages`.
Every edit keeps this so:

**The refusals below are for calls from outside**: a transfer table's own edits (adding, updating,
removing it, `renameComponent`, `moveItems`, `pasteItems`, `moveWell`) change its stages through
internal helpers that skip these refusals but keep every other rule of the edit they stand for
(the stage rule, the tip rules, and `removeStage`'s rules for randomizations: moving one that sits
before a removed stage, and giving the stage after one's last stage a tip change).

**What can be edited** on its stages (Andy, 2026-11-05: pipetting the normal way): `changeStageSettings`
and `setStageMix` on any of its stages; `setTipType` and `setTipProbes` on their tip changes (or
`START`, for one that's the plan's first). **Refused, in the logic** (not only by a caller; as for
randomizations since 2026-11-05, item 20, "It owns its stages"):
- `addTransfer`, `addTransfers`, `changeVolume`, `changeStageVolumes`, `removeTransfer` on one of its stages;
- `renameStage` of one of its stages (its name is its component's);
- `removeStage` of one of its stages;
- `removeTipChange` of one of its stages' tip changes, or of the stage just after its last stage
  (which keeps that stage off its tips);
- `addStage`, `addMixStep` (with or without `takeTips`), `addStageWithNewTips`,
  `addMixStepWithNewTips`, `addRandomization`, `placeRandomization` and `addTransferTable` with a
  `beforeId` that is one of its stages other than its first; and `addStage` and `addMixStep` with
  `takeTips` before its first stage (the new stage would take its first stage's tips);
- `addStage` and `addMixStep` without `takeTips` whose new stage would land just after its last
  stage, joining its last tip group: a `beforeId` that is the stage just after its last stage, or
  `null` when its last stage is the plan's last (own message, section 5); `addStageWithNewTips`
  and `addMixStepWithNewTips` there are allowed, since they start new tips;
- `addTipChange` before one of its stages (each has one already, so this is the existing
  message; no new rule);
- `moveItems` with one of its stages without the transfer table, to any place but inside its own
  transfer table (section 3, "Moving inside a transfer table"); any other item to a place inside its
  box;
- `removeStage` of the stage just after its last stage gives the next stage a tip change loading the
  tips the removed one used, if it has none (as for a randomization).
- `addStage` and `addMixStep` without `takeTips` before its first stage when that's the plan's first
  stage: the new stage becomes the first, on the `START` tips, and the transfer table's first stage
  gets a tip change of its own loading the tips it had, as `addStageWithNewTips` gives the stage
  that was first (so its first stage keeps its own tips).

**Components** (Andy, 2026-11-05):
- **`renameComponent`** renames it in every transfer table too, as part of the same edit: each
  header cell whose trimmed text is the old name becomes the new name (exactly, no spaces), the
  `sources` key, each `stages` entry's `component`, and the name of that stage (`renameStage`'s
  rule set aside for this). So a transfer table stays up to date through a rename. This holds for a
  header that's also a well label (item 24): it follows the component, and its wells with the old
  label are no longer its source wells, so if any are in its `sources` the table is out of date (a
  problem, below) until its sources are chosen again. A header that's only a label isn't touched.
  **Refused** when a transfer table has a header (trimmed) of the old name and another of the new
  name (e.g. renaming Media to Premix where the table also has a label-only `Premix` column): the
  table would have two columns of one name. Message (section 5): `A transfer table already has a
  column “Premix”. Choose another name, or change that column first.` When the table has a
  `sources` key of the new name whose column isn't in its table (an unused key), it's replaced by
  the renamed one, in the old key's place. When the new name's column **is** in the table (its key
  in use), that key is kept and the old one is dropped: it's unused, since the table has no column
  of the old name (otherwise the rename is refused, above).
- **`removeComponent`** leaves the header and `sources` as they are (since 2026-11-06, item 24: a
  key is a name, which may still be a label; before, it took the key out). A header naming the
  removed component then names no component. The table is out of date only if this leaves a
  problem: the header is no well label either (it names nothing), or one of the column's chosen
  wells was a stock well and isn't labeled with the name (no longer a source well). A header that
  is also a label, whose chosen wells are all labeled wells, stays up to date. Until an update, its
  stage stays, owned.
- **Well labels** (item 24): a well's label changing (`setWellLabel`: set, changed, cleared) changes
  which wells a label-named column may draw from, as it changes which wells a row fills; a table
  whose `sources` then holds a well that's no longer a source well of its column has a problem, so
  it's out of date (above), until its sources are chosen again or the label is put back. Putting
  the label on **another well** only adds a choice: the column's chosen wells don't change, so the
  table stays up to date (unless the new well is one the table fills). Moving a labeled source well
  (`moveWell`) keeps it up to date (below). Labels are never renamed across wells by an edit.

**Moving wells** (section 3, "Moving wells"): a transfer table's source wells are **wells in use**,
and `moveWell` puts `to` in place of `from` in every `sources` list (keeping its place). Its
destinations are found by well label, and the label moves with the well, so its table needs no
change; a labeled source well stays one of its column's source wells, its label moving with it
(item 24). A moved well keeps the transfer table up to date, unless the move changes how a column's
transfers split among several source wells (the split follows the transfers' deck order): moving a
destination well past another with the same label can change which of them draws from the next
source well, and then it's out of date, as any other change of what it would make.

### Mixing boxes
(Andy, 2026-11-11, from a preview he approved; roadmap, item 34 of v0.2.0; ADR 0025.) A **mixing
box** (`docs/glossary.md`) mixes a set of wells and **makes the mix steps for it**: given the wells
and a **way to mix**, it works out which wells share a mix step, and so a set of tips, and owns
those mix steps, each on new tips of its own. It's part of the plan, so it's undone and saved like
any edit. It is a **container of its own kind** (Andy, 2026-11-11: specified properly, not as a
transfer table with an extra field, as the preview had it), sitting between tip groups like a
transfer table. Each is:

```js
{
  id:     "m1",                    // "m" and one more than the largest number in use (addMixingBox)
  way:    "sameContents",          // one of MIXING_WAYS
  stages: ["7", "8", "9"],         // the mix steps it owns, in stage order
}
```

- **`way`**: the **way to mix** (`docs/glossary.md`), one of **`MIXING_WAYS`**, a constant of this
  module (not `config/`: each way is code), in the order a tool offers them:
  - **`"freshTip"`**, a fresh tip for every well: meant to carry nothing from one well to the next.
    It puts in a mix step only wells of one column of one labware, in rows right next to each
    other, no more than there are probes; that the Biomek then mixes each well with its own probe, in one pass, is **not verified**, and
    is to be checked in simulation (`docs/domain/biomek.md`, "Not yet known", "How Transfer From
    File gives a file's rows to the probes");
  - **`"sameContents"`**, one tip for wells with the same contents: wells holding the same
    components in the same shares, and about the same volume, share a tip.
  More ways may come (Andy, 2026-11-11). Each way is one grouping rule ("Its groups", below), kept
  as one entry in a table of rules keyed by the way's name, so a way is added by adding its name to
  `MIXING_WAYS` and its rule to the table, and nothing else here changes (CLAUDE.md, "Extensible
  design").
- **`stages`**: the mix steps it owns, in stage order: a non-empty list of stage IDs. Only adding,
  updating and removing change it.
- **Nothing else is stored** (one source of truth, as for transfer tables, ADR 0019): its **wells**
  are its mix steps' mixed wells, and its **tips** its mix steps' tip changes, which all load the
  same tip type on the same probes. `mixingBoxDraft` reads them back.

**Probe order** (`docs/glossary.md`): wells sorted by their labware's place in the deck's order,
then down each column of the labware's grid, top to bottom, column by column (`A1`, `B1` … `H1`,
`A2` …; on a numbered reservoir, `1`, `2` … `12`, each column holding one well), as the Span-8's
probes sit, one above the next, in a column. (Not the deck order of transfer tables and wells to
fill, which follows `wellNames()`, row by row.)

**A draft** is `{ way, wells, tipType, probes, type }`, a mixing box's values before they're in the
plan, as a caller edits them: `way` one of `MIXING_WAYS`; `wells` a list of wells on the deck
(`{ labware, well }`), each once, in any order (an empty list is in its form, and makes nothing);
`tipType` one of `TIP_TYPES`; `probes` a list of probe numbers as `setTipProbes` takes them; and
**`type`** (2026-12-28, decision 7d), the type of mix every mix step it makes gets, one of
`mixStepTypes()`. `type` may be left out (a draft of four properties, as before 2026-12-28), which
means `DEFAULT_MIX_STEP_TYPE` (Standard), so callers and tests that don't choose a type are
unchanged. A draft not in this form is refused with a thrown message (section 5), since a caller
builds it. The type doesn't change how the wells are grouped (`mixingGroups`).

**Same contents** (`holdSameContents(a, b)`, for two wells' `volumeFractionsOf`, contents tracking):
`true` when they hold the same components (the same names, none more) and each component's share of
the well differs by at most `SAME_SHARE_ALLOWANCE`, `0.000001` (a constant this module exports, the same
allowance as the filler wells' one-liquid rule, section 3, "Randomizations", which uses this
function too, so the two rules can't drift). Two wells holding nothing (`{}`) hold the same
contents. So Media and Media with 1% DMSO differ, and two wells each 90% Media and 10% Drug A, one
holding 100 µL and the other 200 µL, are the same. **A component in one well and not the other
makes them different, however small its share** (decided in the specification review, 2026-11-11,
to match the filler wells' rule, where Media and Media with DMSO in any amount differ): the
allowance applies only to a component both wells hold. So `{ Media: 1 }` and `{ Media: 0.9999995,
DMSO: 0.0000005 }` differ, though DMSO's share is below the allowance. (`volumeFractionsOf` lists
only components a well holds, so a component there is in the well.)

**About the same volume** (Andy, 2026-11-11, decision A; roadmap, item 34): a set of wells holds
about the same volume when its **largest** volume is at most its **smallest** volume times
`1 + MIX_VOLUME_TOLERANCE / 100` (`config/mixing.js`, section 3, "Configuration"), each well's
volume being what it holds just before the mixing box (contents tracking's `totalVolumeOf`). With
`t` for `MIX_VOLUME_TOLERANCE`, the comparison is exactly `largest <= smallest × (1 + t / 100) +
NEGLIGIBLE_MICROLITERS` (`0.000001` µL, contents tracking's allowance for arithmetic leftovers,
`contents-tracking.md`, "Tiny amounts", taken from there, not repeated), so a set exactly at the
limit holds about the same volume despite leftovers in the arithmetic. It's
judged on the **whole set**, not on a well and its neighbor, so a set can't drift by small steps
(**no chaining**, as for shares): with a tolerance of `t`%, wells of `100`, `100 + 0.6t` and
`100 + 1.2t` µL don't all hold about the same volume, though each is within `t`% of the next. A set
with an empty well holds about the same volume only if every well in it is empty (its smallest is
`0`). The reason: a mix step mixes every well with one volume, worked out from its **emptiest**
well (`mix-volumes.md`, "A row's mix volume"), so a fuller well in the same mix step would mix
less than its share without a warning; keeping a mix step's volumes close keeps every well's mix
close to its share. Both ways use it ("Its groups", below).

**Its groups** (`mixingGroups(plan, draft, at)`): which wells share a mix step, for a caller to show
before adding or updating. `at` is where its mix steps go, as for a transfer table: for a mixing box
in the plan, its first mix step; for a new one, the stage it's added before, or `null` for the end
of the run. What a well holds **just before the mixing box** is the starting contents with the
transfers of the stages before `at` in the stage order replayed (contents tracking's `replay`, as
for a transfer table); for `null`, after every stage. The draft's wells are taken in **probe order**,
then grouped by its way's rule:
- **`"freshTip"`**: in **batches**, meant to give each well a tip of its own (Andy, 2026-11-11;
  whether the Biomek does is to be checked in simulation, `docs/domain/biomek.md`, "Not yet
  known"). **A batch holds wells of one column of one labware** (Andy, 2026-11-11, decision B:
  "make sure batches are vertical lines as well — it does them all at once that way"), **in rows
  right next to each other** (Andy, 2026-11-11 11:42: the probes sit one row apart, so A1, C1 and
  E1 can't be mixed in one pass; "it does them all at once that way"), at most `probes.length` of
  them, all holding **about the same volume** (above). Taking the wells in probe order, a well
  **starts a new batch** when it's the first well; when it's on another labware, or in another
  column of its labware's grid, than the batch's wells; when it's **not in the row directly below
  the batch's last well** (a **gap**: e.g. C1 after A1, B1 not picked); when the batch already
  holds `probes.length` wells; or when the batch, with it, wouldn't hold about the same volume
  (decision A). Otherwise it joins the batch. So a batch's wells sit one directly above the next in
  a column, with no well left out between them, as the probes do, and batches are in probe order.
  What the wells hold doesn't matter, only how much. E.g. on 4 probes, all wells holding the same
  volume:
  - Plate1 A1 to H1: two batches, A1 to D1 and E1 to H1;
  - Plate1 A1, C1 and E1: three batches of one well (a gap before C1 and before E1);
  - Plate1 A1 to H1 without D1: A1 to C1, then E1 to H1 (a gap at D1; the second batch is full);
  - Plate1 A1, B1, D1, E1, F1: A1 and B1, then D1 to F1;
  - Plate1 A1 to C1, and A2 to C2: two batches, A1 to C1 and A2 to C2 (not A1 to C1 with A2);
  - Plate1 A1 to A12 (one row): 12 batches of one well;
  - 10 wells on Plate1 (A1 to H1, A2, B2) and 4 on Plate2 (A1 to D1): Plate1 A1 to D1, E1 to H1, A2
    and B2, then Plate2 A1 to D1 (a new batch at each labware, even of the same labware type);
  - Plate1 A1 to D1 holding 100 µL, except C1 holding twice that: A1 and B1, then C1, then D1 (a
    batch starts again at C1, out of tolerance, and again at D1, out of tolerance with C1).
  (A new batch at each labware also keeps a mix step from spanning two labware types, which the
  file writer would split into substages on the same tips, `substages.md`. The old rule, batches of
  `probes.length` wells across columns within a labware, is gone: a batch never takes a well of a
  second column, and never leaves a gap.) Whether the Span-8 mixes a column batch of rows right
  next to each other in one pass, each well with its own probe, is part of the simulation test (`biomek.md`, "Not yet known"), not a known fact.
  **Reservoir troughs are refused for `"freshTip"`** (Andy, 2026-11-11, decision C) until the
  simulation test has checked several probes in one trough. **A reservoir trough, for this rule, is
  a well of a labware whose grid has one row** (`rows` `1`, `well-grid.md`), whatever its naming:
  one function, `isTroughGrid(grid)`, decides it, so the refusal and "out of date" (below) can't
  differ. So `DeepReservoir12`'s troughs (a numbered grid of 1 row × 12) count; a one-row lettered
  labware (`A1` to `A12`) counts too, and so does a one-well reservoir (a grid of 1 row × 1); a
  numbered grid of more than one row doesn't, nor does a 96-well plate. (Decided in the hands-off
  workflow, 2026-11-11: what matters is that each column holds one well, so a fresh-tip batch there
  is one well and every probe of its mix step may enter that well together; on any one-row grid
  that's so, whatever its wells are called, and on a grid of more rows it isn't.) Whether 8 probes
  can draw from one trough in Transfer From File is itself unknown (`docs/domain/biomek.md`, "Not
  yet known"), so a fresh tip might not be fresh. `addMixingBox` and `updateMixingBox` refuse a
  `"freshTip"` draft holding a reservoir trough, after "at least one well" (section 5's order of
  checks) and, for `updateMixingBox`, **before** its "nothing changes" test, with `A fresh tip for
  every well can't mix reservoir troughs until that's checked in simulation: Res1 1. Use one tip
  for wells with the same contents, or leave the troughs out.` (naming the first such well in probe
  order). `mixingGroups` still gives its groups for such a draft (each trough a batch of its own,
  being a column of its own), so a caller can show them; `"sameContents"` takes troughs like any
  wells. **Two routes get round the refusal**, and both end at "out of date": `moveWell` of a
  fresh-tip box's well into a trough (moving wells isn't refused for it), and a plan file or a
  pasted copy holding a fresh-tip box with a trough (`setMixingBoxes` doesn't check for troughs). A
  `"freshTip"` mixing box holding a reservoir trough is therefore **out of date** (below), so its
  Biomek files wait, as for any box out of date, and Update with its own draft (`mixingBoxDraft`)
  gives the refusal above, not the same plan: the user switches its way or takes the trough out.
- **`"sameContents"`**: each well, in probe order, joins the **first group whose first well holds
  the same contents** as it just before the mixing box (`holdSameContents`; comparing with each
  group's first well, so a group can't drift by small steps) **and that, with it, holds about the
  same volume** (above; Andy, 2026-11-11, decision A), or else starts a new group, last. So groups
  are in the probe order of their first wells, each group's wells in probe order, and wells of the
  same contents but different volumes are **split by volume** into groups of their own (two groups
  may then hold the same contents). This is **greedy, in probe order, on purpose**: a well joins
  the first group it fits, never the one that would leave the fewest mix steps, so the groups are
  easy to predict from the deck; don't "improve" it by sorting the wells by volume first. A well
  that doesn't fit the first group of its contents on volume may join a later one: on 8 probes,
  wells of 100, 200, 100 and 200 µL of the same contents, in probe order, give two groups, the 1st
  and 3rd, then the 2nd and 4th. E.g. Plate1 A1 to D1 holding 100 µL of 90% Media and 10% Drug A,
  and B2 200 µL of the same shares: two groups, A1 to D1, then B2. A group may hold more wells than
  there are probes, and wells of several labware and columns: one tip then mixes several wells with
  the same contents (that's what this way is for).
- **Empty wells can be picked** (Andy, 2026-11-11, decision D), with either way: nothing refuses
  them here. A well holding nothing just before the mixing box holds about the same volume only as
  other empty wells, so with `"sameContents"` the empty wells form a group of their own (the same
  contents, `{}`, and the same volume, `0`), and with `"freshTip"` an empty well is batched only
  with empty wells next to it in its column. Their mix step is caught by the existing problems: a
  mixed well holding less than `MIX_STEP_VOLUME` is an overdraw, a contents problem as any other
  (section 3, "Mix steps"), so the Biomek files wait until it's fixed.

It gives `[{ wells, components }]`, one per group, in order: `wells` its wells (`{ labware, well }`,
in probe order); `components` the names of the components its first well holds just before the
mixing box, in the plan's `components` order (`[]` for a well holding nothing), when every well of
the group holds the same contents as its first (always, for `"sameContents"`), or `null` when they
don't (only possible for `"freshTip"`). `[]` for a draft with no wells. E.g. on 4 probes with
`"sameContents"`, Plate1 A1, B1 and C1 holding Media and Drug A (90% and 10%) and D1 and E1 holding
Media alone, all 100 µL: `[{ wells: [A1, B1, C1], components: ["Media", "Drug A"] }, { wells: [D1, E1],
components: ["Media"] }]` (with Media before Drug A in `components`).

**Its mix steps.** Each group becomes one mix step (section 3, "Mix steps"):
- **its settings**: **the default settings of the draft's type** (section 3, "Mix steps": for
  Standard, the default mix step settings, `DEFAULT_MIX` after dispensing, the standard mix, Andy,
  2026-11-11; for a T type, that type and no mixes; 2026-12-28), never copied from a nearby mix
  step, so every mixing box of a type mixes the same way; its mixed wells are transfers of
  `MIX_STEP_VOLUME`, as every mix step's;
- **its name**: **`Mix 1 of 12`**: `Mix `, its place among the box's mix steps (from 1), ` of `, how
  many it has (Andy, 2026-11-11: short names, "both ways"; what its wells hold is for a tool to show,
  `mixedContentsOf`). A box of one mix step names it `Mix 1 of 1`;
- **its tips**: a tip group of its own (no stage outside the box, and no other of its mix steps,
  shares them), loading the draft's `tipType` on its `probes`. So every mix step of a box loads the
  same tips, and the stage just after the box keeps its own.

**What a mix step's wells hold** (`mixedContentsOf(plan, stageId)`, for a tool to show): for a mix
step owned by a mixing box, the names of the components its wells hold just before the mixing box,
in the plan's `components` order (`[]` for nothing), when every one of its wells holds the same
contents as its first (`holdSameContents`), or `null` when they differ. Throws if `stageId` isn't a
mixing box's mix step.

**Its draft** (`mixingBoxDraft(plan, id)`, for a caller reopening it): `{ way, wells, tipType,
probes, type }`: its `way`; its mix steps' mixed wells, all of them, in probe order; the tip type and
probes its first mix step's tip change loads (`START`'s when that's the plan's first stage); and
`type`, its first mix step's type of mix (always given, 2026-12-28; a box holds no type of its own:
its mix steps' settings are the one place it's kept). Throws if there's no mixing box `id`.

**Adding** (`addMixingBox(plan, draft, beforeId)`), as one edit, `at` being `beforeId`:
1. The draft is in its form (section 5), it has at least one well, and `beforeId` is a place a
   mixing box can sit: `null`, or the first stage of a tip group that isn't inside a randomization,
   a transfer table or another mixing box (the first stage of one of those boxes is allowed: the new
   one goes above it), as for a transfer table.
2. Its groups are worked out (`mixingGroups(plan, draft, beforeId)`), before anything changes.
3. Each group, in order, gets a new mix step, added with `addMixStepWithNewTips(plan, beforeId)`, so
   each starts its own tip group and the stage below keeps its tips; it's given the default settings
   of the draft's type (as `changeStageSettings`), its name (as `renameStage`), its tip change's tip type and
   probes (as `setTipType` and `setTipProbes`; or the `START` tips, if it's now the plan's first
   stage) and its mixed wells (as `mixWells`).
4. The new mixing box is last in `mixingBoxes`, with the next free ID (`m` and one more than the
   largest number in use, from `m1`), the draft's `way`, and `stages` in order.

It gives `{ plan, id }`.

**Updating** (`updateMixingBox(plan, id, draft)`): remakes it in its place, as one edit (Andy,
2026-11-11), `at` being its first mix step. Its new groups are worked out first. **Nothing changes**,
and the same plan is given back, when the draft's `way` is its `way`, its `tipType` and `probes` are
its tips, the new groups are its mix steps, one for one in order, each with the same wells
(ignoring their order), and **every one of its mix steps has the default settings of the draft's
type** as they are now (built from `DEFAULT_MIX`; 2026-12-28: so **a change of type is a change**,
and remakes the box). So a box whose mix steps mix otherwise (one opened from a plan file saved
before `DEFAULT_MIX` changed in `config/`, or pasted from such a copy) is remade by Update with its
type's default settings, rather than left as it is. Otherwise:
1. **The place**: the stage just after its last mix step (or `null`); and every randomization whose
   `beforeId` is its first mix step (one not run sitting above it, or one run just above it). Noted
   first.
2. **New mix steps** are added before the place, as in adding, step 3.
3. **Its old mix steps are removed** (`removeStage`'s rules), after the new ones are in, so the plan
   is never left without a stage. When its first mix step was the plan's first stage, its new first
   mix step is first once they go, and its tip change becomes the `START` tips (`removeStage`'s
   rule for the first stage), so `START` then loads the draft's tips.
4. **Randomizations**: each noted in step 1 has its new first mix step as its `beforeId`, so it
   stays above the mixing box, never inside it.
5. Its `way` and `stages` are set; its ID and place in `mixingBoxes` don't change.
So every mix step is new (a new ID): its settings are always the standard ones, so nothing the user
set is lost. The stage just after it keeps its own tip change (step 2 gives it one when a mix step
goes before it).

**Removing** (`removeMixingBox(plan, id)`) takes out the mixing box and every mix step it owns, as
one edit. Tip changes on the stage after it stay. A randomization without stages sitting before its
first mix step then sits before the stage just after it (or `null`), as `removeStage`'s rule moves
it. It's refused when its mix steps are all the plan's stages (`canRemoveMixingBox` is `false`), as
for a transfer table: a plan needs at least one stage.

**Out of date** (`isMixingBoxOutOfDate(plan, id)`; Andy, 2026-11-11). A mixing box's mix steps are
what it last made; other edits never update it. It's **out of date** when its groups now
(`mixingGroups(plan, mixingBoxDraft(plan, id), its first mix step)`) differ from its mix steps: a
different number, or, for any of its mix steps in order, different wells (compared as a set:
the order of a mix step's wells isn't compared, as the Biomek orders a stage's rows itself,
B56358AF 22-25); **or when any of its mix steps doesn't have the default settings of its type**
(`mixingBoxDraft`'s `type`, its first mix step's; 2026-12-28) as they are now (from the specification review, 2026-11-11: after `DEFAULT_MIX` changes in `config/`, a box
saved before mixes otherwise, and Update, above, remakes it); **or when it's a `"freshTip"` box
holding a reservoir trough** (decision C, "Its groups", above). Its mix steps' names follow their
number, and its tips are part of what's compared from, so neither is compared. It's the same test
as Update's "nothing changes" with `mixingBoxDraft`, so one function serves both (for a fresh-tip
box with a trough, Update refuses before that test, so it never gives back the same plan). So:
- with `"sameContents"`, an edit before it that changes what one of its wells holds so the wells
  group differently (a well topped up with another component, a stage before it removed, a well
  emptied at Start) makes it out of date; one that changes every well of a group alike, or changes
  volumes but leaves every group holding about the same volume, doesn't, unless it brings the
  group within tolerance of another group with the same contents (the two then merge, so it is);
- with either way, an edit before it that changes its wells' volumes so they group differently (a
  well topped up past `MIX_VOLUME_TOLERANCE` of the others in its mix step, or two wells' volumes
  brought within it) makes it out of date (decision A);
- with either way, a well moved (`moveWell`, below) so the probe order, or which column it's in,
  changes which wells go together makes it out of date;
- with `"freshTip"`, which components the wells hold never makes it out of date, only their
  volumes;
- with either way, mix steps whose settings aren't the default settings of the box's type make it
  out of date (no edit can do this to them: only a plan file or a copy from before a change to
  `DEFAULT_MIX`, or one whose mix steps have different types);
- with `"freshTip"`, **holding a reservoir trough** (`isTroughGrid`, "Its groups", above) makes it
  out of date, whatever its groups (decision C; a well moved into a trough, or a plan file or copy
  holding one: no other edit can make one).
Nothing updates it but `updateMixingBox` (Andy, 2026-11-11: as for a randomization or a transfer
table, a checked plate never changes by itself).

**Where it sits**: its mix steps are consecutive in the stage order, each the only stage of its own
tip group (so none shares tips with any other stage, inside it or out), in the order of its
`stages`. Every edit keeps this so.

**The refusals below are for calls from outside**: a mixing box's own edits (adding, updating,
removing it, `moveItems`, `pasteItems`, `moveWell`) change its mix steps through internal helpers
that skip these refusals but keep every other rule of the edit they stand for (the stage rule, the
tip rules, and `removeStage`'s rules for randomizations).

**Nothing can be edited on its mix steps one by one** (Andy, 2026-11-11: "its mix steps change only
through its wizard, as a transfer table's stages"; in this module's terms: **only `addMixingBox`,
`updateMixingBox` and `removeMixingBox`, and the mixing box's own edits below, change its mix
steps' wells, names, settings, tips or place**, and every other edit of them is refused; decided in the hands-off workflow to include
their mix and tips, unlike a transfer table's stages, since how its wells are grouped depends on its
probes, and a tip group changed on its own would break "a fresh tip for every well"). **Refused, in
the logic** (as for transfer tables and randomizations):
- `addTransfer`, `addTransfers`, `changeVolume`, `removeTransfer`, `mixWells`, `unmixWell` on one of
  its mix steps;
- `renameStage` of one of its mix steps (its name is its place);
- `changeStageSettings`, `setStageMix` and `setMixStepType` on one of its mix steps (it mixes as its
  box's type does; its type changes in the box, 2026-12-28);
- `setTipType` and `setTipProbes` on one of its mix steps' tip changes (or `START`, when its first
  mix step is the plan's first stage);
- `removeStage` of one of its mix steps;
- `removeTipChange` of one of its mix steps' tip changes, or of the stage just after its last mix
  step (which keeps that stage off its tips);
- `addStage`, `addMixStep` (with or without `takeTips`), `addStageWithNewTips`,
  `addMixStepWithNewTips`, `addRandomization`, `placeRandomization`, `addTransferTable` and
  `addMixingBox` with a `beforeId` that is one of its mix steps other than its first; and `addStage`
  and `addMixStep` with `takeTips` before its first mix step (the new stage would take its tips);
- `addStage` and `addMixStep` without `takeTips` whose new stage would land just after its last mix
  step, joining its last tip group: a `beforeId` that is the stage just after its last mix step, or
  `null` when its last mix step is the plan's last; `addStageWithNewTips` and
  `addMixStepWithNewTips` there are allowed, since they start new tips;
- `addTipChange` before one of its mix steps (each has one already, so this is the existing message;
  no new rule);
- `moveItems` with one of its mix steps without the mixing box, to any place (it has no moving
  inside, unlike a transfer table: its order is worked out, not chosen); any other item to a place
  inside its box.
As for a transfer table: `removeStage` of the stage just after its last mix step gives the next
stage a tip change loading the tips the removed one used, if it has none; and `addStage` and
`addMixStep` without `takeTips` before its first mix step when that's the plan's first stage are
allowed: the new stage becomes the first, on the `START` tips, and the mixing box's first mix step
gets a tip change of its own loading the tips it had.

**Components and labels**: nothing about them is stored in a mixing box, so `renameComponent`,
`removeComponent`, `setComponentColor` and well labels change nothing in it. A rename changes no
grouping (the same wells hold the same contents under the new name); `mixedContentsOf` gives the new
name. Removing a component empties it from every well at Start, which can change what its wells hold,
and so make a `"sameContents"` box out of date, as any edit before it can.

**Moving wells** (section 3, "Moving wells"): a mixing box's wells are its mix steps' mixed wells,
already **wells in use** (transfers), so nothing new is needed: `moveWell` moves the mixed-well
transfer (both ends) as for any mix step, through its own edit, skipping the refusals above. The
mixing box stores no wells, so it needs no change. If the moved well's new place changes the probe
order so its wells group differently, it's out of date, as above.

### Moving and copying
(Andy, 2026-11-01; ADR 0014.) Stages, tip groups, randomizations, transfer tables (since
2026-11-05) and mixing boxes (since 2026-11-11) can be moved, and copied, to
another place in the column, and what was copied can be pasted into this plan or another one. Each
is one edit, undone as one.

**The column's boxes.** `columnBoxes(plan)` gives the column as a tool shows it, between Start and
End: a list of **boxes**, in order, each either
- `{ kind: "tipGroup", key, tipType, probes, stages }`: an ordinary tip group, as `tipGroups` gives
  it (its stages owned by no randomization); or
- `{ kind: "randomization", id, tipGroups }`: a randomization, with the tip groups of its stages
  (in stage order; each holding one or more of its stages, as its sources share tips, and none of
  another's: section 3, "Sharing tips"), or `[]` while it has none; or
- `{ kind: "transferTable", id, tipGroups }` (2026-11-05): a transfer table, with the tip groups of
  its stages, in stage order, each holding exactly one of its stages (section 3, "Transfer
  tables"). A transfer table always has stages; or
- `{ kind: "mixingBox", id, tipGroups }` (2026-11-11): a mixing box, with the tip groups of its mix
  steps, in stage order, each holding exactly one of its mix steps (section 3, "Mixing boxes"). A
  mixing box always has mix steps.

Every tip group of the plan is in exactly one box. A randomization without stages is placed where
it sits (section 3, "Randomizations"): just before the box whose first stage is its `beforeId`, or
last for `null`; several at one place in the order of `randomizations`. (This is the order the
page's Stages column already shows; the page takes it from here, so there's one copy of the rule.)

**Items** (`docs/glossary.md`), the things a move or copy takes, each one of:
- `{ kind: "stage", id }`: a stage (a mix step included);
- `{ kind: "tipGroup", id }`: an **ordinary** tip group (one in a `"tipGroup"` box, not one of a
  randomization's own), named by its first stage's ID (an ID, not `START`, so it names the same
  group however the tips are keyed);
- `{ kind: "randomization", id }`: a randomization;
- `{ kind: "transferTable", id }` (2026-11-05): a transfer table;
- `{ kind: "mixingBox", id }` (2026-11-11): a mixing box.

A list of items is taken in **column order**, whatever order it's given in. A stage in a tip group or
randomization that's also listed is part of it already, so it's left out; an item listed twice
counts once.

**Places**, where they go, in terms of `columnBoxes` of the plan as it was before the edit:
- `{ kind: "between", index }`: between boxes, just before box `index` (`0` above the first box;
  the number of boxes, below the last);
- `{ kind: "inTipGroup", index, position }`: inside the ordinary tip group that is box `index`,
  just before its stage at `position` (`0` at its top; the number of its stages, at its bottom);
- `{ kind: "inTransferTable", index, position }` (Andy, 2026-11-05): inside the transfer table that
  is box `index`, just before its stage at `position` (`0` at its top; the number of its stages, at
  its bottom). Only for that transfer table's own stages (below, "Moving inside a transfer table").

A place may point at something that's itself being moved. It then means:
- `inTipGroup`: just before the first stage of that group, at `position` or after it, that isn't
  being moved; or at the group's end if there's none. `inTransferTable` likewise, within the
  transfer table.
- `between`: just before the first box, at `index` or after it, that isn't being moved and isn't
  left with no stages by the move; or below the last box if there's none. (A randomization that
  hasn't run is a box with no stages of its own: it stays, and counts.)

**The container rule** (ADR 0014; `docs/glossary.md`): **containers** are ordinary tip groups,
randomizations, transfer tables and mixing boxes; stages (mix steps included) are what goes inside
them. A transfer table follows every rule written here for a randomization, except where it says
otherwise, and a mixing box follows every rule written here for a transfer table, except where it
says otherwise. Its two exceptions: **no moving inside** (below: its order is worked out, not
chosen), and **its editing lock**: `changeStageSettings`, `setStageMix`, `setTipType` and
`setTipProbes` are refused on its mix steps and their tip changes, where a transfer table's stages
allow them (section 3, "Mixing boxes").
- A tip group moved or copied brings its tip change (tip type and probes) and its stages, in order.
- A randomization moved or copied brings all of itself: its sources, wells to fill, seed, volume,
  settings, tips, and its stages, in its tip groups as they were (stages sharing tips still share
  them; none shares tips with a stage outside it).
- A tip group, randomization, transfer table or mixing box goes only **between** boxes. A place
  inside a tip group is refused for a list holding one, with one message naming all four (section
  5; since 2026-11-11 it names transfer tables and mixing boxes too).
- A transfer table moved or copied brings all of itself: its `table`, `sources`, and its stages,
  each on tips of its own as they were (its settings and tips are its stages').
- A mixing box moved or copied brings all of itself: its `way`, and its mix steps, each on tips of
  its own as they were (its wells and tips are its mix steps').
- Stages put **inside** a tip group join it, in their column order, and use its tips. Put at its
  top, the first of them becomes the group's first stage, and the group's tip change moves onto it
  (so a group keeps its tips whichever stage is first).
- Stages put **between** boxes keep the tips they had: each run of consecutive stages (in column
  order) that came from one tip group becomes one new tip group, loading that tip group's tip type
  and probes. This holds for a randomization's tip groups too (copied stages from one of them, now
  ordinary stages, form one tip group; since 2026-11-05 such a group may hold several stages). When
  pasting, "came from one tip group" is the copied stages' `group` (below).
- The tip group a stage leaves **keeps its tips**: if its first stage left, its tip change moves
  onto its new first stage. A tip group left with no stages is gone, and its tip change with it.
- A tip group that's the place stages are put into is never left empty, even if all its own stages
  are being moved, so it keeps its tips: its tip change moves onto its first stage after the edit.
- After the edit, the first stage's tips are the `START` ones, as always (section 3, "Tip changes
  and tip groups"); so moving a tip group to the top makes its tips the `START` tips, and the group
  that was first gets a tip change of its own loading the tips it had.

**Moving** (`moveItems(plan, items, place)`) keeps every stage's ID, name, settings and transfers;
only where things are changes: `stageOrder`, `tipChanges`, the operation list's order (its blocks
follow the stage order, ADR 0011, each stage's transfers in the same order as before), and the
randomizations' places. A stage owned by a randomization can't be moved on its own (ADR 0014): a
list holding one whose randomization isn't listed too is refused; nor can a mix step owned by a
mixing box, to any place (section 3, "Mixing boxes"). **Nothing changes** when the new
`stageOrder`, `tipChanges` (tip types and probes by key) and `randomizations` (compared in column
order) would all equal the old ones: then the same plan object is given back, with `randomizations`
as it was (from the review of the build, 2026-11-02: a list only out of column order isn't a change
the user made). (Moving a tip group's last stage between boxes
just below its group does change something: it becomes a tip group of its own, with the same tips,
so the group splits.)

**Moving inside a transfer table** (Andy, 2026-11-05): a transfer table's stages can be moved to
another place **inside the same transfer table** (an `inTransferTable` place), never out of it. Its
stages are tip groups of one stage each, so moving a stage moves its tip change with it. The list of
items must be stages of that one transfer table only (any other item, or a stage of another
transfer table, with an `inTransferTable` place is refused). The move:
- puts the moved stages, in their column order, just before the place's stage, keeping each one's
  ID, name, settings, transfers and its own tip change (one that becomes the plan's first stage
  takes the `START` tips set to its tips, as updating does, and the stage that was first gets a tip
  change of its own loading the tips it had);
- **moves their columns in `table` to match**, so the column order and the stage order stay one
  thing: each moved stage's column (the one whose trimmed header is its component) is taken out of
  the grid, and put back, in the same order, just before the column of the stage at the place (or,
  at the bottom, just after the column of the transfer table's last stage that isn't moved).
  Columns that make no stage, and blank-header columns, stay where they are among the others; the
  label column never moves;
- sets `stages` in the new order, and a randomization whose `beforeId` was the table's old first
  stage (sitting above it, run or not) now has its new first stage; nothing else changes. So the transfer table **doesn't go out of
  date**: its columns draw on what their wells hold just before it, which a reorder doesn't change.
A move giving the same order gives back the same plan. Outside its table, a transfer table's stage
can't be moved (as below).

**The operation list after a move** is rebuilt: a new operation list holding every stage's
transfers, stage by stage in the new stage order, each stage's in the order it had, added with the
operation list's own `add`. So each transfer's position may change, and its stage, source,
destination and volume don't.

**Copying** (`copyItems(plan, items, place)`) puts copies at the place and leaves the originals.
It's the same as `pasteItems(plan, copyOf(plan, items), place)`:
- `copyOf(plan, items)` gives the items as **copied items**: plain data (JSON, below), independent
  of this plan's IDs, so they can be kept and pasted later, here or into another plan.
- `pasteItems(plan, copied, place)` puts them at the place, following the container rule.
- Each copied stage is a **new stage** (a new ID from the stage list), with the same name, settings
  and transfers. A copy of a stage owned by a randomization is an ordinary stage, owned by none.
- A copied transfer table is a **new transfer table** (2026-11-05): the next free ID (`t` and one
  more than the largest number in use), the copied `table` and `sources`, and the copies of its
  stages as its `stages`, each with its component and on tips of its own loading the tips it had.
  It fills the same labeled wells as the original (Andy, 2026-11-05: as a copied randomization
  does), so it usually makes overfills, shown as any others. Copies of its stages copied alone are
  ordinary stages, owned by nothing, as a randomization's are.
- A copied mixing box is a **new mixing box** (2026-11-11): the next free ID (`m` and one more than
  the largest number in use), the copied `way`, and the copies of its mix steps as its `stages`, each
  with the same name, settings and mixed wells, on tips of its own loading the tips it had. It mixes
  the same wells as the original (as a copied transfer table fills them). A copy pasted where its
  wells hold something else, or in another plan, may be out of date, as a plan file can be. Copies of
  its mix steps copied alone are ordinary mix steps, owned by nothing.
- A copied randomization is a **new randomization**: the next free ID (`r` and one more than the
  largest number in use, as `addRandomization` gives), a new name as `addRandomization` gives
  (`Randomization` and the smallest number free among the plan's randomizations and those made
  earlier in the same paste; a copy never takes the original's name, which copied items don't
  hold; 2026-11-08), the copied values, and the copies of its
  stages as its `stages`, each with its source's well, in the same tip groups as the original's
  (a stage that started new tips starts new tips loading the tips it had; one that shared the tips
  of the stage before it shares the copy's), each keeping its settings. A copy of a run
  randomization has `null` `settings`, `tipType` and `probes`, as the original has (since
  2026-11-05, item 20). Its `beforeId` follows
  from where it lands. The box just below it already starts a tip group (it's between boxes), so it
  keeps its own tips. Stages left over from its last run (section 3, "Randomizations": a source
  taken out, not run again) are copied too, as the plan holds them.
  It fills the same wells as the original (Andy, 2026-11-01: that's what copying means), so it
  usually makes overfills, shown as any others.

**Copied items** are JSON, so a tool can put them on the system clipboard as text:

```js
{
  format: "biomek-tools copied items",
  version: 7,
  items: [
    { kind: "stage", stage, tips, group },   // tips: the tip change of the tip group it came from
    { kind: "tipGroup", tips, stages: [stage, …] },
    { kind: "randomization", randomization, stages: [{ labware, well, stage, tips }, …] },  // tips may be null
    { kind: "transferTable", transferTable, stages: [{ component, stage, tips }, …] },      // version 4
    { kind: "mixingBox", mixingBox, stages: [{ stage, tips }, …] },                         // version 6
  ],
}
```

A transfer table's **`transferTable`** holds its `table` and `sources`, and its **`stages`** each
owned stage's component, the stage itself, and the tips of its tip group (never `null`: each starts
its own).

**Copied items version 8** (2026-12-28, option C, item 36): every stage's `settings`, and a
randomization's `settings` when given, have the five settings (`stage-list.md`). `copyOf` writes
version 8; `pasteItems` reads versions 1 to 8. **Every place copied items hold settings** (from the
specification review of 2026-12-15): a stage item's `stage.settings`; each of a tip group item's
`stages[]`' `settings`; a randomization item's `randomization.settings` (when not `null`) and each
of its `stages[]`' `stage.settings`; each of a transfer table item's `stages[]`' `stage.settings`;
and each of a mixing box item's `stages[]`' `stage.settings`. At each, **before anything checks
them**, the settings go through `old-settings`' `toCurrentSettings` (`old-settings.md`) with the
form the copy's version wrote: **versions 1 to 6** `"gpV1"` (GP_v1's names, six settings),
**version 7** `"gpV2"` (the eight settings of 2026-12-15, as #160's and #161's builds wrote them),
**version 8** `"current"` (only former mode and type names replaced). A value at one of these
places that isn't an object is left to the checks that follow, as `toCurrentSettings` returns it
unchanged. A translation refused (an end matching no mode, a mix step matching no type) refuses the
paste, changing nothing, with `Can't paste: item 2: stage 1: ` (the stage's place among the item's
stages, from 1, or `the randomization's settings: ` for a randomization's own) and its message. So
a copy made before 2026-12-28 pastes with the modes it had. **Kept from version 7:** a version 1 to
6 copy whose stage or randomization `settings` is an object holding `sourceAspirateSpeed` or
`destinationDispenseSpeed` is refused first, with the form message, unchanged (`Can't paste: item 2
isn't a stage, tip group or randomization as the transfer designer copies them.`): it holds
something its version never held. Nothing else in the form changes from version 7.

**Copied items version 7** (2026-12-15, GP_v2 names and speeds, item 36): every stage's `settings`,
and a randomization's `settings` when given, had the eight settings (four Biomek names and two
speeds). `copyOf` wrote version 7 until version 8 (above).

**Copied items version 6** (2026-11-11, mixing boxes, item 34): items may be mixing boxes, each
`{ kind: "mixingBox", mixingBox, stages }`: `mixingBox` holds its `way` only (`{ way }`), and
`stages` each of its mix steps, in order, as `{ stage, tips }`, `stage` a stage as copied (its name,
settings and transfers) and `tips` its tip group's (never `null`: each starts its own). `copyOf`
wrote version 6 until version 7 (above); `pasteItems` reads versions 1 to 8. A mixing box item in a version 1 to 5 copy is
refused with the form message, unchanged (`Can't paste: item 2 isn't a stage, tip group or
randomization as the transfer designer copies them.`). A pasted mixing box is checked as
`setMixingBoxes` checks a plan file's (`way` one of `MIXING_WAYS`, each stage a mix step with at
least one mixed well, named `Mix 1 of N` … by its place, no well in two of its mix steps, every mix
step's tips the same), with the messages prefixed `Can't paste: item 2: `. Whether its mix steps
match what it would make now isn't checked: one pasted where its wells hold something else is out
of date. Nothing else in the form changes from version 5.

**Copied items version 5** (2026-11-05, a randomization's settings on its stages, item 20): the
same form as version 4, except that a randomization's `settings`, `tipType` and `probes` are
`null` when it has owned stages in the copy, and given when it has none, as in a plan (section 3,
"Randomizations"). `copyOf` wrote version 5 until version 6 (above); `pasteItems` reads versions 1
to 6. **In a version 1
to 4 copy**, a randomization with owned stages has its `settings`, `tipType` and `probes` checked as
before and then **dropped** (`null`), since its stages and their `tips` hold them; one without
stages keeps them. A version 5 copy breaking the rule is refused with the form message (`Can't
paste: item 2 isn't a stage, tip group or randomization as the transfer designer copies them.`).
A pasted randomization's stages keep the settings and tips they were copied with.

**Copied items version 4** (2026-11-05, transfer tables): items may be transfer tables. `copyOf`
wrote version 4 until version 5 (above); `pasteItems` reads versions 1 to 5, and a transfer table item in a version 1 to 3
copy is refused with the form message, unchanged (`Can't paste: item 2 isn't a stage, tip group or
randomization as the transfer designer copies them.`; kept as it is in every version so existing
copies and tests keep their wording). A pasted transfer table is checked as `setTransferTables`
checks a plan file's (its `table`'s and `sources`' form, each stage's component one of its table's
headers, trimmed, none twice: the same rule a plan file's gets), with the messages prefixed `Can't
paste: item 2: `. Since 2026-11-06 (item 24) its `sources` keys are names, so none is refused or
dropped for naming no component in this plan; a column whose name is neither a component nor a
label in this plan has a problem, so the pasted transfer table is out of date (copied from a plan
with a component or label this one lacks). (Until 2026-11-06 such keys were dropped.)
Whether its stages match what it would make isn't checked: a copy pasted where its sources hold
something else is out of date, as a plan file can be.

where a stage entry's **`group`** numbers the tip groups its stages came from, from 1, in column
order, so stages with the same number came from one tip group (from the build, 2026-11-02: without
it, two stages copied from different tip groups with the same tips couldn't be told apart, and a
paste would join them where a move keeps them apart); a **stage** is `{ name, settings, transfers:
[{ source, destination, volume }, …] }` (its
transfers in order, each well `{ labware, well }`), **tips** is `{ tipType, probes }`, and a
randomization's **randomization** holds its `sources`, `fill`, `seed`, `volume`, `settings`,
`tipType` and `probes` (each source with its `sharesTips` from version 3), and its `stages` give
each owned stage's source well with the stage itself and, for a stage that starts a tip group, the
tips of that tip group, or `null` for a stage that shares the tips of the stage before it (from
version 3; the first entry's `tips` is never `null`).
`items` is in column order, as `copyOf` gives it.

**Copied items version 3** (2026-11-05, shared tips): each randomization's sources have
`sharesTips`, and an owned stage's `tips` may be `null`. `copyOf` wrote version 3 until version 4
(above); `pasteItems` reads versions 1 to 4. In version 1 and 2 copies, each source that is an object must not have
`sharesTips` (one that has it is refused with the form message, `Can't paste: item 2 isn't a stage,
tip group or randomization as the transfer designer copies them.`, as a plan file version 6 to 9
refuses it; a source that isn't an object is left to `setRandomization`'s checks), and is then read
with `sharesTips` `false`; every owned stage's `tips` must be an object, as before. In version 3,
**whether its stages share isn't checked against its sources**, as for plan files: a copy whose
sources' `sharesTips` disagree with which owned stages have `tips` `null` (e.g. A2 sharing but its
stage with tips of its own, or the reverse) pastes, with its stages in the tip groups the copy
gives, and the pasted randomization is out of date, so Update brings them together. In version 3, a randomization's sources
must have exactly `labware`, `well`, `replicates`, `filler` and `sharesTips` (checked by
`setRandomization`'s rules), and its first owned stage's `tips` can't be `null`
(`Can't paste: item 2 isn't a stage, tip group or randomization as the transfer designer copies
them.`, the form message).

**Copied items version 2** (2026-11-02, with several filler wells): the same form as version 1,
whose randomizations may have several filler wells. `copyOf` wrote version 2 until version 3
(below); `pasteItems` reads versions 1 and 2 with the same checks, so a build that knows only version 1 refuses a copy holding
several filler wells as newer, rather than with a confusing message (as plan files go to version
8).

**Pasting checks everything**, as opening a plan file does (ADR 0010): copied items may come from
another plan or the system clipboard, so they're never trusted. `pasteItems` refuses, changing
nothing, anything that isn't copied items in this form (version 1, 2, 3, 4, 5, 6 or 7), and checks every value with
the rules of the edit that would make it: names (`renameStage`), settings (`changeStageSettings`),
transfers (`addTransfer`: wells on this plan's deck, the stage rule, a mix step's wells), tips
(`setTipType`, `setTipProbes`), a randomization's values (`setRandomization`) and its stages (as
`setRandomizations` checks a plan file's: no well twice, none a mix step; a stage's well needn't be
one of its sources, since a plan may hold a stage left over from the last run), with their own
messages, prefixed `Can't paste: item 2: ` (e.g. `Can't paste: item 2: "Z99" isn't a well on Plate1.
Its wells are A1 to H12.`).

**Where randomizations sit afterwards.** After any move or paste, `transferTables` is in column
order (2026-11-05), `mixingBoxes` is in column order (2026-11-11), and `randomizations` is in column order, each one with stages has its `beforeId` set to the stage just after its last stage (or
`null`), and each without stages has its `beforeId` set to the first stage of the next box below
it that has one (or `null`), so section 3's rules about where a randomization sits keep holding.

**What's given back.** `moveItems`, `copyItems` and `pasteItems` each give `{ plan, placed }`:
`placed` is the moved or pasted things, as items of the new plan, in column order (copies by their
new IDs), so a tool can select them.

### Deleting
(Andy, 2026-11-11; roadmap, item 32 of v0.2.0.) **`deleteItems(plan, items)`** takes several things
out of the plan at once, as **one edit**, for a tool's Delete and Cut: anything that can be
selected in the column, the **items** of "Moving and copying" above (`docs/glossary.md`), in any
mix:
- **a stage** (a mix step included): as `removeStage` removes it, its transfers with it, and its
  tip change moved to the next stage of its group when it was the group's first (section 3,
  "Stages");
- **an ordinary tip group** (`{ kind: "tipGroup", id }`, its first stage's ID): every one of its
  stages, and its tip change with them;
- **a randomization**: as `removeRandomization` removes it, with every stage it owns;
- **a transfer table**: as `removeTransferTable` removes it, with every stage it owns;
- **a mixing box** (2026-11-11, once deleting and mixing boxes were both built; roadmap, item 34):
  as `removeMixingBox` removes it, with every mix step it owns, a whole container as a transfer
  table is.

The list is taken as `moveItems` takes it: in column order, a stage of a listed tip group (or
randomization, transfer table or mixing box) left out as part of it already, and an item listed twice counted
once; checked with the same messages (`deleteItems` uses the word `delete`, as `copyOf` uses
`copy`). Then it's refused, changing nothing:
- **a stage of a randomization, a transfer table or a mixing box, without its owner** in the list
  (Claude's choice, 2026-11-11: its stage is one source's, one column's or one group's, so it
  changes only through its randomization, table or mixing box, as `removeStage` already refuses
  it): `Stage 5, “Drug A”, belongs to a randomization: delete the whole randomization, or change it
  in its card.` / `Stage 3, “Media”, belongs to a transfer table: delete the whole transfer table,
  or change it in its wizard.` / `Stage 7, “Mix 1 of 3”, belongs to a mixing box: delete the whole
  mixing box, or change it in its wizard.` (the first such stage in column order);
- **every stage of the plan** (a plan needs at least one; Claude's choice, 2026-11-11, as
  `removeStage` refuses the only stage): `That's every stage in the plan, and a plan needs at least
  one. Leave one stage, or add a new one first.` A randomization that hasn't run has no stages, so
  it counts nothing here, and deleting only such randomizations is fine.

Everything else is deleted, as these edits would do it one after another: randomizations,
transfer tables and mixing boxes first, in column order, then the stages left, in column order. So:
- **Tips:** a tip group whose first stage goes but whose other stages stay keeps its tips (the
  rule in "Stages"); a tip group whose stages all go is gone, with its tip change. When the plan's
  first tip group goes, the first stage left takes the `START` tips set to the tips it had (section
  3, "Tip changes and tip groups"), as it always does after stages are removed; so deleting the
  first tip group never changes the tips of the group that becomes first.
- **Randomizations' places:** a randomization that hasn't run and sat before a deleted stage moves
  to the next stage, as `removeStage` moves it; the stage just after a run randomization keeps
  tips of its own, as `removeStage` keeps them (section 3, "Randomizations").
- **Nothing is kept** of what's deleted: it's the caller's to keep (a tool's trash, `trash.md`).

It gives `{ plan, removed, deleted }`: the new plan; `removed`, how many stages were taken out (a
randomization's, a transfer table's and a mixing box's included; for a tool's message); and `deleted`, the items
deleted, in column order, as the list was taken (stages of listed containers left out, repeats
once), so a caller can keep each one (`trash.md`).

**Joining a tip group to the one above** isn't a delete: it's `removeTipChange` (section 3, "Tip
changes and tip groups"), unchanged.

### Moving wells
(Andy, 2026-11-02; roadmap, item 12 of v0.2.0.) A reservoir warped in the autoclave in an earlier
experiment, and some troughs couldn't be used, so different wells were used than planned. **Moving
a well** puts everything the plan does with one well onto another, so the plan does the same as
before from a different well, and the files the tool writes name the wells actually used. It's one
edit, undone as one.

**A well in use** (`isWellUsed(plan, well)`; `docs/glossary.md`) is a well the plan names anywhere:
- in its starting contents;
- as the source or destination of a transfer (a mix step's mixed wells included);
- in its well labels;
- in a randomization: as a source, a well to fill, or the well of one of its stages;
- in a transfer table: as one of a column's source wells (2026-11-05).

**What can move** (`moveWell(plan, from, to)`): one well at a time, `from` and `to` each `{ labware,
well }`, on any labware, not only between troughs (Andy: every well is the same to the tool, so
limiting it would only add a special case). `from` must be in use; `to` must not be (a move never
swaps or merges two wells' uses: Andy, 2026-11-02; swapping would put the other well's liquid into
the warped one, and merging mixes two liquids in one well). A randomization's **well to fill**
(`isWellToFill(plan, well)`) can't be moved (Andy, 2026-11-02): wells to fill are kept in deck order
(section 3, "Randomizations"), so a moved one could change its place in the pool, and a later run
would give different wells even with the same seed. A randomization's **sources** can be moved:
they keep the order given, so a moved source keeps its place, and the same seed gives the same
wells.

**What a move changes:** `from` is replaced by `to` wherever the plan names it, and nothing else
changes:
- **starting contents:** `from`'s entry becomes `to`'s, in the same place in the list, with the same
  components;
- **transfers:** each transfer from or into `from` (a mix step's mixed well: both ends) gets `to` in
  its place, with the operation list's `replace`, so every transfer keeps its place, stage and
  volume, and every other stored transfer is shared;
- **well labels:** `from`'s label becomes `to`'s, placed exactly as removing `from`'s label and then
  giving `to` that label with `setWellLabel` would place it (so `to` comes last among its labware's
  labeled wells, and a labware new to `wellLabels` comes last in it; plan files write them in that
  order); a labware left with no labeled wells is left out of `wellLabels`;
- **randomizations:** each source at `from` gets `to` (keeping its place, replicates, filler and
  `sharesTips`), and
  so does each of its stages' entries at `from`; wells to fill never change (above). A stage's name,
  given when its randomization ran, stays as it was;
- **transfer tables** (2026-11-05): each source well at `from` gets `to`, keeping its place in its
  list. Its table doesn't change: its destinations are found by label, which moves with the well.
- **mixing boxes** (2026-11-11): nothing: a mixing box stores no wells, and its mix steps' mixed
  wells move as any transfers do (above), its own refusals skipped (section 3, "Mixing boxes"). It
  may then be out of date, if the new well's place in probe order groups its wells differently.

Since `to` wasn't in use, every rule the plan kept still holds with it in `from`'s place (the stage
rule, a mix step's wells, no well twice in a randomization), so nothing else is checked. A move may
cause **contents problems**, such as a trough's contents moved into a plate well that holds far
less; they're found and reported as any edit's are (section 3, "Contents problems"), and the file
writer refuses the plan until they're fixed.

### Configuration
Two files in `config/` (ADR 0009), which this module's tests check:
- **`config/pipetting-modes.js`** exports `PIPETTING_MODES`: a list of
  `{ name, technique, mixingTechnique, pairedSource, pairedMixingSource, liquidType, speed, ends, touchesLiquid }`, e.g.
  `{ name: "Slow", technique: "Transfer_Submerged_v1", mixingTechnique: "Transfer_Submerged_Mix_v1", pairedSource: null, pairedMixingSource: null, liquidType: "Fluids", speed: 50, ends: ["source", "destination"], touchesLiquid: true }`.
  `name`, `technique` and `liquidType` are names; `mixingTechnique` is a name different from
  `technique`, or `null` if the mode can't mix; `liquidType` also follows Biomek's rule for liquid
  type names (letters, digits and underscores, starting with a letter; B56358AF, 9-4); `ends` is a
  non-empty list of `"source"` and `"destination"`, each at most once. `speed` (added 2026-12-15;
  ADR 0026) is the mode's speed in µL/s, a number above 0: the aspirate speed when the mode is used
  at the sources, the dispense speed at the destinations. **`pairedSource` and
  `pairedMixingSource`** (added 2026-12-28, roadmap item 36, decision 7a): the techniques a row
  dispensing in this mode must use at the source, without and with a source mix, or `null` for no
  pair (section 3, "Pipetting modes"; `biomek-settings.md`): each a name or `null`; a pair only on
  a mode usable **only** at the destination (`ends` `["destination"]`); `pairedMixingSource` not
  `null` only when `pairedSource` isn't; and neither equal to any `technique` or `mixingTechnique`
  of a mode usable at the source (a pair is its own technique, so a source's Biomek technique can
  always be told from its own mode's). No two modes share a name; for each end, no technique,
  liquid type and speed appear together twice among its modes' `technique`s and
  `mixingTechnique`s (so a stage saved by an older build, which held these values, can be read back
  as one mode, `old-settings.md`); and each end has at least one mode. **The lab's modes** (GP_v2,
  Andy, 2026-12-15 and 2026-12-28; `biomek.md`): all four use liquid type `Fluids`; Slow (`speed`
  50), Medium (150) and Fast (250) use `Transfer_Submerged_v1`, and `Transfer_Submerged_Mix_v1` for
  mixing, with no pair; Non-Contact (150, destination only) uses **`Transfer_Above_v2`** (until
  2026-12-28 `Transfer_Above_v1`, which is being deleted, `biomek.md`), can't mix (`null`), and pairs
  the source with `Transfer_Above_v2`, or `Temp_Transfer_Above_Mix_v2` when the source mixes. The
  speeds keep what GP_v1's liquid types gave (Non-Contact used Medium's). The technique names are
  written only here and in `config/mixing.js`, so a new version of a technique (`_v2`) is a change
  to `config/` alone (Andy, 2026-12-15), with the old name added to `config/former-names.js` (below).
  `touchesLiquid` (added 2026-11-08, item 27; ADR 0021) is `true` if pipetting
  in the mode touches the liquid in the well, `false` if not; a mode usable at the source must have
  `true`, and a mode with `false` can't mix (`mixingTechnique` `null`). Slow, Medium and Fast
  `true`, Non-Contact `false` (`biomek.md`). This module doesn't use it; `biomek-settings` does
  (`destinationTouchesLiquid`, for `possible-contamination`). It replaces `config/techniques.js` and
  `config/liquid-types.js`, which are removed (Andy, 2026-10-26: each name is then written once).
  The names are the ones used in the general-purpose method, GP_v2 since 2026-12-15 (`biomek.md`).
  It also exports `DEFAULT_PIPETTING_MODE`, the name of the mode a new plan's stage uses at both
  ends, e.g. `"Medium"`; it must be a mode usable at both ends. The file's header comment describes
  the two new properties, and its comment on the lab's modes says Non-Contact's pair is why a
  Non-Contact row says `Transfer_Above_v2` at both ends. **Build notes:** the header comment
  today names things that no longer exist; the builder removes or rewrites each: the reference to
  `transfer-designer.md`, "Plans made for GP_v1" (now "Settings saved by older builds" and
  `old-settings.md`), and the sentences saying a stage's technique, liquid type and speed are
  matched or stored (a stage stores the mode's name).
- **`config/tip-types.js`** exports `TIP_TYPES`: a non-empty list of tip type names, e.g.
  `["BC230", "BC1070"]`, each a name, none repeated.
- **`config/mixing.js`** (new) exports `DEFAULT_MIX`: the mix an end gets when mixing is switched
  on, `{ share: 90, times: 3, speed: 400 }` (90% of the well, 3 times, at 400 µL/s; Andy,
  2026-10-29). It must be a mix the stage list accepts (`stage-list.md`). It also exports
  (2026-12-28, roadmap item 36, decision 7d; **replacing `MIX_STEP_MODE`**, which is removed):
  **`MIX_STEP_TYPES`**, the types of mix, in the order a menu lists them, each
  `{ name, technique, usesMix }`: `{ name: "Standard", technique: "Mix_Only_v1", usesMix: true }`,
  then `T1` to `T5`, each `{ name: "T1", technique: "T1", usesMix: false }` and so on (Andy,
  2026-12-17 and 2026-12-28; `biomek.md`). `name` is what a menu shows and a mix step stores;
  `technique` the Biomek technique at both ends of its rows, exactly as in Biomek Software;
  `usesMix` whether it reads the destination mix from the worklist (Standard does; T1 to T5 read no
  variables). Names and techniques are names, unique among the types; no type's technique is any
  pipetting mode's `technique`, `mixingTechnique`, `pairedSource` or `pairedMixingSource`, so a mix
  step's row is never read as a transfer stage's, and an older build's stage can be told apart
  (`old-settings.md`). **`MIX_STEP_LIQUID_TYPE`**, the liquid type of every mix step's rows at both
  ends, `"Fluids"` (it doesn't matter, since each type's technique has fixed speeds and Standard's
  mix speed comes from the worklist; Andy, 2026-10-29 and 2026-12-15), following Biomek's rule.
  **`DEFAULT_MIX_STEP_TYPE`**, the type of a new mix step with none to copy and of a mixing box
  whose draft gives none, `"Standard"`: a type with `usesMix` `true`, so a new mix step mixes with
  `DEFAULT_MIX` as before. **Build notes:** the builder removes the header comment's and the
  constant's comments about `MIX_STEP_MODE` (that a mix step "uses MIX_STEP_MODE at both ends",
  the list of which tests check `MIX_STEP_MODE`, and its own comment block), and any mention of
  `fromGpV1Settings` in either config file. The file's header comment says what each is for and that this module's
  tests check them. And `MIX_STEP_VOLUME`, a mixed well's
  placeholder transfer volume in µL, `1` (Andy, 2026-10-30), a number above 0; and
  `MIX_VOLUME_TOLERANCE` (new, 2026-11-11, item 34, decision A), how far apart, in percent of the
  smallest, the volumes in one mixing box mix step may be: `10` (Andy, 2026-11-11), a number above
  0 and below 100 (section 3, "About the same volume"; below 100 so a well holding twice another's
  volume is always out of tolerance with it, which the tests' plan relies on). The build adds it to
  the file with a comment of its own, as the file's other values have, and updates the file's
  header comment to say what it's for (mixing box mix steps hold wells of about the same volume)
  and that the transfer-designer module's tests check it. (The file also holds `SHORT_MIX_SHARE`, which the
  `mix-volumes` module's tests check; `mix-volumes.md`.)
- **`config/former-names.js`** (new, 2026-12-28, roadmap item 36, decision 6): the names older
  plans, copies and browser copies may hold, and what each became, so **a rename is a change to
  `config/` only** (the new name in `pipetting-modes.js` or `mixing.js`, the old one added here). Read
  by `old-settings` (`old-settings.md`); checked by this module's tests, since it describes modes
  and types. Data only (ADR 0009). It exports:
  - **`GP_V1_NAMES`** (moved from this module, where it was a constant from 2026-12-15): GP_v1's
    technique and liquid type pairs, each with what it stands for, as a list of
    `{ technique, liquidType, mode, mixes }` or `{ technique, liquidType, mixType }`:

    | GP_v1 technique | GP_v1 liquid type | Stands for |
    |---|---|---|
    | `Operation` | `Slow` | `mode: "Slow"`, `mixes: false` |
    | `Operation` | `Medium` | `mode: "Medium"`, `mixes: false` |
    | `Operation` | `Fast` | `mode: "Fast"`, `mixes: false` |
    | `OperationMix` | `Slow` | `mode: "Slow"`, `mixes: true` |
    | `OperationMix` | `Medium` | `mode: "Medium"`, `mixes: true` |
    | `OperationMix` | `Fast` | `mode: "Fast"`, `mixes: true` |
    | `NonContact` | `Medium` | `mode: "Non-Contact"`, `mixes: false` |
    | `MixOnly2` | `Medium` | `mixType: "Standard"` (a mix step's end) |

    These are the names `config/pipetting-modes.js` and `config/mixing.js` held from 2026-10-28 to
    2026-12-15 (the general-purpose method GP_v1 was built with them on 2026-10-27, `biomek.md`).
    **Fixed history: never edited** (the file's comment says so): it records what old files hold,
    which never changes. A mode or type it names that is later renamed is found through the former
    names below.
  - **`FORMER_TECHNIQUES`**: each technique name a version 15 plan file (or version 7 copy) may hold
    that Biomek no longer has, with the current technique it became: `{ Transfer_Above_v1:
    "Transfer_Above_v2" }` (Andy, 2026-12-16 and 2026-12-28, decision 5: `Transfer_Above_v1` is being
    deleted, so plans naming it open with v2).
  - **`FORMER_MODE_NAMES`** and **`FORMER_MIX_TYPE_NAMES`**: each former name of a pipetting mode,
    or of a type of mix, with its current name; both `{}` today (no mode or type has been renamed).
  **The config checks** (section 6): every value of the three maps is a current name (a technique,
  mixing technique or pair of a mode, or a type's technique; a mode's name; a type's name), and no
  key is a current name (a former name still in use would be ambiguous); every mode or type that
  `GP_V1_NAMES` stands for is a current name or a key of `FORMER_MODE_NAMES` or
  `FORMER_MIX_TYPE_NAMES`; and none of `GP_V1_NAMES`' techniques or liquid types is a current
  technique (of a mode, a pair or a type) or liquid type, since Biomek's GP_v2 project no longer has
  them (a plan holding one would write files GP_v2 refuses).
- **`config/tip-types.js`** also exports `DEFAULT_PROBE_COUNT`: how many probes a new plan's first
  tips go on, the first that many (`probesFor`). A whole number from 1 to 8; `4` (Andy, 2026-10-30).
  It's in `config/` because it may change (CLAUDE.md, "No hard-coded configuration").
- **`config/concentration-units.js`** also exports, for stock tables (2026-11-05),
  `UNIT_SPELLINGS`: other ways of writing a unit that a stock table's header may use, each read as
  the configured unit it names, `{ uM: "µM", "μM": "µM", x: "×", X: "×", "g/l": "g/L", "mg/l":
  "mg/L", "cells/ml": "cells/mL" }` (`μM` with the Greek letter mu, U+03BC; `µM` in the units with
  the micro sign, U+00B5). This module's tests check it: every value is a `unit` of
  `CONCENTRATION_UNITS`, and no key is one (so a spelling never hides a unit). Andy, 2026-11-05: kept
  to these, so units are read strictly.

## 4. Interface
The module exports the functions and constants below. None changes the plan or the values it's
given; "returns the plan with …" means a new plan.

**Plans**
| Function | Returns |
|---|---|
| `emptyPlan()` | `{ plan, stageId }`: a plan with no components, starting contents, transfers, labels, well labels, randomizations, transfer tables or mixing boxes, no experiment name (`""`), one stage (`NEW_STAGE_NAME`, default settings), and `START` tips of the first tip type; and that stage's ID. |
| `setExperimentName(plan, name)` | the plan with the experiment called `name`, its spaces at the ends removed; `""` (or only spaces) gives no name. Throws if `name` isn't text, or isn't a valid experiment name (`checkExperimentName`, `file-writer.md`). An unchanged name gives the same plan back. |
| `defaultSettings()` | a stage's default settings (section 3, "Stages"). |
| `probesFor(count)` | the first `count` probes, e.g. `4` → `[1, 2, 3, 4]`. Throws unless `count` is a whole number from 1 to 8. |

**Pipetting modes**
| Function | Returns |
|---|---|
| `modesFor(end)` | the pipetting modes usable at `end` (`"source"` or `"destination"`), in `config/` order. |
| `modeSettings(end, name)` | the setting that stores mode `name` at `end`, to put in a stage's settings: `("source", "Slow")` → `{ sourceMode: "Slow" }`, `("destination", "Non-Contact")` → `{ destinationMode: "Non-Contact" }` (2026-12-28; until then the end's technique, liquid type and speed, and a third argument, `mixes`, which is removed). Throws if there's no such mode for that end. |
| `modeOf(end, settings)` | the mode's name stored in `settings` at `end` (`settings.sourceMode` or `settings.destinationMode`), or `null` for a mix step's settings. |
| `biomekSettings(settings)` | (re-exported from `biomek-settings`, unchanged, so a tool takes it from here) a stage's technique, liquid type and speed at each end (`biomek-settings.md`). |
| `canMix(settings, end)` | (re-exported from `biomek-settings`) whether `end` of a transfer stage with these modes can mix (section 3, "Mixing"). |

**Stages**
| Function | Returns |
|---|---|
| `NEW_STAGE_NAME` | (a constant) `"New stage"`. |
| `NEW_MIX_STEP_NAME` | (a constant) `"New mix step"`. |
| `stageOrder(plan)` | the stage IDs in stage order (the plan's `stageOrder`). |
| `stageNamed(plan, id)` | a stage as the messages name it, its place in the stage order and its name, e.g. `Stage 5, “Drug A”` (2026-11-05, item 20: so a tool naming a stage uses the same words). |
| `stageNamedInText(plan, id)` | the same for the middle of a sentence, e.g. `stage 5, “Drug A”` (exported 2026-12-31, item 37, for `run-folder.md`; its words don't change). |
| `FIRST_RUN_PROPERTIES` | (a constant) `["settings", "tipType", "probes"]`: a randomization's values for its first run, `null` once it has stages (section 3, "Randomizations"; 2026-11-05, item 20). |
| `addStage(plan, beforeId, { takeTips })` | `{ plan, id }`: the plan with a new transfer stage before stage `beforeId` (or last, for `null`), and its ID; its settings copied from the nearest transfer stage (section 3, "Stages"). `takeTips` defaults to `false`. Throws if `beforeId` isn't a stage or `null`. |
| `addMixStep(plan, beforeId, { takeTips })` | the same for a new mix step called `NEW_MIX_STEP_NAME`, its settings copied from the nearest mix step, or the default mix step settings (section 3, "Mix steps"). |
| `addStageWithNewTips(plan, beforeId)` | `{ plan, id }`: the plan with a new transfer stage before stage `beforeId` (or last, for `null`) in a tip group of its own, and its ID, as one edit (section 3, "Tip changes and tip groups"). Throws as `addStage` does. |
| `addMixStepWithNewTips(plan, beforeId)` | the same for a new mix step (as `addMixStep` makes it). |
| `isMixStep(plan, id)` | `true` if stage `id` is a mix step (its `mixType` isn't `null`); `false` for a transfer stage or an ID that isn't a stage. |
| `mixStepTypes()` | the names of the types of mix, in `config/` order, as a new list: `["Standard", "T1", "T2", "T3", "T4", "T5"]` today (2026-12-28). |
| `DEFAULT_MIX_STEP_TYPE` | (a constant) re-exported from `config/mixing.js`, e.g. `"Standard"`. |
| `mixStepTypeUsesMix(name)` | (re-exported from `biomek-settings`, unchanged; 2026-12-28) whether a mix step of type `name` takes a destination mix (`true` for Standard, `false` for T1 to T5). Throws for a name that isn't a type. |
| `mixStepType(plan, id)` | mix step `id`'s type of mix, e.g. `"T3"`. Throws if `id` isn't a mix step (`mixWells`' messages). |
| `setMixStepType(plan, id, type)` | the plan with mix step `id` of type `type`, its mixes following (section 3, "Mix steps"); the same plan if it's that type already. Throws if `id` isn't a mix step, it's a mixing box's mix step, or `type` isn't one of `mixStepTypes()`. In the REPL's `transfer-designer` topic. |
| `mixWells(plan, id, wells)` | the plan with mix step `id` mixing each of `wells` (each `{ labware, well }`, on the deck) it doesn't mix yet, as one edit; the same plan if it mixes them all already. Throws if `id` isn't a mix step, or a well isn't on the deck. |
| `unmixWell(plan, id, well)` | the plan without mix step `id`'s mixed well `well`. Throws if `id` isn't a mix step, or it doesn't mix `well`. |
| `renameStage(plan, id, name)` | the plan with stage `id` named `name` (the stage list checks it). |
| `changeStageSettings(plan, id, settings)` | the plan with stage `id`'s settings replaced (the stage list checks their form, then this module checks the names against `config/`, the mixing rule, a mix step's mixes and the kind; section 3, "Pipetting modes", "Mixing", "Mix steps"). |
| `setStageMix(plan, id, end, mix)` | the plan with transfer stage `id` mixing at `end` (`"source"` or `"destination"`) as `mix`, a mix or `null` (`stage-list.md`); nothing else changes (section 3, "Mixing"). Throws if `id` isn't a stage, it's a mix step, `end` isn't an end, the stage list refuses the mix, or `mix` isn't `null` and that end can't mix (`canMix`). |
| `canRemoveStage(plan, id)` | `true` if `id` is a stage and not the only one. |
| `removeStage(plan, id)` | the plan without stage `id` or its transfers; a tip change keyed by it moves to the next stage in the stage order when that stage has none (section 3, "Stages"), and otherwise goes. Throws if `canRemoveStage` is `false`. |
| `stageEnds(plan)` | for each stage with transfers, in run order, `{ stage, transfersDone }`: how many transfers have run when it ends, e.g. `[{ stage: "1", transfersDone: 4 }, { stage: "2", transfersDone: 8 }]`. |
| `stagesWithContentsProblem(plan)` | a `Set` of the IDs of stages with a contents problem of any kind (section 3). A problem of the starting contents (`operationIndex` `null`) names no stage. |
| `stagesWithMixProblem(plan)` | a `Set` of the IDs of stages with a mix problem (`mix-volumes.md`). |
| `DEFAULT_MIX` | (a constant) the default mix from `config/mixing.js`, e.g. `{ share: 90, times: 3, speed: 400 }`, frozen, re-exported so a tool takes all the transfer designer's configuration from one place. |

**Transfers**
| Function | Returns |
|---|---|
| `addTransfer(plan, transfer)` | the plan with `transfer` added to its stage (section 3, "Transfers"); the stage order is unchanged. Throws if the operation list refuses it (its message), a well isn't on the deck, or the stage isn't in the plan. |
| `addTransfers(plan, transfers)` | the plan with each of `transfers` added in turn, as one edit. Throws, adding none, if any can't be added. |
| `changeVolume(plan, position, volume)` | the plan with the transfer at `position` given `volume` (the operation list checks both). |
| `changeStageVolumes(plan, id, volume)` | the plan with every transfer of stage `id` given `volume`, as one edit, each keeping its position (section 3, "Transfers"; 2026-11-11). The same plan if every transfer's volume is `===` `volume` already. Added to the REPL's `transfer-designer` topic, beside `changeVolume`, in both of `scripts/repl.js`'s lists. Throws, in this order, if `id` isn't a stage, it's a randomization's or a transfer table's stage, it's a mix step, it has no transfers, or the operation list refuses `volume` (its message, as for `changeVolume`). |
| `removeTransfer(plan, position)` | the plan without the transfer at `position` (the operation list checks it); the stage order is unchanged. |
| `transfersIn(plan, id)` | stage `id`'s transfers, in order, each with its `position` added, e.g. `[{ type: "transfer", source: …, destination: …, volume: 50, stage: "2", position: 4 }]`. A stage without transfers, or an ID that isn't a stage, gives `[]`. |

**Tip changes**
| Function | Returns |
|---|---|
| `START` | (a constant) `"start"`. Re-exported from the `tip-groups` shared module (`tip-groups.md`). |
| `tipChangeAt(plan, key)` | the tip change at `key` (`START` or a stage ID), or `null`. |
| `canAddTipChange(plan, beforeId)` | `true` if `beforeId` is a stage, not the first in the stage order, without a tip change before it. |
| `addTipChange(plan, beforeId)` | the plan with a tip change before stage `beforeId`, loading the tip type and probes in use there. Throws if `canAddTipChange` is `false`. |
| `setTipType(plan, key, tipType)` | the plan with the tip change at `key` loading `tipType`. Throws if there's none at `key`, or `tipType` isn't in `TIP_TYPES`. |
| `setTipProbes(plan, key, probes)` | the plan with the tip change at `key` loading tips on `probes` (section 3, "Tip changes and tip groups"), stored smallest first. Throws if there's none at `key`, or `probes` isn't a list of probe numbers (below). |
| `removeTipChange(plan, key)` | the plan without the tip change at `key`. Throws for `START`, or if there's none at `key`. |
| `tipGroups(plan)` | the tip groups, in stage order, each with the tip change that starts it: `{ key, tipType, stages, probes }` each, `stages` being stage IDs in stage order and `probes` the probes that get tips, smallest first. Re-exported from the `tip-groups` shared module, which the file writer uses too (`tip-groups.md`; Andy, 2026-10-28). |
| `tipsUsed(plan)` | how many tips of each tip type the run loads (section 3, "Tip changes and tip groups"), as a new list each time: `{ tipType, count }` each, in `TIP_TYPES` order, only types with a count above 0, e.g. `[{ tipType: "BC230", count: 32 }, { tipType: "BC1070", count: 8 }]`; `[]` when the plan has no transfers. |

**Components and starting contents**
| Function | Returns |
|---|---|
| `addComponent(plan, name, color)` | the plan with a new component last, carrying no constituents and with no osmolality (`null`). If `name` is text, spaces at its ends are removed first. Throws if the name isn't a name or is used, or the color isn't text or is used. |
| `renameComponent(plan, oldName, newName)` | the plan with the component renamed, in the list and in every well (and in transfer tables, section 3). `newName` is trimmed as in `addComponent`; if it's then `oldName`, the plan is returned unchanged. Throws as for a new name, then (checked after it) if a transfer table has columns of both names (section 5). |
| `setComponentColor(plan, name, color)` | the plan with the component drawn in `color`. Throws if the color isn't text, or another component has it. |
| `removeComponent(plan, name)` | the plan without the component, in the list or in any well. |
| `countWellsWith(plan, name)` | how many wells hold the component at the start. |
| `hasComponentNamed(plan, name)` | `true` if the plan has a component called `name` (exactly), else `false`. Never throws. |
| `addToWells(plan, wells, name, volume)` | the plan with `volume` µL of the component added to each of `wells`, each a well on the deck (`deck.checkWell`), each once. Throws if the component isn't in the plan, the volume isn't above 0, or a well isn't on the deck. |
| `emptyWells(plan, wells)` | the plan with `wells` empty at the start. Never throws for a well that's already empty. |
| `setConstituents(plan, name, constituents)` | the plan with component `name` carrying `constituents` (section 3, "Constituents"), replacing what it carried; names trimmed as `checkConstituents` does. Throws if there's no such component, then as `checkConstituents` does, then if a constituent's family differs from its name's family in another component. |
| `concentrationsOf(plan, snapshot, end)` | the well's concentrations (section 3, "Constituents"): `wellConcentrations(snapshot.volumeFractionsOf(end?.labware, end?.well), plan.components)`, a list of `{ name, family, value }` (`concentrations.md`), `[]` for a well carrying nothing. `snapshot` is a `ContentsSnapshot` of this plan; `end` is `{ labware, well }`, checked by `snapshot.volumeFractionsOf` only. |
| `seedingDensitiesOf(plan, snapshot, end)` | the well's seeding densities (section 3, "Seeding densities"): for each entry of `concentrationsOf(plan, snapshot, end)` whose family is the cells' (`isCellFamily`), `{ name, value }`, `value` in cells/cm² (`seedingDensity`, `concentrations.md`), in that order; `[]` when the well's labware type has no growth area (`growthAreaOf`, `deck.md`) or the well carries no cells. E.g. Plate1 A1 holding 100 µL, 10% from a suspension of Cells at 1500000 cells/mL, on a type with a growth area of 0.32 cm²: `[{ name: "Cells", value: 46875 }]`. Throws as `concentrationsOf` does, then as `growthAreaOf` does. |
| `setOsmolality(plan, name, osmolality)` | the plan with component `name` having `osmolality` (section 3, "Osmolality"): a number of mOsm/kg, 0 or more, or `null` for none. The same plan if it already has that value. Throws if there's no such component, then as `checkOsmolality` does (`osmolality.md`). |
| `osmolalityOf(plan, snapshot, end)` | the well's osmolality (section 3, "Osmolality"): `wellOsmolality(snapshot.volumeFractionsOf(end?.labware, end?.well), plan.components)`, `{ value, missing }` (`osmolality.md`), e.g. `{ value: 270, missing: [] }` or `{ value: null, missing: ["Buffer B"] }`; `{ value: null, missing: [] }` for an empty well. `snapshot` and `end` as for `concentrationsOf`. |
| `readStockTable(plan, table, colors)` | `{ stocks, problems }`: the stock table read against the plan (section 3, "Stock tables"), each stock `{ row, name, color, constituents, osmolality }`, each problem `{ row, column, message }`. `colors` is the list new components' colors are taken from, in order. Throws if `table` isn't in its form, then if `colors` isn't a list of text (section 5). |
| `addStocks(plan, table, colors)` | the plan with every stock of `readStockTable(plan, table, colors)` added as a component, in row order, with its color, constituents and osmolality: one new plan. Throws as `readStockTable` does, then its first problem's message, then if there are no stocks. |
| `stockTable(plan)` | the plan's components as a stock table, a list of rows of text (section 3, "Stock tables"), e.g. `[["Name", "Osmolality", "Hy-Soy (g/L)"], ["Media", "300", "4"], ["Water", "0", ""]]`; `[["Name"]]` with no components. |
| `copyDeck(plan, snapshot, point)` | the copied deck at the snapshot's point (section 3, "Copied decks"): `{ format, version, point, components, wells, wellLabels, labwareLabels }`, plain data. Throws if `point` isn't non-blank text, then if the snapshot has a problem other than an overfill. |
| `pasteDeck(plan, copied, colors)` | the plan with the copied deck as its starting contents, and its components and labels added (section 3, "Copied decks"): one new plan. Refused unless the plan's start is empty. Throws, pasting none, at the first problem, in section 3's order. |
| `COPIED_DECK_FORMAT`, `COPIED_DECK_VERSION` | `"biomek-tools copied deck"` and `1`: the `format` and latest `version` a copied deck carries, so a caller can recognize one on the clipboard. |

`renameComponent`, `setComponentColor`, `removeComponent`, `setConstituents` and `setOsmolality`
throw first if there's no component with that name.

**Labware**
| Function | Returns |
|---|---|
| `labwareUsed(plan)` | the names of the labware the plan uses, in the deck's order. |
| `labelOf(plan, name)` | the labware's label, or its name if it has none. |
| `setLabel(plan, name, label)` | the plan with the labware labeled `label` (section 3). Throws if the labware isn't on the deck, the label isn't text, or another labware has that label. |
| `setLabels(plan, labels)` | the plan with its labels replaced by `labels`, an object of labware names and labels, e.g. `{ Plate: "Assay plate", Deep: "Drug plate" }` (section 3). Throws if `labels` isn't an object, a labware isn't on the deck, a label isn't text, is blank, has spaces at its ends or is its own labware's name, or two labware would show one label. |

**Well labels**
| Function | Returns |
|---|---|
| `wellLabelOf(plan, end)` | the label of well `end` (`{ labware, well }`), e.g. `"Cond 1"`, or `null` if it has none. Throws if `end` isn't a well on the deck (`deck.checkWell`). |
| `setWellLabel(plan, end, label)` | the plan with well `end` labeled `label`, or its label removed if `label` is blank (section 3, "Well labels"). Throws if `end` isn't a well on the deck, or `label` isn't text. |
| `setWellLabels(plan, labels)` | the plan with its well labels replaced by `labels`, in the form of `wellLabels` (section 3), e.g. `{ Deep: { A1: "Cond 1" } }`. Throws if `labels` isn't an object, a labware isn't on the deck, a labware's wells aren't an object or are empty, a well isn't on its labware's grid, or a label isn't text, is blank, or has spaces at its ends. |


**Randomizations**
| Function | Returns |
|---|---|
| `addRandomization(plan, beforeId, { seed, volume })` | `{ plan, id }`: the plan with a new randomization last in `randomizations`, named `Randomization` and the smallest free number (section 3; since 2026-11-08), sitting before stage `beforeId` (or last, for `null`), with no sources, wells to fill or stages, the `seed` and `volume` given (each may be `null`), and, for its first run, the settings of the nearest transfer stage and the tips in use just before its place (section 3, "Where a new randomization's settings come from"; since 2026-11-05, item 20); and its ID. Throws if `beforeId` isn't a place a randomization can sit (section 3), or `seed` or `volume` isn't valid. |
| `randomizationAt(plan, id)` | the randomization with ID `id`, or `null`. |
| `randomizationOf(plan, stageId)` | the ID of the randomization that owns stage `stageId`, or `null`. |
| `setRandomization(plan, id, changes)` | the plan with the randomization's `sources`, `fill`, `seed`, `volume`, `settings`, `tipType` and `probes` replaced by those in `changes` (any of them; the others kept), checked as section 3 says, `fill` put in deck order and `probes` smallest first. `settings`, `tipType` and `probes` can be given only while it has no stages (its first run's; section 3). Its `stages` and `beforeId` don't change. Gives back the same plan if nothing changes. Throws if there's no such randomization, or anything is invalid (section 5). |
| `placeRandomization(plan, id, beforeId)` | the plan with a randomization that has no stages sitting before `beforeId` instead. Throws if it has stages, or `beforeId` isn't a place it can sit. |
| `randomizationProblems(plan, id)` | the randomization's problems, as messages, in order (section 3); `[]` if it can run. |
| `sourceGroups(sources)` | the source groups of `sources` (section 3, "Sharing tips"), as lists of indexes, e.g. `[[0, 1, 2], [3]]`; `[]` for no sources. The first source starts a group whatever its `sharesTips`. Throws if `sources` isn't a list of objects each with `sharesTips` `true` or `false`. |
| `setSourceSharesTips(sources, index, shares)` | `sources` with source `index` sharing the tips before it (`true`) or starting new tips (`false`); the same list if unchanged. Throws as section 5 says. |
| `moveSource(sources, from, place)` | `sources` with the source at `from` moved to `place` by the container rule (section 3, "Sharing tips"); the same list if nothing changes. Throws as section 5 says. |
| `removeSources(sources, indexes)` | `sources` without those at `indexes`, each group they leave keeping its tips. Throws as section 5 says. |
| `fillerShares(plan, id)` | how many of the filler's wells each filler well fills, `[{ index, count }]` in `sources`' order (section 3, "The filler's shares"); `[]` with no filler wells; `null` if the volume or the spare wells aren't known yet. |
| `isRandomizationOutOfDate(plan, id)` | `true` if the randomization has run and has problems now, or a run now would give different stages (section 3, "Out of date"). |
| `tipSetsToMake(plan, id)` | how many sets of new tips a run now would load for the randomization: the tip groups among the stages a trial run gives it (section 3, "Sets of new tips a run makes"); `null` while it has problems. |
| `sourceName(plan, id, source)` | a source's name (section 3), e.g. `"Cond 1"`, `"Drug A +2"` or `"Deep A1"`. |
| `randomizationStageValues(plan, id)` | its stages' shared values, each `null` where they differ (section 3). Throws if there's no randomization `id`. |
| `runRandomization(plan, id, forAll = {})` | the plan with the randomization run (section 3, "Running"), then `forAll`'s values (any of `sourceMode`, `sourceMixes`, `destinationMode`, `destinationMixes`, `tipType`, `probes`) set on every stage it owns or every tip change starting one of its source groups (step 9), as one edit; its `settings`, `tipType` and `probes` then `null`. Throws `forAll`'s first wrong value's message (section 5), then its first problem's message if it has any, changing nothing. |
| `removeRandomization(plan, id)` | the plan without the randomization and its stages. Throws if there's no such randomization, or its stages are all the plan's stages. |
| `canRemoveRandomization(plan, id)` | `true` unless its stages are all the plan's stages. |
| `renameRandomization(plan, id, name)` | the plan with randomization `id` named `name` (section 3, "Randomizations"), whether or not it has run; the same plan if it already has that name. Throws if there's no such randomization, `name` breaks the experiment name's rule, or another randomization of the plan has it (section 5). |
| `setRandomizations(plan, randomizations)` | the plan with its randomizations replaced by `randomizations`, each in the form of section 3, `stages` included, for a list already in the plan's own form, such as one read from a plan file. Strict (order of checks below). Throws `Randomization 2: ` and the problem's message if not. |

`removeTipChange` and `removeStage` follow section 3's two rules for the stage after a
randomization.

**Transfer tables** (section 3, "Transfer tables"; 2026-11-05)
| Function | Returns |
|---|---|
| `readTransferTable(plan, table)` | `{ columns, problems }`: the table read against the plan (section 3, "Reading the table"). Throws if `table` isn't in its form (section 5). |
| `stockWellsOf(plan, component)` | the wells holding only `component` at Start, in deck order, each `{ labware, well }`; `[]` if none. Throws if there's no such component. |
| `sourceWellsOf(plan, name)` | the wells a transfer table column named `name` (trimmed) may draw from: `name`'s stock wells if it's a component, then the wells labeled `name` not already listed, each in deck order, each `{ labware, well }`; `[]` if `name` is neither a component nor a label (section 3, "A column's source wells"; item 24, 2026-11-06). Throws if `name` isn't text or is blank. |
| `transferTableProblems(plan, draft, at)` | the draft's problems, `{ row, column, message }` each, in order; `[]` if it can be added or updated. `at` is a stage ID or `null`. Throws if the draft isn't in its form, or `at` isn't a stage or `null`. |
| `sourceSplit(plan, draft, name, at)` | how a column's transfers split among its wells, `[{ well, count }]` in its `sources` order (section 3), from the column named `name` as `readTransferTable` reads it (other problems in the draft don't stop it, and its wells needn't be source wells), for a caller showing the split while the draft is being edited. Throws if the draft or `at` isn't in its form (as `transferTableProblems`), then if the name's column has no amount, or no wells in `sources`. |
| `transferTableStages(plan, draft, at, { id, renamedFrom })` | the stages adding or updating would give, `[{ component, stage, transfers, settings, tips }]` in column order. `id` defaults to `null`, `renamedFrom` to `{}`. Throws the first problem's message if the draft has any. |
| `addTransferTable(plan, draft, beforeId)` | `{ plan, id }`: the plan with a new transfer table and its stages before stage `beforeId` (or last, for `null`), as one edit. Throws if `beforeId` isn't a place it can sit, or the draft has problems (the first one's message). |
| `updateTransferTable(plan, id, draft, { renamedFrom })` | the plan with the transfer table remade from `draft`, as one edit (section 3, "Updating"); the same plan if nothing would change. Throws if there's no such transfer table, or the draft has problems. |
| `transferTableAt(plan, id)` | the transfer table with ID `id`, or `null`. |
| `transferTableOf(plan, stageId)` | the ID of the transfer table owning stage `stageId`, or `null`. |
| `isTransferTableOutOfDate(plan, id)` | `true` if its draft has problems now, or would give different stages now (section 3, "Out of date"). Throws if there's no such transfer table. |
| `removeTransferTable(plan, id)` | the plan without the transfer table and its stages. Throws if there's no such transfer table, or its stages are all the plan's stages. |
| `canRemoveTransferTable(plan, id)` | `true` unless its stages are all the plan's stages. |
| `setTransferTables(plan, transferTables)` | the plan with its transfer tables replaced by `transferTables`, each in the form of section 3, for a list already in the plan's own form, such as one read from a plan file. Strict (order of checks below). Throws `Transfer table 2: ` and the problem's message if not. |

The edits refused on a transfer table's stages (section 3, "Where it sits") throw as section 5 says.

**Mixing boxes** (section 3, "Mixing boxes"; 2026-11-11)
| Function | Returns |
|---|---|
| `MIXING_WAYS` | (a constant) `["freshTip", "sameContents"]`, frozen: the ways to mix, in the order a tool offers them. |
| `SAME_SHARE_ALLOWANCE` | (a constant) `0.000001`: how far two wells' shares of a component may differ and still be the same contents (section 3, "Same contents"). |
| `isTroughGrid(grid)` | `true` if a labware's grid (a `WellGrid`, `well-grid.md`) has one row, so its wells count as reservoir troughs for the fresh-tip refusal (section 3, "Its groups"), e.g. `DeepReservoir12`'s grid → `true`, `GRID_96` → `false`. |
| `holdSameContents(a, b)` | `true` if two wells' `volumeFractionsOf` (each an object of component names and shares) hold the same contents (section 3, "Same contents"), else `false`. Never throws for two such objects. |
| `mixingGroups(plan, draft, at)` | which wells share a mix step: `[{ wells, components }]` in order (section 3, "Its groups"); `[]` for no wells. `at` is a stage ID or `null`. Throws if the draft isn't in its form, or `at` isn't a stage or `null`. |
| `addMixingBox(plan, draft, beforeId)` | `{ plan, id }`: the plan with a new mixing box and its mix steps before stage `beforeId` (or last, for `null`), as one edit. Throws if the draft isn't in its form, has no wells, or `beforeId` isn't a place it can sit, or it's a `"freshTip"` draft with a reservoir trough. |
| `updateMixingBox(plan, id, draft)` | the plan with mixing box `id` remade from `draft`, in its place, as one edit; the same plan if nothing would change (section 3, "Updating"). Throws if there's no such mixing box, the draft isn't in its form, or it has no wells, or it's a `"freshTip"` draft with a reservoir trough (even the box's own). |
| `removeMixingBox(plan, id)` | the plan without the mixing box and its mix steps. Throws if there's no such mixing box, or its mix steps are all the plan's stages. |
| `canRemoveMixingBox(plan, id)` | `true` unless its mix steps are all the plan's stages. Throws if there's no such mixing box. |
| `mixingBoxAt(plan, id)` | the mixing box with ID `id`, or `null`. |
| `mixingBoxOf(plan, stageId)` | the ID of the mixing box owning stage `stageId`, or `null`. |
| `mixingBoxDraft(plan, id)` | its draft, `{ way, wells, tipType, probes, type }` (`type` always given, its first mix step's type of mix; 2026-12-28), read from its mix steps (section 3, "Its draft"), as new lists. Throws if there's no such mixing box. |
| `mixedContentsOf(plan, stageId)` | the components a mixing box's mix step's wells all hold just before the box, in the plan's `components` order (`[]` for nothing), or `null` when they differ (section 3). Throws if `stageId` isn't a mixing box's mix step. |
| `isMixingBoxOutOfDate(plan, id)` | `true` if its groups now differ from its mix steps (section 3, "Out of date"). Throws if there's no such mixing box. |
| `setMixingBoxes(plan, mixingBoxes)` | the plan with its mixing boxes replaced by `mixingBoxes`, each in the form of section 3, for a list already in the plan's own form, such as one read from a plan file. Strict (order of checks below). Throws `Mixing box 2: ` and the problem's message if not. |

The edits refused on a mixing box's mix steps (section 3, "Mixing boxes") throw as section 5 says.

**Moving and copying** (section 3, "Moving and copying")
| Function | Returns |
|---|---|
| `columnBoxes(plan)` | the column's boxes, in order: `{ kind: "tipGroup", key, tipType, probes, stages }`, `{ kind: "randomization", id, tipGroups }`, `{ kind: "transferTable", id, tipGroups }` or `{ kind: "mixingBox", id, tipGroups }`. |
| `moveItems(plan, items, place)` | `{ plan, placed }`: the plan with `items` moved to `place`, as one edit; the same plan, and `placed` the items, if nothing would change. Throws as section 5 says. |
| `copyOf(plan, items)` | the copied items for `items` (plain data, JSON). Throws if `items` isn't a list of items of this plan. |
| `copyItems(plan, items, place)` | `{ plan, placed }`: the plan with copies of `items` at `place`, as one edit: `pasteItems(plan, copyOf(plan, items), place)`. |
| `pasteItems(plan, copied, place)` | `{ plan, placed }`: the plan with the copied items at `place`, each stage, randomization, transfer table and mixing box a new one, as one edit. Throws as section 5 says. |

**Deleting** (section 3, "Deleting")
| Function | Returns |
|---|---|
| `deleteItems(plan, items)` | `{ plan, removed, deleted }`: the plan without `items` (stages, tip groups, randomizations, transfer tables, mixing boxes, in any mix), as one edit; `removed`, the number of stages taken out; `deleted`, the items deleted, in column order. Throws as section 5 says. |

**Moving wells** (section 3, "Moving wells")
| Function | Returns |
|---|---|
| `isWellUsed(plan, well)` | `true` if the plan uses `well` (`{ labware, well }`) anywhere: starting contents, a transfer, a well label, a randomization, or a transfer table's sources. Throws if `well` isn't a well on the deck (`deck.checkWell`). |
| `isWellToFill(plan, well)` | `true` if `well` is one of a randomization's wells to fill. Throws if `well` isn't a well on the deck. |
| `moveWell(plan, from, to)` | the plan with well `from` replaced by well `to` wherever it names it, as one edit. Throws as section 5 says. |

## 5. Errors
Each message says what's wrong and how to fix it, in the plan's own terms. A failed edit changes
nothing: the plan given is never touched. Messages from the shared modules (`operation-list`,
`stage-list`, `deck`, `input-checks`) pass through unchanged. Values are shown with `describeValue`
(`error-messages` module), and lists of names with `listNames` (`input-checks` module).

| Problem | Message |
|---|---|
| `probesFor`: not a whole number from 1 to 8 | `The number of probes must be a whole number from 1 to 8, but got 9.` |
| `modeSettings`: no such mode for that end | `"Non-Contact" isn't a pipetting mode for the source. The modes for the source are "Fast", "Medium", "Slow".` |
| `changeStageSettings`: a transfer stage's mode isn't a mode for that end (2026-12-28) | `modeSettings`' message: `"Fastest" isn't a pipetting mode for the source. The modes for the source are "Fast", "Medium", "Slow".` (the destination checked first) |
| `changeStageSettings`: a mix step's type isn't a type of mix (2026-12-28) | `"T9" isn't a type of mix. The types are "Standard", "T1", "T2", "T3", "T4", "T5".` (`mixStepTypes()`, in `config/` order) |
| `changeStageSettings`: the destination mixes, and can't (`canMix`) | `The destination mixes, but Non-Contact can't mix. Turn the destination's mixing off, or choose another mode.` |
| `changeStageSettings`: the source mixes, and can't (2026-12-28; can't happen with today's `config/`) | `The source mixes, but it can't with Slow at the source and Non-Contact at the destination. Turn the source's mixing off, or choose other modes.` |
| `setStageMix`: `id` isn't a stage | `There's no stage "9" in the plan.` |
| `setStageMix`: `end` isn't `"source"` or `"destination"` | `The end must be "source" or "destination", but got "middle".` |
| `setStageMix`: the stage is a mix step (2026-12-28) | `Stage 2, “Mix plate”, is a mix step: its mixing follows its type of mix.` |
| `setStageMix`: switching mixing on at an end that can't mix | `Non-Contact can't mix. Choose another mode for the destination first.` (at the source: `The source can't mix with Slow at the source and Non-Contact at the destination. Choose other modes first.`) |
| `addStage`: `beforeId` isn't a stage or `null` | `There's no stage "9" to add a stage before.` |
| `addStageWithNewTips`, `addMixStepWithNewTips`: `beforeId` isn't a stage or `null` | as `addStage` (or `addMixStep`): `There's no stage "9" to add a stage before.` |
| `removeStage`: the only stage | `A plan needs at least one stage, so its only stage can't be removed.` |
| `addTransfer`: the stage isn't in the plan | `There's no stage "9" in the plan to add this transfer to.` |
| `addTransfer`, `addTransfers`: a transfer into a mix step that isn't a mixed well (from a well into itself, of `MIX_STEP_VOLUME`) | `Stage 2, “Mix plate”, is a mix step: it only mixes wells. Add this transfer to a transfer stage.` |
| `changeVolume`: a mix step's mixed well | `A mix step's wells are mixed with its own settings, so their volume can't be changed.` |
| `changeStageVolumes`: `id` isn't a stage (2026-11-11) | `There's no stage "9" in the plan.` |
| `changeStageVolumes`: a mix step | `changeVolume`'s message: `A mix step's wells are mixed with its own settings, so their volume can't be changed.` |
| `changeStageVolumes`: a stage with no transfers | `Stage 2, “Drugs”, has no transfers yet, so there's no volume to change.` |
| `changeStageVolumes`: the volume is refused | the operation list's message, as for `changeVolume`, e.g. `The volume must be a number of microliters, 0 or more, like 50, but got "abc".` |
| `mixWells`, `unmixWell`: `id` isn't a mix step | `Stage 2, “Drugs”, isn't a mix step, so it can't mix wells.` (or `There's no stage "9" in the plan.`) |
| `unmixWell`: the mix step doesn't mix that well | `Stage 2, “Mix plate”, doesn't mix Plate1 A2.` |
| `mixWells`: `wells` isn't a list of wells | `The wells to mix must be a list of wells, like [{ labware: "Plate1", well: "A1" }], but got null.` |
| `unmixWell`: `well` isn't a well | `The well to stop mixing must be a well, like { labware: "Plate1", well: "A1" }, but got undefined.` |
| `changeStageSettings`: a mix step with a source mix, its type taking a mix | `A mix step mixes after dispensing only, so it can't have a source mix.` |
| `changeStageSettings`: a mix step with a mix, its type taking none (2026-12-28) | `A T3 mix step mixes as set in Biomek, so it has no source mix or destination mix.` (naming the type; the source checked first, one message for either) |
| `changeStageSettings`: a mix step without a destination mix, its type taking a mix | `A mix step needs a destination mix: that's what it does.` |
| `mixStepType`, `setMixStepType`: `id` isn't a mix step (2026-12-28) | `mixWells`' messages: `Stage 2, “Drugs”, isn't a mix step, so it can't mix wells.` / `There's no stage "9" in the plan.` |
| `setMixStepType`: `type` isn't a type of mix | `"T9" isn't a type of mix. The types are "Standard", "T1", "T2", "T3", "T4", "T5".` |
| `changeStageSettings`: a stage with transfers changing kind | `Stage 2, “Drugs”, has transfers, so it can't become a mix step.` (or `Stage 2, “Mix plate”, has mixed wells, so it can't become a transfer stage.`) |
| `addTipChange`: `beforeId` isn't a stage | `There's no stage "9" to add new tips before.` |
| `addTipChange`: it's the first stage | `The first stage always starts with new tips, so there can't be another tip change before it.` |
| `addTipChange`: there's one there already | `There are already new tips before stage "2".` |
| `setTipType`, `setTipProbes`, `removeTipChange`: none at `key` | `There are no new tips before stage "2".` |
| `setTipType`: not a known tip type | `"BC50" isn't a tip type. Choose one of "BC230", "BC1070".` |
| `removeTipChange`: `START` | `The run always starts by loading tips, so the first tips can't be removed.` |
| `setTipProbes`: `probes` isn't a list, or is empty | `The probes must be a list of probe numbers from 1 to 8, like [1, 2, 3, 4], but got "1,2".` |
| `setTipProbes`: a probe isn't a whole number from 1 to 8 | `Probe numbers must be whole numbers from 1 to 8, but got 9.` The first such value is named. |
| `setTipProbes`: a probe appears twice | `Probe 3 is listed more than once. List each probe once.` |
| No component with that name | `There's no component called "Dye" in this plan. Add it to the plan's components first.` |
| A component name isn't a name | `checkName`'s messages, naming `component name`. |
| A component name is used | `There's already a component called "Media". Choose a different name.` |
| `renameComponent`: a transfer table has a column of the old name and one of the new name (checked after the name itself; the first such table in `transferTables` order) | `A transfer table already has a column “Premix”. Choose another name, or change that column first.` |
| A color isn't text, or is blank | `A component's color must be text, like "#4e79a7", but got null.` |
| A color is used by another component | `Drug_A already has that color. Choose a different one.` |
| `addToWells`: volume not a number above 0 | `The volume to add must be a number of microliters above 0, like 100, but got 0.` |
| `setConstituents`: the list, an entry, a name, an amount or a unit is wrong | `checkConstituents`'s messages (`concentrations.md`, section 5). |
| `setConstituents`: a constituent's family differs from its name's in another component | `Hy-Soy is in g/L in Feeding media. Give it a unit of that kind (g/L, mg/L), or a different name.` The component and unit are the first other component's carrying that name (section 3, "Constituents"); the units listed are `unitsOf` that unit's family (`concentrations.md`), joined by `, `. |
| `setOsmolality`: not a number of mOsm/kg, 0 or more, or `null` | `checkOsmolality`'s message (`osmolality.md`, section 5), naming the component, e.g. `The osmolality of Media must be a number of mOsm/kg, 0 or more, like 300, or none if it isn't known, but got -5.` |
| `readStockTable`, `addStocks`: `table` isn't a non-empty list of rows, each a non-empty list of the same number of cells, each text | As transfer tables' form message, for a stock table: `A stock table must be a list of rows, each a list of the same number of cells, each text, but got 5.` (or `… but row 3 has 4 cells and row 1 has 5.` / `… but row 2, cell 3 is null.` / `… but got [].`). |
| `readStockTable`, `addStocks`: `colors` isn't a list of text | `The colors must be a list of color texts, like ["#4e79a7"], but got 5.` |
| Stock table: a header is blank over a column with text (column index `c`, shown as `c + 1`) | `Column 3 has no header. Give it one, like “Hy-Soy (g/L)”.` |
| Stock table: a second osmolality column | `There are two Osmolality columns. Keep one.` |
| Stock table: a header without its unit in brackets at the end | `“KCl” needs its unit in brackets, like “KCl (g/L)”.` |
| Stock table: a header with a blank name | `“(mM)” needs a constituent's name before its unit, like “Drug A (mM)”.` |
| Stock table: a unit the tool doesn't know | `“g” in “NaCl (g)” isn't a unit the tool knows. Use one of M, mM, µM, nM, g/L, mg/L, %, ×, cells/mL.` (the units of `CONCENTRATION_UNITS`, in order, joined by `, `) |
| Stock table: a constituent name in two columns | `“Drug A” has two columns. Give each constituent one column.` |
| Stock table: a row with a blank name (row index `r`, shown as `r + 1`: the header is row 1, as in the spreadsheet and in transfer tables' messages) | `Row 5 has no name. Give the stock a name, or take the row out.` |
| Stock table: a name already in the plan | `“Media” is already in the plan. Rename the row, or take it out.` |
| Stock table: a name in an earlier row | `“Feed” is in the table twice. Each stock needs its own name.` |
| Stock table: an amount that isn't a number | `Buffer B's KCl must be a number, like 4, but is “two”.` (the row's name, or `Row 5` if blank, numbered as above; the column's constituent name; the cell's trimmed text) |
| Stock table: an osmolality that isn't a number | `Buffer B's osmolality must be a number, like 300, but is “high”.` |
| Stock table: a row's try throws | The thrown message, prefixed with the row's name and a colon: `Drug A stock: Hy-Soy is in g/L in Feeding media. Give it a unit of that kind (g/L, mg/L), or a different name.` |
| Stock table: no color left for a row | `There's no free color for Feed. Two components can't share one, and all 30 are taken. Take some rows out, or remove a component.` (30 is `colors.length`) |
| `addStocks`: no stocks | `The stock table has no stocks to add. Give it at least one row under the header.` |
| `copyDeck`: `point` isn't non-blank text | `The point a deck is copied at must be non-blank text, like "At the end, after all stages", but got 5.` (`describeValue`) |
| `copyDeck`: a problem other than an overfill at the point | `The deck can't be copied at this point: a transfer before it draws more than a well can give, into its dead volume or beyond what it holds. Fix those transfers first, or copy from an earlier point.` |
| `pasteDeck`: not a copied deck (not an object, another `format`, other properties, or a `version` that isn't a whole number from 1) | `This isn't a deck copied from the transfer designer.` |
| `pasteDeck`: a whole-number `version` above `COPIED_DECK_VERSION` (checked before the properties) | `This deck was copied by a newer version of the transfer designer (copied deck version 2; this one reads up to 1). Use the newer version.` |
| `pasteDeck`: a part not in its form (checked in property order; the part's value by `describeValue`) | `This copied deck is damaged: its point must be non-blank text, but got 5.` / `… its components must be a list of { name, color, constituents, osmolality }, but got 5.` (also for an entry that isn't, describing the entry) / `… its components list “Media” twice.` / `… its wells must be a list of { labware, well, components }, but got 5.` (also for an entry) / `This copied deck is damaged: it lists Plate1 A1 twice.` / `This copied deck is damaged: Plate1 A1 holds “Drug A”, which isn't among its components.` / `… its well labels must be an object like { Plate1: { A1: "Cond 1" } }, but got a list.` / `… its labware labels must be an object like { Plate1: "Assay plate" }, but got a list.` |
| `pasteDeck`: the plan's start isn't empty | `A deck can be pasted only into an empty start, but 3 wells hold something at the start. Empty them first.` (`1 well holds`) |
| `pasteDeck`: a component already in the plan differs | `Media is already in this plan with different contents or osmolality. Rename one of them, or make them match, then paste again.` |
| `pasteDeck`: no free color | `There's no free color for Media: every color is taken. Remove a component first.` |
| `pasteDeck`: a well already labeled differently | `Assay plate A1 is already named "Cond 2" here, but "Cond 1" in the copy. Rename one of them, then paste again.` (the labware by `labelOf`, as the plan has it at that moment; labels quoted as `describeValue` quotes text) |
| `pasteDeck`: a labware already labeled differently | `Plate1 is labeled "Plate A" here, but "Assay plate" in the copy. Rename one of them, then paste again.` |
| `setLabel`: label isn't text | `A label must be text, like "Assay plate", but got 5.` |
| `setLabel`: another labware has that label | `Deep already has the label "Drug plate". Choose a different one.` |
| `setLabels`: `labels` isn't an object (including `null` and lists) | `The labels must be an object of labware names and labels, like { Plate: "Assay plate" }, but got a list.` |
| `setLabels`: a label isn't text | `The label for Plate must be text, like "Assay plate", but got 5.` |
| `setLabels`: a label is blank | `The label for Plate is blank. A labware without a label is left out of the labels.` |
| `setLabels`: a label has spaces at its ends | `The label for Plate, " Assay plate", has spaces at the start or end. Remove them.` |
| `setLabels`: a label is its own labware's name | `The label for Plate is its own name. A labware without a label is left out of the labels.` |
| `setExperimentName`: `name` isn't text, or isn't a valid experiment name | `checkExperimentName`'s messages (`file-writer.md`, section 5), unchanged, e.g. `The experiment name can't contain " " (a space). …` |
| `setLabels`: two labware would show one label | `Plate and Deep would both show as "Drug plate". Give each labware a different label.` (the pair in the deck's order) |
| `wellLabelOf`, `setWellLabel`: `end` isn't a well on the deck | `deck.checkWell`'s messages, unchanged, e.g. `"Z99" isn't a well on Plate. Its wells are A1 to H12.` |
| `setWellLabel`: label isn't text | `A well's label must be text, like "Cond 1", but got 5.` |
| `setWellLabels`: `labels` isn't an object (including `null` and lists) | `The well labels must be an object of labware names, each holding an object of wells and labels, like { Deep: { A1: "Cond 1" } }, but got a list.` |
| `setWellLabels`: a labware isn't on the deck | the deck's message, e.g. `There's no labware "Bench" on the deck. The deck has "Plate", "Deep", "Res".` |
| `setWellLabels`: a labware's wells aren't an object (including `null` and lists) | `The well labels for Deep must be an object of wells and labels, like { A1: "Cond 1" }, but got 5.` |
| `setWellLabels`: a labware's wells are empty | `The well labels for Deep are empty. A labware without labeled wells is left out of the well labels.` |
| `setWellLabels`: a well isn't on its labware's grid | the deck's message, e.g. `"Z99" isn't a well on Deep. Its wells are A1 to H12.` |
| `setWellLabels`: a label isn't text | `The label for Deep A1 must be text, like "Cond 1", but got 5.` |
| `setWellLabels`: a label is blank | `The label for Deep A1 is blank. A well without a label is left out of the well labels.` |
| `setWellLabels`: a label has spaces at its ends | `The label for Deep A1, " Cond 1", has spaces at the start or end. Remove them.` |
| A randomization's `id` isn't one of the plan's (`renameRandomization` too) | `There's no randomization "r9" in the plan.` |
| `addRandomization`, `placeRandomization`: `beforeId` isn't a stage or `null` | `There's no stage "9" to add a randomization before.` |
| `addRandomization`, `placeRandomization`: `beforeId` is inside a tip group; `setRandomizations` (loading a file): a stored `beforeId` inside a tip group or inside another randomization | `A randomization sits between tip groups, so it can't go before stage 3, “Drugs”.` (A `beforeId` inside another randomization's stages, given to `addRandomization` or `placeRandomization`, gets the "stay together" message below; 2026-11-05, item 20.) |
| `placeRandomization`: it has stages | `This randomization has run, so it sits where its stages are.` |
| `setRandomization`: `changes` isn't an object, or gives a property it can't change | `The changes to a randomization must be an object of "sources", "fill", "seed", "volume", "settings", "tipType" and "probes", but got "stages".` (naming the first wrong property, or the value) |
| `sources` or `fill` isn't a list | `A randomization's sources must be a list, but got 5.` (or `wells to fill`) |
| a source isn't an object with exactly `labware`, `well`, `replicates`, `filler` and `sharesTips` | `Source 2 must be an object with exactly "labware", "well", "replicates", "filler" and "sharesTips".` |
| `sharesTips` isn't `true` or `false` | `Source 2's "sharesTips" must be true or false, but got "yes".` |
| the first source's `sharesTips` is `true` | `Source 1 is the first source, so it starts on new tips: its "sharesTips" must be false. A randomization never shares tips with stages outside it.` |
| a source or well to fill isn't a well on the deck | `Source 2: ` or `Well to fill 3: `, then `deck.checkWell`'s message |
| a well is a source twice, or to fill twice | `Deep A1 is a source twice. List each source once.` / `Plate1 B2 is a well to fill twice. List each once.` |
| a well is both a source and a well to fill | `Deep A1 is both a source and a well to fill. A well can be only one.` |
| replicates aren't a whole number of at least 1, or `null` | `Source 2's replicates must be a whole number of at least 1, or null, but got 1.5.` |
| `filler` isn't `true` or `false` | `Source 2's "filler" must be true or false, but got "yes".` |
| a filler well has replicates | `Source 3 is a filler well, so its replicates must be null, but got 4.` |
| `setRandomizations`: two entries in `stages` name filler wells of one randomization | `Randomization 2: its filler has two stages.` (An entry naming a filler well that isn't the first is accepted, as a plan between `setRandomization` and a run holds it; the filler stage's transfers may draw from any of its filler wells.) |
| `fillerShares`, `isRandomizationOutOfDate`, `tipSetsToMake`: no such randomization | `There's no randomization "r9" in the plan.` (as for the other randomization functions) |
| seed not a whole number from 1 to 999,999, or `null` | `A randomization's seed must be a whole number from 1 to 999,999, or null, but got 0.` |
| volume not a number above 0, or `null` | `A randomization's volume must be a number of µL above 0, or null, but got 0.` |
| settings refused | the stage list's message, or the mixing rule's (section 3), unchanged |
| settings are a mix step's | `A randomization's transfers move liquid, so its settings can't be a mix step's.` |
| `settings`, `tipType` or `probes` given (even unchanged) once it has stages (2026-11-05, item 20) | `This randomization has run, so its settings and tips are its stages': change them on the stages, or all at once when running it.` |
| tip type or probes refused | `setTipType`'s or `setTipProbes`' message, unchanged |
| `runRandomization` with problems | the first problem's message (section 3) |
| `removeRandomization`: its stages are all the plan's stages | `This randomization's stages are all the plan's stages, and a plan needs at least one. Add a stage outside it first.` |
| `removeTipChange`: the tip change of a stage a randomization without stages sits before | `A randomization sits before stage 2, “Top up”, between tip groups, so these tips can't be removed.` |
| `removeTipChange`: the tip change after a randomization | `This tip change keeps stage 7, “Media”, off the randomization's tips. A randomization never shares tips with other stages.` (`… never shares tips.` until 2026-11-05) |
| `setRandomizations`: not a list, or a randomization isn't an object with exactly its eleven properties | `The randomizations must be a list, but got 5.` / `Randomization 2 must be an object with exactly "id", "name", "beforeId", "sources", "fill", "seed", "volume", "settings", "tipType", "probes" and "stages".` |
| `renameRandomization`, `setRandomizations`: the name breaks the experiment name's rule (2026-11-08) | `A randomization's name must be text, like "HySoy_dose", but got 5.` / `Type a name for the randomization, such as "HySoy_dose".` (blank) / `A randomization's name is 41 characters long; it can be at most 40.` / `A randomization's name can't contain " " (a space). Use only letters, digits, hyphens (-) and underscores (_), e.g. "HySoy_dose".` (each prefixed `Randomization 2: ` by `setRandomizations`). The file writer's experiment-name check and this one are **one function**, given what's named and an example (`file-writer.md`, section 4), so the rule can't drift. |
| `renameRandomization`: another randomization has the name, ignoring capitals; `setRandomizations`: two share one, ignoring capitals | `Another randomization is already named "HySoy_dose". Choose a different name.` (the other's name as stored) / `Randomizations 1 and 3 are both named "HySoy_dose".` (or `… are named "HySoy_dose" and "hysoy_dose", which differ only in capitals.` when they differ) |
| `setRandomizations`: `settings`, `tipType` and `probes` not all `null` once it has stages, or any `null` while it has none (2026-11-05, item 20) | `Randomization 2 has stages, so its "settings", "tipType" and "probes" must be null: its stages hold them.` / `Randomization 2 hasn't run, so it needs "settings", "tipType" and "probes" for its first run.` |
| `runRandomization`: `forAll` isn't an object of only `sourceMode`, `sourceMixes`, `destinationMode`, `destinationMixes`, `tipType` and `probes` | `The settings for every stage must be an object of "sourceMode", "sourceMixes", "destinationMode", "destinationMixes", "tipType" and "probes", but got "speed".` (naming the first wrong property, or the value) |
| `runRandomization`: a mode in `forAll` isn't one for its end, or `…Mixes` isn't `true` or `false` | `modeSettings`' message for that end (e.g. `"Fastest" isn't a pipetting mode for the source. …`) / `Whether the source mixes must be true or false, but got "yes".` |
| `runRandomization`: `forAll` turns mixing on at an end that, on a stage, can't mix with the modes it then has | `Stage 5, “Drug A”, uses Non-Contact at the destination, which can't mix. Choose another mode for every stage, or change that stage first.` (at the source: `Stage 5, “Drug A”, can't mix at the source with Slow at the source and Non-Contact at the destination. …`; the first stage in stage order; checked before anything changes, for every stage it owns or would make) |
| `runRandomization`: `forAll`'s `tipType` or `probes` | `setTipType`'s or `setTipProbes`' message |
| an edit of an owned stage's transfers (`addTransfer`, `addTransfers`, `changeVolume`, `changeStageVolumes`, `removeTransfer`) | `Stage 5, “Drug A”, is part of a randomization: change its sources and wells in the randomization.` |
| `renameStage` of an owned stage | `Stage 5, “Drug A”, is part of a randomization: it's named after its source.` |
| `removeStage` of an owned stage | `Stage 5, “Drug A”, is part of a randomization: take its source out of the randomization, or remove the whole randomization.` |
| `removeTipChange` of an owned stage's tip change, or `addTipChange` before an owned stage | `Stage 5, “Drug A”, is part of a randomization: which of its stages share tips is set by its sources.` |
| `addStage`, `addMixStep` without `takeTips` just after its last stage | `A stage added here would share the randomization's tips. Add it with new tips, from the seam between tip groups.` |
| adding a stage, mix step, randomization or transfer table inside it (a `beforeId` that's an owned stage but its first), or a stage or mix step with `takeTips` before its first stage | `A randomization's stages stay together: add before its first stage or after its last.` |
| `setRandomizations`: an ID isn't `"r"` and a whole number of at least 1, or is repeated | `Randomization 2's ID must be "r" and a whole number, like "r1", but got "x".` / `Randomizations 1 and 3 both have the ID "r2".` |
| `setRandomizations`: `fill` not in deck order, or `probes` not smallest first | `Randomization 2: its wells to fill must be in deck order, but Plate1 B3 comes before Plate1 B2.` / `Randomization 2: its probes must be listed smallest first.` |
| `setRandomizations`: `stages` isn't a list of `{ labware, well, stage }`, names a stage not in the plan, names one stage twice, or gives one well two stages | `Randomization 2: its stages must be a list of objects with exactly "labware", "well" and "stage".` / `Randomization 2: its stage "9" isn't in the plan.` / `Stage "5" belongs to two randomizations, 1 and 2.` (or, in one, `Randomization 2: stage "5" is listed twice.`) / `Randomization 2: Deep A4 has two stages.` (A stage whose well is no longer a source is accepted: `setRandomization` leaves it until the next run, so a plan between those edits saves and opens.) |
| `setRandomizations`: its stages aren't consecutive, aren't in stage order, share a tip group with a stage outside it (its first stage doesn't start a tip group, or the stage just after its last doesn't), or one is a mix step | `Randomization 2: its stages must come one after another, in stage order.` / `Randomization 2: stage "5" shares tips with a stage outside the randomization. A randomization never shares tips with other stages.` (naming its first stage, or its last stage when the stage after it is the one sharing) / `Randomization 2: stage "5" is a mix step.` (Until 2026-11-05 each stage had to be the only stage of its tip group, `stage "5" must be the only stage of its tip group.`; now its stages may share tip groups with each other. Whether they share as its sources say isn't checked here: a plan saved after `setRandomization` and before a run can differ, and `isRandomizationOutOfDate` reports it.) |
| `sourceGroups`, `setSourceSharesTips`, `moveSource`, `removeSources`: `sources` isn't a list of objects each with `sharesTips` `true` or `false` | `The sources must be a list of objects, each with "sharesTips" true or false, but got 5.` (naming the list, or the first entry that isn't one) |
| `setSourceSharesTips`, `moveSource`: the index isn't one of the list's | `There's no source at index 7: the list has 4 sources (indexes 0 to 3).` (one source: `the list has 1 source (index 0).`; none: `There's no source at index 0: the list has no sources.`) |
| `setSourceSharesTips`: `shares` isn't `true` or `false` | `Whether a source shares tips must be true or false, but got "yes".` |
| `setSourceSharesTips`: the first source set to share | `The first source always starts on new tips, so it can't share tips: a randomization never shares tips with stages outside it.` |
| `moveSource`: a place that isn't one of the two forms, or its index is outside the list's groups | `The place must be between source groups (index 0 to 3) or inside one, but got {"kind":"between","index":9}.` (the largest real index; the place as JSON) |
| `moveSource`: `inGroup`'s position is outside its group | `Source group 1 has positions 0 to 2, but got 5.` |
| `removeSources`: `indexes` isn't a list of the list's indexes, each once | `The sources to remove must be a list of indexes from 0 to 3, each once, but got [1, 1].` (one source: `… a list of index 0, at most once, but got [1].`; none: `There are no sources to remove, but got [0].`) |
| `setRandomizations`: `beforeId` isn't a place it can sit | `Randomization 2: ` and `addRandomization`'s message |

| `moveItems`, `copyOf`, `copyItems`: `items` isn't a non-empty list | `The things to move must be a list of stages, tip groups, randomizations, transfer tables or mixing boxes, but got 5.` (transfer tables named since 2026-11-05, mixing boxes since 2026-11-11) (`copy` for `copyOf` and `copyItems`) |
| an item isn't `{ kind, id }` with a known kind | `Item 2 must be { kind, id }, with kind "stage", "tipGroup", "randomization", "transferTable" or "mixingBox", but got "box".` (`"mixingBox"` since 2026-11-11) |
| an item's stage isn't in the plan | `There's no stage "9" in the plan.` |
| a `tipGroup` item's ID isn't the first stage of an ordinary tip group | `Stage "3" doesn't start a tip group, so it can't name one.` |
| an item's randomization isn't in the plan | `There's no randomization "r9" in the plan.` (as above) |
| a place isn't one of the three forms, or its index is outside the column | `The place must be between boxes (index 0 to 4), inside a tip group or inside a transfer table, but got {"kind":"between","index":9}.` (the column's real largest index; the place as JSON) |
| `inTipGroup`'s position is outside its tip group | `Box 2 has positions 0 to 3, but got 7.` |
| `inTipGroup` names a randomization's box | `Box 3 is a randomization: nothing can be put inside it.` |
| a tip group, randomization, transfer table or mixing box put inside a tip group | `A tip group, randomization, transfer table or mixing box can't go inside another tip group: put it between tip groups.` (Until 2026-11-11 it named only `A tip group or randomization`; it now names every container, since a transfer table and a mixing box get it too.) |
| `moveItems`: a randomization's stage without its randomization | `Stage 5, “Drug A”, belongs to a randomization, which moves its stages with it: move the whole randomization, or copy the stage.` |
| `pasteItems`: not copied items (not an object, wrong `format`, `items` not a non-empty list) | `Can't paste: this isn't stages, tip groups, randomizations, transfer tables or mixing boxes copied from the transfer designer.` (`mixing boxes` since 2026-11-11) (The per-item form message, `Can't paste: item 2 isn't a stage, tip group or randomization as the transfer designer copies them.`, stays as it is.) |
| `pasteItems`: a newer version | `Can't paste: these were copied by a newer version of the tools (version 3).` |
| `pasteItems`: an entry isn't in its form | `Can't paste: item 2 isn't a stage, tip group or randomization as the transfer designer copies them.` |
| `pasteItems`: a value refused by the edit that would make it | `Can't paste: item 2: ` and that edit's message, e.g. `Can't paste: item 2: "Z99" isn't a well on Plate1. Its wells are A1 to H12.` (Messages pass through unchanged, so the operation list's stage rule names the new stage's ID and an operation number, which the user never sees; roadmap, "Technical debt", "Some messages use internal terms".) |
| `pasteItems`: two stages for one well, or a stage that's a mix step, in a randomization | `Can't paste: item 2: Deep A1 has two stages.` / `Can't paste: item 2: its stage for Deep A1 is a mix step.` |
| A transfer table's `id` isn't one of the plan's | `There's no transfer table "t9" in the plan.` |
| `readTransferTable`, and every function taking a draft: `table` isn't a non-empty list of rows, each a non-empty list of the same number of cells, each text | `A transfer table must be a list of rows, each a list of the same number of cells, each text, but got 5.` (naming the value, or the first row or cell that's wrong: `… but row 3 has 4 cells and row 1 has 5.` / `… but row 2, cell 3 is null.` / `… but got [].`). One row, or one column, is accepted (it adds nothing). |
| a draft isn't an object with exactly `table` and `sources` | `A transfer table's draft must be an object with exactly "table" and "sources", but got 5.` |
| `sources` isn't an object of lists, or a key is blank | `A transfer table's sources must be an object of names (a component or a well label), each with a list of wells, like { Media: [{ labware: "Res1", well: "1" }] }, but got 5.` |
| a source list is empty, a well isn't on the deck, or a well is listed twice | `Media's source wells are empty. List at least one, or leave Media out.` / `Media's source well 2: ` and `deck.checkWell`'s message / `Res1 1 is one of Media's source wells twice. List each once.` |
| `stockWellsOf`: no such component | as for components: `There's no component called "Dye" in this plan. Add it to the plan's components first.` |
| `sourceWellsOf`: `name` isn't text, or is blank after trimming | `A column's name must be a component or a well label, but got 5.` (naming the value) |
| `sourceSplit`: the name's column isn't in the draft, or makes no stage; or it has no wells | `Media has no column with an amount in this table.` / `Choose a well for Media to draw from.` |
| `addTransferTable`, `updateTransferTable`, `transferTableStages`: the draft has problems | the first problem's message |
| `addTransferTable`: `beforeId` isn't a stage or `null` | `There's no stage "9" to add a transfer table before.` |
| `addTransferTable`: `beforeId` is inside a tip group | `A transfer table sits between tip groups, so it can't go before stage 3, “Drugs”.` (Inside a transfer table or a randomization: each one's "stay together" message.) |
| `transferTableProblems`, `sourceSplit`, `transferTableStages`: `at` isn't a stage or `null` | `There's no stage "9" in the plan.` |
| `removeTransferTable`: its stages are all the plan's stages | `This transfer table's stages are all the plan's stages, and a plan needs at least one. Add a stage outside it first.` |
| an edit of its stages' transfers (`addTransfer`, `addTransfers`, `changeVolume`, `changeStageVolumes`, `removeTransfer`) | `Stage 3, “Media”, is part of a transfer table: change its amounts in the table.` |
| `renameStage` of one of its stages | `Stage 3, “Media”, is part of a transfer table: it's named after its component.` |
| `removeStage` of one of its stages | `Stage 3, “Media”, is part of a transfer table: clear its column in the table, or remove the whole table.` |
| `removeTipChange` of one of its stages | `Every stage of a transfer table starts on new tips, so these can't be removed.` |
| `removeTipChange` of the stage just after it | `This tip change keeps stage 7, “Wash”, off the transfer table's tips. A transfer table never shares tips with other stages.` |
| `addStage`, `addMixStep` without `takeTips` just after its last stage (a `beforeId` that's the stage after it, or `null` when it's last) | `A stage added here would share the transfer table's tips. Add it with new tips, from the seam between tip groups.` |
| adding a stage, mix step, randomization or transfer table inside it (a `beforeId` that's one of its stages but its first), or a stage or mix step with `takeTips` before its first stage | `A transfer table's stages stay together, each on its own tips: add before its first stage or after its last.` |
| `moveItems`: one of its stages without the transfer table, to a place outside its own transfer table | `Stage 3, “Media”, belongs to a transfer table, which moves its stages with it: move it within the table, move the whole transfer table, or copy the stage.` |
| `inTipGroup` names a transfer table's box | `Box 3 is a transfer table: only its own stages can be moved inside it.` |
| `inTransferTable` names a box that isn't a transfer table, or with items that aren't only that transfer table's stages | `Box 3 isn't a transfer table.` / `Box 3 is a transfer table: only its own stages can be moved inside it.` |
| `inTransferTable`'s position is outside its stages | as for `inTipGroup`: `Box 2 has positions 0 to 3, but got 7.` |
| `setTransferTables`: not a list, or an entry isn't an object with exactly its four properties | `The transfer tables must be a list, but got 5.` / `Transfer table 2 must be an object with exactly "id", "table", "sources" and "stages".` |
| `setTransferTables`: an ID isn't `"t"` and a whole number of at least 1, or is repeated | `Transfer table 2's ID must be "t" and a whole number, like "t1", but got "x".` / `Transfer tables 1 and 3 both have the ID "t2".` |
| `setTransferTables`: `stages` isn't a non-empty list of `{ component, stage }`, names a stage not in the plan or twice, a component twice, or a component that isn't one of its table's headers (trimmed) | `Transfer table 2: its stages must be a non-empty list of objects with exactly "component" and "stage".` / `Transfer table 2: its stage "9" isn't in the plan.` / `Transfer table 2: stage "5" is listed twice.` / `Transfer table 2: Media has two stages.` / `Transfer table 2: its stage for Dye has no column in its table.` |
| `setTransferTables`: a stage isn't named after its component | `Transfer table 2: stage "5" must be named “Media”, after its component.` |
| `setTransferTables`: its stages aren't in its columns' order, aren't consecutive in stage order, one isn't the only stage of its tip group, or one is a mix step | `Transfer table 2: its stages must be in the order of its columns.` / `Transfer table 2: its stages must come one after another, in stage order.` / `Transfer table 2: stage "5" shares tips with another stage. Every stage of a transfer table starts on new tips.` / `Transfer table 2: stage "5" is a mix step.` |
| `setTransferTables`: a randomization without stages sits before one of its stages other than its first | `Randomization 2 sits before stage "5", inside transfer table 1. A randomization sits between tip groups.` |
| `setTransferTables`: a stage is owned by another transfer table, or by a randomization | `Stage "5" belongs to two transfer tables, 1 and 2.` / `Stage "5" belongs to transfer table 2 and randomization 1.` |
| `pasteItems`: a transfer table item in a version 1 to 3 copy | the form message: `Can't paste: item 2 isn't a stage, tip group or randomization as the transfer designer copies them.` |
| `pasteItems`: a transfer table's values or stages refused | `Can't paste: item 2: ` and `setTransferTables`' message without its `Transfer table 2: ` prefix, e.g. `Can't paste: item 2: its stage for Dye has no column in its table.` |
| `deleteItems`: `items` isn't a non-empty list, or an item isn't in its form or in the plan | as for `moveItems` (above), with `delete`: `The things to delete must be a list of stages, tip groups, randomizations, transfer tables or mixing boxes, but got 5.`, and the item messages unchanged (mixing boxes named since 2026-11-11, as for `moveItems`) |
| `deleteItems`: a randomization's stage without its randomization (the first in column order) | `Stage 5, “Drug A”, belongs to a randomization: delete the whole randomization, or change it in its card.` |
| `deleteItems`: a transfer table's stage without its transfer table (the first in column order) | `Stage 3, “Media”, belongs to a transfer table: delete the whole transfer table, or change it in its wizard.` |
| `deleteItems`: a mixing box's mix step without its mixing box (the first in column order) | `Stage 7, “Mix 1 of 3”, belongs to a mixing box: delete the whole mixing box, or change it in its wizard.` |
| `deleteItems`: every stage of the plan | `That's every stage in the plan, and a plan needs at least one. Leave one stage, or add a new one first.` |
| A mixing box's `id` isn't one of the plan's (every function taking one, except `mixingBoxAt`, which gives `null`, as `transferTableAt` does) | `There's no mixing box "m9" in the plan.` |
| a mixing box's draft isn't an object with exactly `way`, `wells`, `tipType` and `probes`, and optionally `type` | `A mixing box's draft must be an object with exactly "way", "wells", "tipType" and "probes", and optionally "type", but got 5.` (2026-12-28) |
| the draft's `type` isn't a type of mix (2026-12-28) | `changeStageSettings`' message: `"T9" isn't a type of mix. The types are "Standard", "T1", "T2", "T3", "T4", "T5".` |
| the draft's `way` isn't one of `MIXING_WAYS` | `The way to mix must be one of "freshTip", "sameContents", but got "byRow".` (`MIXING_WAYS`, joined by `, `) |
| the draft's `wells` isn't a list, a well isn't on the deck, or a well is listed twice | `The wells to mix must be a list of wells, like [{ labware: "Plate1", well: "A1" }], but got null.` (as `mixWells`) / `Well to mix 3: ` and `deck.checkWell`'s message / `Plate1 A1 is a well to mix twice. List each once.` |
| the draft's `tipType` or `probes` | `setTipType`'s or `setTipProbes`' message, unchanged |
| `addMixingBox`, `updateMixingBox`: the draft has no wells | `Pick at least one well to mix.` |
| `addMixingBox`, `updateMixingBox`: a `"freshTip"` draft with a reservoir trough, a well of a labware whose grid has one row (`isTroughGrid`; Andy, 2026-11-11, decision C; section 3, "Its groups"); for `updateMixingBox`, also when the draft is the box's own (checked before "nothing changes") | `A fresh tip for every well can't mix reservoir troughs until that's checked in simulation: Res1 1. Use one tip for wells with the same contents, or leave the troughs out.` (the first such well in probe order) |
| `mixingGroups`: `at` isn't a stage or `null` | `There's no stage "9" in the plan.` |
| `addMixingBox`: `beforeId` isn't a stage or `null` | `There's no stage "9" to add a mixing box before.` |
| `addMixingBox`: `beforeId` is inside a tip group | `A mixing box sits between tip groups, so it can't go before stage 3, “Drugs”.` (Inside a randomization, a transfer table or another mixing box: each one's "stay together" message.) |
| `mixedContentsOf`: the stage isn't a mixing box's mix step | `Stage 3, “Drugs”, isn't part of a mixing box.` (or `There's no stage "9" in the plan.`) |
| `removeMixingBox`: its mix steps are all the plan's stages | `This mixing box's mix steps are all the plan's stages, and a plan needs at least one. Add a stage outside it first.` |
| an edit of its mix steps' wells (`addTransfer`, `addTransfers`, `changeVolume`, `removeTransfer`, `mixWells`, `unmixWell`) | `Stage 7, “Mix 1 of 3”, is part of a mixing box: change its wells in the mixing box.` |
| `renameStage` of one of its mix steps | `Stage 7, “Mix 1 of 3”, is part of a mixing box: it's named by its place in the box.` |
| `changeStageSettings`, `setStageMix`, `setMixStepType` on one of its mix steps, or `setTipType`, `setTipProbes` on its tip change | `Stage 7, “Mix 1 of 3”, is part of a mixing box: its tips and its type of mix are set in the mixing box.` (2026-12-28; until then `… its tips are set in the mixing box, and it mixes with the standard mix.`) |
| `removeStage` of one of its mix steps | `Stage 7, “Mix 1 of 3”, is part of a mixing box: change its wells in the mixing box, or remove the whole mixing box.` |
| `removeTipChange` of one of its mix steps | `Every mix step of a mixing box starts on new tips, so these can't be removed.` |
| `removeTipChange` of the stage just after it | `This tip change keeps stage 10, “Wash”, off the mixing box's tips. A mixing box never shares tips with other stages.` |
| `addStage`, `addMixStep` without `takeTips` just after its last mix step (a `beforeId` that's the stage after it, or `null` when it's last) | `A stage added here would share the mixing box's tips. Add it with new tips, from the seam between tip groups.` |
| adding a stage, mix step, randomization, transfer table or mixing box inside it (a `beforeId` that's one of its mix steps but its first), or a stage or mix step with `takeTips` before its first mix step | `A mixing box's mix steps stay together, each on its own tips: add before its first mix step or after its last.` |
| `moveItems`: one of its mix steps without the mixing box | `Stage 7, “Mix 1 of 3”, belongs to a mixing box, which moves its mix steps with it: move the whole mixing box, or copy the mix step.` |
| `inTipGroup` names a mixing box's box | `Box 3 is a mixing box: nothing can be put inside it.` |
| `inTransferTable` names a mixing box's box | as for any box that isn't a transfer table: `Box 3 isn't a transfer table.` |
| `setMixingBoxes`: not a list, or an entry isn't an object with exactly its three properties | `The mixing boxes must be a list, but got 5.` / `Mixing box 2 must be an object with exactly "id", "way" and "stages".` |
| `setMixingBoxes`: an ID isn't `"m"` and a whole number of at least 1, or is repeated | `Mixing box 2's ID must be "m" and a whole number, like "m1", but got "x".` / `Mixing boxes 1 and 3 both have the ID "m2".` |
| `setMixingBoxes`: `way` isn't one of `MIXING_WAYS` | `Mixing box 2: ` and the draft's way message |
| `setMixingBoxes`: `stages` isn't a non-empty list of stage IDs, names a stage not in the plan, or one twice | `Mixing box 2: its stages must be a non-empty list of stage IDs.` / `Mixing box 2: its stage "9" isn't in the plan.` / `Mixing box 2: stage "5" is listed twice.` |
| `setMixingBoxes`: a stage isn't a mix step, has no mixed wells, or isn't named by its place | `Mixing box 2: stage "5" isn't a mix step.` / `Mixing box 2: stage "5" mixes no wells.` / `Mixing box 2: stage "5" must be named “Mix 2 of 3”, by its place.` |
| `setMixingBoxes`: a well is mixed by two of its mix steps | `Mixing box 2: Plate1 A1 is mixed by two of its mix steps.` |
| `setMixingBoxes`: its stages aren't consecutive in stage order, one isn't the only stage of its tip group, or their tips differ | `Mixing box 2: its stages must come one after another, in stage order.` / `Mixing box 2: stage "5" shares tips with another stage. Every mix step of a mixing box starts on new tips.` / `Mixing box 2: its mix steps must all load the same tips, but stage "6" loads BC1070 on 8 probes and stage "5" BC230 on 4.` |
| `setMixingBoxes`: a stage is owned by two mixing boxes | `Stage "5" belongs to two mixing boxes, 1 and 2.` (A stage of a randomization or a transfer table is never a mix step, which their own checks refuse, so a stage owned by one of them and a mixing box is refused by the mix step check of whichever is checked second.) |
| `setMixingBoxes`: a randomization without stages sits before one of its mix steps other than its first | `Randomization 2 sits before stage "5", inside mixing box 1. A randomization sits between tip groups.` |
| `pasteItems`: a mixing box item in a version 1 to 5 copy | the form message: `Can't paste: item 2 isn't a stage, tip group or randomization as the transfer designer copies them.` |
| `pasteItems`: a mixing box's values or stages refused | `Can't paste: item 2: ` and `setMixingBoxes`' message without its `Mixing box 2: ` prefix, e.g. `Can't paste: item 2: stage "5" mixes no wells.` (the stage named by its new ID, as pasted stages' messages are; roadmap, "Technical debt", "Some messages use internal terms") |
| `isWellUsed`, `isWellToFill`, `moveWell`: a well isn't on the deck | `deck.checkWell`'s messages, unchanged, e.g. `"Z99" isn't a well on Plate1. Its wells are A1 to H12.` |
| `moveWell`: `to` is `from` | `Res1 3 is where it is already. Choose another well to move it to.` |
| `moveWell`: `from` isn't in use | `The plan doesn't use Res1 7, so there's nothing to move.` |
| `moveWell`: `from` is a randomization's well to fill | `Wells a randomization fills can't be moved.` (Andy, 2026-11-02: the short form) |
| `moveWell`: `to` is in use | `Plate1 A1 is already used in the plan. Move to a well the plan doesn't use.` |

`moveWell`'s messages name a well by its labware's name in the deck description and the well, as this
module's other messages do (e.g. `Res1 3`); a tool may show its own wording instead.

**Order of checks.** The first problem found is reported:
- `addTransfer`: the operation list's checks of the transfer (its form, then the stage rule), then
  its source well on the deck, then its destination well (`deck`'s messages), then its stage in the
  plan, then, for a mix step, that it's a mixed well. So a badly formed transfer gets the operation
  list's message, never a confusing one from a later check.
- `addTipChange`: in the table's order (not a stage, the first stage, already has new tips), then
  a randomization's stage (2026-11-05, item 20).
- `removeTipChange`: `START`, then none at `key`, then the transfer table refusals (its stage's,
  then the stage just after it), then the mixing box refusals (the same two), then a randomization's
  stage, then the stage just after a
  randomization's last stage, then a stage a randomization without stages sits before.
- `setTipType`: none at `key`, then a mixing box's mix step's tip change (2026-11-11), then the tip
  type. `setTipProbes`, `changeStageSettings`, `setStageMix`, `setMixStepType`, `mixWells`,
  `unmixWell` and `renameStage` likewise check a mixing box's mix step right after the stage (or tip change)
  exists, before their own checks.
- `changeStageSettings` (2026-12-28): the stage list's checks; then the names: a transfer stage's
  destination mode, then its source mode (the source's mixing depends on the destination), or a
  mix step's type; then a transfer stage's mixing, destination first, then source; or a mix step's
  mixes (source mix, then destination mix); then a change of kind.
- `setMixStepType`: the stage, then whether it's a mix step, then a mixing box's mix step, then the
  type.
- `mixWells`: the mix step, then the list, then each well on the deck.
- `setStageMix`: the stage, then a mix step, then the end, then the stage list's checks of the
  mix, then whether that end can mix.
- `setTipProbes`: none at `key`, then the list, then each probe in order, then repeats. (These three
  messages moved here from the stage list, unchanged, with probes, on 2026-10-30.)
- `addComponent`: the name (`checkName`, then used), then the color (text, then used).
- `renameComponent`: the component exists, then the new name.
- `setComponentColor`: the component exists, then the color.
- `addToWells`: the component exists, then the volume, then each well in turn.
- `setConstituents`: the component exists, then `checkConstituents` (the whole list), then each
  constituent's family against the other components, in list order.
- `setOsmolality`: the component exists, then `checkOsmolality`.
- `setLabel`: the labware, then the label is text, then (after trimming) no other labware has it.
- `setWellLabel`: the well (`deck.checkWell`'s order), then the label is text.
- `setRandomization`: the randomization, then `changes`' form, then in this order whichever are
  given: `sources` (the list, then each source's form, well, replicates, filler and `sharesTips` in
  turn, then repeats, then each filler well's replicates, in order, then the first source's
  `sharesTips`), `fill` (the list, then each well, then
  repeats), a well in both (on the result), `seed`, `volume`, then, if any of `settings`, `tipType`
  and `probes` is given, whether it has stages (refused if so), then `settings` (the stage list,
  the mixing rule, then not a mix step's), `tipType`, `probes`.
- `runRandomization`: the randomization, then `forAll`'s form, then its values in the order
  `sourceMode`, `sourceMixes`, `destinationMode`, `destinationMixes`, `tipType`, `probes`, then
  the problems (`randomizationProblems`), then step 9's refusal (an end turned to mix that can't,
  destination first), first stage first, checked on the run's result before it's given back.
- `addRandomization`, `placeRandomization`: the randomization (for `placeRandomization`), whether
  it has stages, then `beforeId` inside another randomization's stages (the "stay together"
  message), then `beforeId` a stage, then inside a transfer table, then a place it can sit; then
  `seed`, then `volume`.
- `renameRandomization`: the randomization, then the name's rule (text, blank, length,
  characters), then another randomization having it.
- `setRandomizations`: the list; then each randomization in turn: its form (exactly its
  properties), its ID, its name's rule, the checks of `setRandomization` on its values (`settings`, `tipType` and
  `probes` only when not `null`), `fill`'s order and `probes`' order, then `stages` (form, then
  whether `settings`, `tipType` and `probes` are `null` exactly when `stages` isn't empty, each stage in the plan, not twice, no well twice,
  consecutive and in stage order, sharing no tip group with a stage outside it (its first stage,
  then the stage after its last), not a mix step); then IDs repeated, then names repeated,
  then stages owned by two randomizations; then, against the whole new list, each `beforeId` (a
  place it can sit, so never inside another randomization's stages).
- `sourceGroups`, `setSourceSharesTips`, `moveSource`, `removeSources`: the list, then the index
  (`from`, `index`, or each of `indexes`), then `shares` or the place (its form and range, then its
  position), then, for `setSourceSharesTips`, the first source set to share.
- `setWellLabels`: that `labels` is an object; then each labware in turn, in the order it holds
  them: on the deck, its wells an object, not empty, then each of its wells in turn: on the grid,
  then its label is text, not blank, without spaces at its ends.
- `moveItems`, `copyOf`, `copyItems`: the list, then each item in turn (its form, then that it's
  in the plan, then for a tip group that its ID starts one); then the place's form and range, then
  a randomization's, transfer table's or mixing box's box, then the container rule; then, for
  `moveItems`, a randomization's stage without its randomization, then a transfer table's stage
  without its transfer table (unless the place is inside its own transfer table), then a mixing
  box's mix step without its mixing box.
- `readTransferTable`: the table's form (the list, then each row in turn: a list, its length,
  then each cell text); then the problems, in reading order (section 3).
- A draft (`transferTableProblems`, `sourceSplit`, `transferTableStages`, `addTransferTable`,
  `updateTransferTable`): for `updateTransferTable` the transfer table first; then the draft's form
  (an object with exactly its two properties, then `table`'s form, then `sources`: an object, then
  each key in its order: not blank, then its list, then each well on the deck, then repeats);
  then `at` (or `beforeId`: a stage or `null`, then a place it can sit); then the problems, the
  table's in reading order, then "adds nothing", then each column's sources in column order (no
  source well, no wells chosen, a well that isn't a source well, a well the table fills; for each,
  the first such in its list).
- The refusals for a transfer table's stages come after the edit's own checks that the stage (or
  `beforeId`, or tip change) exists, and before any other check. The refusals for a mixing box's
  mix steps likewise, and after the transfer table's (a stage is never both).
- A mixing box draft (`mixingGroups`, `addMixingBox`, `updateMixingBox`): for `updateMixingBox` the
  mixing box first; then the draft's form (an object with exactly its four properties and
  optionally `type`, then `way`, then `wells`: the list, then each well on the deck, then repeats;
  then `tipType`, then `probes` in `setTipProbes`' order, then `type`); then `at` (or `beforeId`: a stage or `null`, then, for adding, the "stay
  together" refusals of randomizations, transfer tables and mixing boxes, then a place it can sit);
  then, for adding and updating, at least one well; then no reservoir trough in a `"freshTip"`
  draft (`mixingGroups` doesn't check this one); then, for updating, "nothing changes".
- `mixedContentsOf`: the stage, then whether a mixing box owns it.
- `setMixingBoxes`: the list; then each mixing box in turn: its form (exactly its properties), its
  ID, `way`, then `stages` (form, each stage in the plan, not twice, each a mix step, mixing at
  least one well, named by its place, consecutive and in stage order, each the only stage of its tip
  group (its first, then each after it), every tip change loading the first's tips, no well in two
  of its mix steps); then IDs repeated; then stages owned by two mixing boxes; then each
  randomization without stages, in order, sitting before a mix step of one other than its first.
- `setTransferTables`: the list; then each transfer table in turn: its form (exactly its
  properties), its ID, `table`'s form, `sources`' form (as a draft's), then `stages` (form, each
  stage in the plan, not twice, each component a column's header, no component twice, each stage
  named after its component, in the columns' order, consecutive and in stage order, each the only
  stage of its tip group (its first, then each after it), not a mix step); then IDs repeated; then
  stages owned by two transfer tables; then a stage owned by a transfer table and a randomization;
  then each randomization without stages, in order, sitting before a transfer table's stage other
  than its first.
- `addStage`, `addMixStep`: `beforeId` a stage or `null`, then the transfer table refusals (inside
  it, `takeTips` before its first stage, then just after its last stage), then the mixing box
  refusals in the same order, then the randomization refusals in the same order (inside it, `takeTips` before its first stage, then just after its
  last stage).
- `addStageWithNewTips`, `addMixStepWithNewTips`: `beforeId` a stage or `null`, then inside a
  transfer table, then inside a mixing box, then inside a randomization.
- `deleteItems`: the list, then each item in turn (as `moveItems`); then a stage of a randomization,
  transfer table or mixing box without its owner (the first such in column order, whichever kind);
  then every stage of the plan.
- `moveWell`: `from` on the deck, then `to` on the deck (`deck.checkWell`'s order), then the same
  well, then `from` in use, then `from` a well to fill, then `to` in use.
- `pasteItems`: the copied items' form and version, then each item in turn, in order (its form,
  then its values in the order its edits check them: name, settings, each transfer, tips, then a
  randomization's values and stages); then the place, as above.
- `setLabels`: that `labels` is an object; then each entry in turn, in the order it holds them: its
  labware on the deck (`deck`'s message), then its label: text, not blank, no spaces at its ends,
  not its own labware's name; then, on the new table as a whole, that no two labware show one label
  (counting a labware without a label by its name), naming the first such pair in the deck's order.

## 6. Test cases
Each becomes at least one unit test in `transfer-designer.test.js`, inside
`describe("transfer-designer", …)`. Each row of section 5 has at least one test, and so does each
order of checks.

**Naming a stage** (2026-12-31): for a plan's second stage named `Mix plate`, `stageNamed` gives
`Stage 2, “Mix plate”` and `stageNamedInText` gives `stage 2, “Mix plate”`.

**Configuration**
- `config/pipetting-modes.js`: each mode's properties are exactly `name`, `technique`,
  `mixingTechnique`, `pairedSource`, `pairedMixingSource`, `liquidType`, `speed`, `ends`,
  `touchesLiquid` (2026-12-28: the two pairs added; the existing test listing a mode's properties
  gains them); `speed` a number above 0 (2026-12-15); `touchesLiquid` a boolean, `true`
  for every mode whose `ends` include `"source"`, and a mode with `false` has `mixingTechnique`
  `null`; names valid and unique; `mixingTechnique` a valid name
  other than `technique`, or `null`; liquid types follow Biomek's rule; `ends` valid; for each end,
  no technique, liquid type and speed repeated together among its modes' techniques and mixing
  techniques (so two modes may share a technique and liquid type if their speeds differ, as Slow,
  Medium and Fast do); each end has at least one mode; `DEFAULT_PIPETTING_MODE` names a mode usable
  at both ends. **The pairs** (2026-12-28, decision 7a): `pairedSource` and `pairedMixingSource`
  are each a valid name or `null`; a mode with a `pairedSource` has `ends` exactly
  `["destination"]`; a mode with a `pairedMixingSource` has a `pairedSource`; neither is any
  `technique` or `mixingTechnique` of a mode usable at the source. **The names Biomek must find**
  (2026-12-15, item 36, now with `config/former-names.js`): none of the modes' techniques, mixing
  techniques, pairs or liquid types is one of `GP_V1_NAMES`' techniques or liquid types, or a key
  of `FORMER_TECHNIQUES` (a file holding one would write files GP_v2 refuses). The same check
  applies to `config/mixing.js`'s types' techniques and `MIX_STEP_LIQUID_TYPE`.
- `config/tip-types.js`: a non-empty list of valid names, none repeated; `DEFAULT_PROBE_COUNT` a
  whole number from 1 to 8.
- `config/mixing.js`: `DEFAULT_MIX` is accepted by the stage list as a mix (a stage given it at
  either end is accepted); `DEFAULT_MIX` as exported here can't be changed. **The types of mix**
  (2026-12-28): `MIX_STEP_TYPES` is a non-empty list of `{ name, technique, usesMix }`, exactly those
  properties; names and techniques valid names, each unique among the types; `usesMix` a boolean;
  no type's technique is any mode's `technique`, `mixingTechnique`, `pairedSource` or
  `pairedMixingSource`; `MIX_STEP_LIQUID_TYPE` a name following Biomek's rule;
  `DEFAULT_MIX_STEP_TYPE` the name of a type whose `usesMix` is `true`; `mixStepTypes()` gives the
  names in `config/` order. (`MIX_STEP_MODE`'s test is removed with it.)
- `config/former-names.js` (2026-12-28, decision 6): `GP_V1_NAMES` holds exactly the eight pairs of
  section 3 ("Configuration"), typed out in the test (right here, unlike elsewhere: they're fixed
  history, what old files hold, never changed with `config/`, as `old-settings.md` says), each standing for what the table says, and is frozen; every mode
  or type it stands for is a mode or type in `config/`, or a key of `FORMER_MODE_NAMES` or
  `FORMER_MIX_TYPE_NAMES`; `FORMER_TECHNIQUES`' values are each a current technique (a mode's
  `technique`, `mixingTechnique`, `pairedSource` or `pairedMixingSource`, or a type's technique),
  `FORMER_MODE_NAMES`' values each a mode's name, `FORMER_MIX_TYPE_NAMES`' each a type's name; no key
  of the three maps is a current name of its kind; every key and value is a valid name. (Today two
  maps are empty: the checks pass on them, and each check is also run on a small map built in the
  test, e.g. `{ Old_name: <a current mode's name> }` passing and `{ <a current mode's name>: … }`
  failing, through the same checking function, so it's known to work before a rename needs it.)

**Plans and modes**
- `defaultSettings()` gives exactly `{ sourceMode: DEFAULT_PIPETTING_MODE, destinationMode:
  DEFAULT_PIPETTING_MODE, mixType: null, sourceMix: null, destinationMix: null }` (2026-12-28).
- `emptyPlan()` gives one stage named `NEW_STAGE_NAME` with default settings, `START` tips of the
  first tip type on the first `DEFAULT_PROBE_COUNT` probes (`[1, 2, 3, 4]`), an experiment name of `""`, no
  well labels (`{}`), no randomizations (`[]`), and nothing else; its `stageId` is
  that stage.
- `setExperimentName` sets `"Exp36"`; trims `" Exp36 "` to `"Exp36"`; `""` and `"  "` remove the
  name; giving the name it already has returns the same plan; `5`, `"Exp 36"` and a name of 41
  characters throw with `checkExperimentName`'s messages, leaving the plan unchanged.
- `probesFor` gives `[1]` for 1 and all eight for 8; 0, 9, 2.5 and `"4"` throw.
- `modeSettings` and `modeOf` round-trip every mode at every end it allows (`modeOf(end, { ...settings,
  ...modeSettings(end, m) })` is `m`); a mode not allowed at an end throws (a destination-only mode
  at the source); `modeOf` of a mix step's settings is `null` at both ends (2026-12-28).
- **Setting a mode resets nothing** (decision 7a): on a stage mixing at both ends with Medium at
  both, `changeStageSettings` with the destination set to Fast keeps `sourceMode`, `sourceMix` and
  `destinationMix`; setting the source to Slow keeps the destination's mode and mix.
- **Every end is a mode:** `changeStageSettings` refuses `sourceMode` `"Fastest"`, a destination-only
  mode as `sourceMode`, and `destinationMode` `"Fastest"`, each with `modeSettings`' message; with a
  bad source and a bad destination, the destination is reported (the order of checks); a mix step
  with `mixType` `"T9"` gets the type message. Each leaves the plan unchanged.
- **The pairing in the stored plan** (decision 7a): a stage with a paired destination mode (found in
  `PIPETTING_MODES` by `pairedSource`) and any source mode stores only the two names; its
  `biomekSettings` give the pair's technique at the source (`biomek-settings.md` tests the values).
  Changing its destination to an unpaired mode changes its `biomekSettings` source technique to the
  source mode's own, and its stored `sourceMode` and `sourceMix` are unchanged.

**Settings saved by older builds** (2026-12-28): the tests of 2026-12-15 under "Plans made for
GP_v1" (`GP_V1_NAMES` and `fromGpV1Settings`) are **removed** with the function; what they checked
is now tested in `old-settings.test.js` (`old-settings.md`, section 6), and `GP_V1_NAMES`' contents
in this file's config tests (above). Opening older plans is tested in `plan-file.test.js`, and
pasting older copies below ("Copied items version 8").

**Stages and stage order**
- After every kind of edit, the stage order holds every stage exactly once, and the operation
  list's blocks (`groupByStage()`) are in the same order as those stages in the stage order.
- `addStage` before a stage puts it there in `stageOrder`; with `null`, last; it's called
  `NEW_STAGE_NAME` and copies the settings of the nearest transfer stage before it; added before the
  first stage, the nearest after it. Its mixes are copied too: copying a stage with a `sourceMix`
  and a `destinationMix` gives a stage with the same mixes and modes. Copying a T3 mix step gives
  a T3 mix step (2026-12-28).

**Mix steps**
- `addMixStep` gives a stage called `NEW_MIX_STEP_NAME`, with `isMixStep` `true`; with no other mix
  step, the default mix step settings (`{ sourceMode: null, destinationMode: null, mixType:
  DEFAULT_MIX_STEP_TYPE, sourceMix: null, destinationMix: DEFAULT_MIX }`, built from `config/`, not
  from fixed values: CLAUDE.md, "Tests follow `config/`"); with one before it whose `destinationMix`
  differs, that mix; with none before it but one after, that one's.
- **Own kind:** `addStage` right after a mix step copies the transfer stage before the mix step,
  not the mix step; `addMixStep` right after a transfer stage copies the nearest mix step, or the
  defaults. With only mix steps, `addStage` gives the default settings.
- `isMixStep` is `false` for a transfer stage and for an ID that isn't a stage.
- `mixWells` with three wells adds three transfers, each from the well into itself of
  `MIX_STEP_VOLUME`, in the mix step; given one it mixes already and one it doesn't, it adds one;
  given only wells it mixes, it returns the same plan. Refused: a transfer stage; a well not on the
  deck. Each leaves the plan unchanged.
- `unmixWell` removes that well's transfer only; refused for a well the mix step doesn't mix.
- `mixWells` refuses `null`, a single well (not in a list) and a list holding `5`; `unmixWell`
  refuses `undefined` and `"A1"`; each with its message, never a crash.
- `changeStageSettings` refuses each mix step row of section 5: a type taking a mix (found by
  `usesMix`) with a source mix, and without a destination mix; a type taking none (found by
  `usesMix` `false`; skipped if none) with a destination mix, and with a source mix, each naming the
  type; a stage holding a transfer between two wells given the default mix step settings; a mix
  step holding mixed wells given `defaultSettings()`. It accepts either change of kind for a stage
  without transfers, and a T type with both mixes `null`. (2026-12-28: the rows for
  `MIX_STEP_MODE`'s technique at one end only and for a mix step's speeds are gone, with their
  tests: the stage list refuses one end only, and a stage holds no speeds.)
- **Types** (2026-12-28, decision 7d): `mixStepType` of a new mix step is `DEFAULT_MIX_STEP_TYPE`;
  `setMixStepType` to a type without a mix (`usesMix` `false`, found in `MIX_STEP_TYPES`) gives that
  type and both mixes `null`, as one edit (one undo state); back to `DEFAULT_MIX_STEP_TYPE` gives it
  `DEFAULT_MIX` as its destination mix, whatever mix it had before; from one type without a mix to
  another, both stay `null`; to its own type, the same plan. Refused, each with its message and the
  plan unchanged: a transfer stage, `"9"`, a mixing box's mix step, `"T9"`, `null`. In the table of
  which parts of the plan each edit may change, `setMixStepType` changes only `stageList`.
- **A T type mix step and the volume checks:** a T step mixing a well holding less than the
  smallest mix a Standard step allows has no mix problem. The well's volume is worked out from
  `config/` (CLAUDE.md, "Tests follow `config/`"), never typed: its labware's `deadVolume` plus
  `MIX_STEP_VOLUME` (so the placeholder transfer is no overdraw) plus half of `MIN_MIX_VOLUME`
  divided by `DEFAULT_MIX.share` / 100 (so a Standard step's mix of what it holds is under
  `MIN_MIX_VOLUME`, a mix problem); the test checks that a Standard step there is a mix problem
  before relying on it. The T step (`stagesWithMixProblem` doesn't name it) and isn't short; the
  same step switched to Standard is a mix problem.
- **Empty wells, every type** (decision 7d, decision D kept): a mix step of each type in
  `MIX_STEP_TYPES` mixing a well that holds nothing is a contents problem
  (`stagesWithContentsProblem` names it); mixing a well holding `MIX_STEP_VOLUME` above its dead
  volume isn't, for any type.
- A plan file whose mix step has a source mix, or no destination mix, is refused with `stage N: `
  and that message (`plan-file.md`, check 6).
- **Own kind, at the start:** `addStage` before a mix step that comes first in the stage order,
  with a transfer stage after it, copies that transfer stage.
- `addTransfer` into a mix step refuses a transfer between two wells, and a well into itself of
  any volume but `MIX_STEP_VOLUME`; accepts a well into itself of `MIX_STEP_VOLUME`. `changeVolume`
  refuses a mix step's transfer, and `changeStageVolumes` refuses a mix step with mixed wells (and
  one without), each with `changeVolume`'s message (2026-11-11).
- A mix step's mixed well holding at least `MIX_STEP_VOLUME` changes no well's contents; a well
  holding less above its dead volume is a contents problem (`stagesWithContentsProblem`).
- In the table of which parts of the plan each edit may change: `addMixStep` changes `stageList`
  and `stageOrder` (and `tipChanges` with `takeTips`, as `addStage`); `mixWells` and `unmixWell`
  only `operationList`.
- `config/mixing.js`: `MIX_STEP_VOLUME` is a number above 0; `MIX_VOLUME_TOLERANCE` (2026-11-11, item 34) is a number
  above 0 and below 100.
- `addStage` with `takeTips` before a stage with a tip change moves the tip change to the new stage;
  without it, the new stage joins the tip group before.
- `addStage` before the first stage keeps the `START` tips first.
- `addStage` before a stage that isn't in the plan throws.
- `addStageWithNewTips`, in a plan of three stages with `START` tips on BC230 `[1, 2]` and a tip
  change of BC1070 `[1, 2, 3, 4]` before stage 3:
  - before stage 3 (the first of its tip group): the new stage comes just before stage 3, with a
    tip change of its own loading BC230 `[1, 2]` (the tips in use there); stage 3's tip change is
    unchanged; the tip groups are stages 1 and 2, the new stage, then stage 3;
  - before stage 2 (inside a tip group): the new stage gets a tip change of BC230 `[1, 2]`, and so
    does stage 2, which had none; four tip groups;
  - before stage 1: the new stage is first, with the `START` tips (BC230 `[1, 2]`), unchanged; old
    stage 1 gets a tip change of BC230 `[1, 2]`; no tip change is keyed by the new stage;
  - with `null`: the new stage is last, with a tip change of BC1070 `[1, 2, 3, 4]` (the tips in use
    at the end), and nothing after it changes;
  - the new stage's settings are copied as `addStage`'s are, and it has no transfers;
  - before a stage that isn't in the plan throws `addStage`'s error, and the plan given is
    unchanged.
- (In these cases "stage 3" and the others name the original stages by ID; their places in the
  stage order change once the new stage is in.)
- `addMixStepWithNewTips` adds a mix step (`isMixStep`), named `NEW_MIX_STEP_NAME`, as
  `addStageWithNewTips` adds a stage, in the same plan: before stage 3, before stage 1 and with
  `null`, with the same tip changes as the cases above.
- In the table of which parts of the plan each edit may change, `addStageWithNewTips` and
  `addMixStepWithNewTips` change `stageList`, `stageOrder` and `tipChanges`.
- `removeStage` removes a stage with transfers, and its transfers, and takes it out of the stage
  order, leaving the others in their order; removing the only stage throws.
- **Removing a tip group's first stage keeps the group's tips** (2026-11-11; this test fails on the
  code before it, which dropped the tip change; the existing test named `removeStage removes a stage
  and its transfers, takes it out of the stage order leaving the others in their order, and its tip
  change goes` checks a stage whose tip change has no stage to move to, and is renamed to say so,
  its expectations unchanged): tip groups [1, 2] on the `START` tips and [3, 4, 5]
  on the second tip type (`TIP_TYPES[1]`, skipped with fewer than 2) on `[1, 2]`, keyed by 3;
  `removeStage` of 3 leaves [1, 2] and [4, 5], the tip change now keyed by 4 with the same tip type
  and probes, and `tipGroups` giving the same two groups' tips as before; stage 4 then removed too:
  keyed by 5; then 5: the group is gone and its tip change with it ([1, 2] alone). A tip group's
  only stage removed: its tip change goes, and the next group keeps its own. The last stage in the
  stage order, first of its group, removed: its tip change goes. A stage in the middle of a group
  removed: no tip change moves. The same through `deleteItems` (below) and through
  `removeRandomization` and `removeTransferTable` (their stages' tip changes never move onto a
  stage outside them: the stage just after them keeps its own).
- **The rule's reach** (a regression test, not a change: a run already keeps a source group's tips,
  section 3, "Sharing tips"): a randomization run again after its first source, which started a
  group of sources sharing tips, is taken out: the next source's stage starts the group, keyed with
  its tips (the same tip type and probes); every other test of runs, updates and moves passes
  unchanged.
- Removing the first stage, when the second has its own tip change, makes that tip change the
  `START` one, with its tip type and probes.
- `renameStage` and `changeStageSettings` change only that stage; the stage list's errors pass
  through.
- `stageEnds` counts transfers cumulatively in run order, leaving out stages without transfers.
- `stagesWithContentsProblem` names the stage whose transfer draws more than a well's usable
  volume, and the stage whose transfer fills a well over its capacity, and no other; with only a
  well that starts over its capacity, it's empty. (On the real deck, with `D` and `C` taken from
  `config/labware-types.js` for the labware chosen, as `contents-tracking.md` does.)

**Mixing**
- `setStageMix` on a Medium source with `{ share: 90, times: 3, speed: 400 }` gives `sourceMix`
  that mix and changes nothing else (`sourceMode`, `destinationMode`, `destinationMix` as they
  were); its `biomekSettings` then give Medium's `mixingTechnique` at the source. `setStageMix` with
  `null` gives `sourceMix` `null`. The same at the destination. (2026-12-28: until then the test
  checked the technique switched in the stored settings.)
- `setStageMix` with a different mix on an end that already mixes changes the mix only.
- `setStageMix` refuses: a stage that isn't in the plan; a mix step (2026-12-28; until then "an end
  whose technique and liquid type aren't a mode's", and "a speed no mode has", whose tests go); an
  end `"middle"`; switching on at a Non-Contact destination (a mode with `mixingTechnique` `null`,
  found in `config/`); a mix the stage list refuses (its message, e.g. a share of `0`). Each leaves
  the plan unchanged.
- `changeStageSettings` refuses a mix at a destination that can't mix (`canMix` `false`), with its
  message; the source's refusal can't be reached with today's `config/` (every source can mix:
  checked by a test that `canMix` is `true` at the source for every pair of modes, so the case is
  known not to arise until `config/` changes), and its message is tested through a code path the
  build keeps small (the check calls `canMix`, tested in `biomek-settings.test.js`). (2026-12-28:
  the refusals of a mix with a mode's `technique`, and of no mix with its `mixingTechnique`, are
  gone with their tests: no technique is stored.)
- **The source mixes before a paired destination:** a Slow source mixing with a Non-Contact
  destination (found by `pairedMixingSource` not `null`) is accepted by `changeStageSettings`.
- `addStage` after a stage that mixes gives a stage that passes the check (it copies matching
  settings).
- `setStageMix` giving the mix the end already has (equal values, or `null` on an end that doesn't
  mix) returns the same plan.
- In the table of which parts of the plan each edit may change, `setStageMix` changes only
  `stageList`.
- **Tests and REPL examples written before mixing layer (b)** that give a stage a mix give it with
  `setStageMix`, or with the five settings and a mix (2026-12-28: no technique to match). What each
  test checks doesn't change.
- `stagesWithMixProblem` names a stage whose destination mix is under the minimum (an empty well given
  0.05 µL, mixed at 90%), and no other; a plan without mixing gives an empty `Set`.

**Transfers**
- A stage's first transfer goes before the next stage in the stage order with transfers (or last);
  later ones go after the stage's others.
- `addTransfers` adds all, in order, as one plan; if one fails, the plan is unchanged and the error is
  the operation list's.
- A transfer to a well not on the deck, or in a stage not in the plan, throws; a transfer that's
  `null` gives the operation list's message.
- `changeVolume` changes only that transfer's volume; the other transfers are the very same objects
  as before (sharing).
- **`changeStageVolumes`** (2026-11-11), on a plan with three transfer stages, 1, 2 and 3, each with
  transfers (stage 2's with volumes that differ, e.g. 10, 20 and 30 µL, between wells of more than
  one labware), and a mix step:
  - **Every transfer of the stage** gets the volume: stage 2's three transfers all have 25 µL
    after; each keeps its position, stage, source and destination (compared field by field with
    the plan before), and `transfersIn(plan, "2")` lists them in the same order.
  - **Nothing else changes:** stages 1's and 3's transfers are the very same objects as before
    (sharing, as for `changeVolume`); the operation list's length and each position's stage are
    unchanged; the stage list, stage order, tip changes, components, starting contents, labels,
    well labels, randomizations and transfer tables are the very same values as before.
  - **One edit:** a single call gives the new plan; the plan given is unchanged (its transfers
    still 10, 20 and 30 µL).
  - **The same as `changeVolume` one by one:** the plan it gives holds the same transfers as
    `changeVolume` applied to each of the stage's positions in turn.
  - **Already that volume:** a stage whose transfers all have the volume gives back the very same
    plan (`===`); one where only some do changes the others.
  - **Exact equality, no rounding:** a stage with transfers of 33.3333 and 33.33 µL has volumes
    that differ (a tool reading them sees two values); a stage all at 33.3333 given `33.33` changes
    every transfer to 33.33 (not the same plan); a stage all at 33.33 given `33.33` gives back the
    same plan. A stage all at `0` given `-0` gives back the same plan (`-0 === 0`); a stage all at 5
    given `-0` sets every transfer as the operation list stores it.
  - **A stage with one transfer** changes it, as `changeVolume` would.
  - **Volumes the operation list accepts:** `0` and a decimal such as `12.5` are set as given.
    (No volume here comes from `config/`, so the tests name their volumes as literals.)
  - **Refused**, each with its section 5 message, the plan unchanged: an ID that isn't a stage
    (`"9"`); a stage with no transfers; a mix step (with mixed wells, made with `mixWells`, each a
    well into itself of `MIX_STEP_VOLUME`, and without); a randomization's stage with no transfers
    (the owner's message, before the empty stage's); a randomization's
    stage and a transfer table's stage (their owners' messages); a volume of `-5`, `"abc"`, `null`
    and `NaN` (the operation list's message; a refused volume changes none of the stage's transfers,
    not even the first). The order of checks: a stage that isn't one is reported before a bad
    volume; an owned stage before an empty stage; an owned stage, a mix step and an empty stage
    before a bad volume.
  - **Contents problems** aren't refused: a volume that overdraws a source still gives the plan,
    and `stagesWithContentsProblem` then names the stage, as after `changeVolume`.
- `removeTransfer` removes only that transfer.
- With stages 1, 2 and 3, each with one transfer, removing stage 2's transfer leaves the stage order
  1, 2, 3; removing stage 3's leaves 1, 2, 3 too.
- Giving a stage its first transfer leaves the stage order as it was:
  - an empty plan's stage 1, then stage 2 added last; stage 2's first transfer leaves 1, 2 (not
    2, 1);
  - stages 1 and 2 with transfers, then stage 3 and stage 4 each added before stage 2 (1, 3, 4, 2);
    stage 4's first transfer leaves 1, 3, 4, 2 (not 1, 4, 3, 2);
  - stage 1 with transfers, stage 2 added last, stage 3 added before stage 2, stage 4 added last
    (1, 3, 2, 4); stage 4's first transfer leaves 1, 3, 2, 4 (two stages without transfers above it,
    in the opposite order to how they were added).
- In the first of those, with a tip change before stage 2, stage 1 is still first after stage 2's
  first transfer, with the `START` tips, and the tip change is still keyed by stage 2.
- `transfersIn` gives each transfer's position, and `[]` for a stage without transfers and for an ID
  that isn't a stage.

**Tip changes**
- `tipGroups` and `START` are tested in `tip-groups.test.js` (`tip-groups.md`); here, `tipGroups`
  re-exported from this module gives the same groups as the shared module's.
- `addTipChange` takes the tip type and probes in use (with `START` on `[1, 2]`, a tip change added
  before stage 2 has `[1, 2]`); adding before the first stage, twice in one place, or before a stage
  that isn't in the plan throws; `canAddTipChange` is `false` for each.
- `setTipType` with a known type works; an unknown one throws; it leaves the probes as they were.
- `setTipProbes` sets `[1, 2, 3, 4]`; stores `[3, 1, 2]` as `[1, 2, 3]`; accepts `[1]` and all
  eight; leaves the tip type as it was; with none at `key` throws.
- `setTipProbes` errors: `"1,2"`, `[]` and `null` give the probes-list error; `[0]`, `[9]`,
  `[2.5]` and `["1"]` give the probe-number error, and `[1, 9, 10]` names `9`; `[3, 1, 3]` gives
  the repeated-probe error, naming 3.
- Changing the `probes` list given to `setTipProbes` afterwards doesn't change the plan.
- `removeTipChange` merges the two tip groups; for `START` it throws.
- `tipsUsed` (tip types named from `TIP_TYPES`, not written out, and counts from `probesFor`, so
  changing `config/` breaks no test; CLAUDE.md, "Tests follow `config/`"). "The first tip type" is
  `TIP_TYPES[0]` and "the second" `TIP_TYPES[1]`; each test that uses the second runs only when
  `TIP_TYPES` has at least 2 entries (and is skipped otherwise), so shortening the list breaks no
  test:
  - a new plan (no transfers) gives `[]`;
  - one stage with a transfer and the `START` tips on `probesFor(DEFAULT_PROBE_COUNT)` gives one
    entry, the first tip type, counting `DEFAULT_PROBE_COUNT`;
  - section 3's example gives the first type 12 and the second 2, in `TIP_TYPES` order, though the
    second type's tips come before the first's last ones in the run;
  - a plan using only the second tip type (the `START` tips set to it) gives only that type;
  - the list is in `TIP_TYPES` order, not run order: the `START` tips set to the second tip type
    with a transfer, then a tip change to the first tip type with a transfer, lists the first type
    first;
  - two tip groups of the same type and probes, each with transfers, count twice;
  - a tip group whose stages have no transfers counts nothing, and adding one transfer to it makes
    it count; a group with a transfer stage without transfers and one with transfers counts in
    full;
  - the `START` tip group's stages have no transfers and a later tip group's do (a tip change
    loading the second tip type, or the first on other probes, before a later stage with a
    transfer): only the later group counts, and the `START` tips count nothing;
  - a group whose only stage is a mix step mixing one well counts;
  - a randomization that has run counts the tips of its stages' tip changes, with nothing done for
    it: the count equals the sum over `tipGroups` with transfers;
  - a randomization whose sources A1 to A3 share tips (the filler on new tips of its own) counts
    that group's tips once: running it adds the tips of two tip changes to its tip type's count
    (A1 to A3's, and the filler's, each loading the randomization's probes), where the same
    randomization with no source sharing adds four (counts from the randomization's tip type and
    probes, not written out);
  - a plan with a contents problem is still counted;
  - **it matches the Biomek files:** for each of the plans above that has transfers, except the
    one with a contents problem, the counts equal what `writeRunFiles(plan, timestamp)`
    (`file-writer.md`) loads, so the two can't drift apart. The timestamp is a fixed `Date` (e.g.
    `new Date(2026, 9, 28, 1, 57, 32)`), and each plan is given an experiment name and set up to
    have no problems, so `writeRunFiles` accepts it: every transfer's draw is covered by starting
    contents, and the mix-step plan gets starting contents so its mixed well holds enough to mix
    (no mix problem) and the mix step's draw is covered. To read the files: take `Stages.csv`'s
    rows (after the header) whose `NewTip` is `1` (the tip-change rows); strip the double quotes
    from each one's `LoadProbes` (the file writer quotes a field holding a comma, e.g.
    `"1,2,3,4"`; a single probe is written `1`, unquoted); count its comma-separated probe numbers;
    and add the counts up by the row's `TipType`. The result, in `TIP_TYPES` order, equals
    `tipsUsed(plan)`;
  - changing the list it returned doesn't change the next one.

**Components and starting contents**
- `addComponent` refuses a used name or color, and a blank name; it trims the name.
- `renameComponent` renames in every well, keeping each well's components in order; to a used name
  it throws; to its own name (also with spaces at the ends) it returns the plan unchanged.
- `removeComponent` empties wells left with nothing.
- `addToWells` adds on top: 500 then 1000 µL gives 1500 µL; other components stay; 0, −5 and
  `"10"` throw; a component not in the plan throws; a well listed twice gets the volume once.
- `emptyWells` empties only those wells; the components stay; an empty well is left as it is.
- `addComponent` gives the new component `constituents: []`, its properties in the order `name`,
  `color`, `constituents`. (The existing tests that compare a component to `{ name, color }` are
  updated to this shape: the specification changed, not the tests' purpose.)
- `setConstituents` replaces the list: setting `[{ Dye 10 mM }]` then `[{ Dye 5 mM }]` leaves one
  constituent at 5; setting `[]` leaves none; names are trimmed; the given list isn't changed, and
  changing it afterwards doesn't change the plan.
- `setConstituents` throws for a component not in the plan, and passes on `checkConstituents`'s
  messages (a bad amount, a unit not configured) unchanged.
- One family per name: with Hy-Soy at 4 g/L in "Feeding media", setting Hy-Soy at 10 mM in
  another component throws the family message naming Feeding media and g/L, the units from
  `unitsOf`; with two other components carrying Hy-Soy, the first in the plan's order is named,
  with its own unit; Hy-Soy at 500 mg/L (the same family) is accepted; in the only component
  carrying Hy-Soy, changing it from g/L to mM is accepted; two constituents in the list being set,
  Hy-Soy in g/L then Drug A in mM, are checked each against the other components only. (Units in
  these tests are named by symbol and read from `config/concentration-units.js`, as
  `concentrations.md`, section 6, says.)
- The order of checks: a component that doesn't exist is reported before a bad list; a bad amount
  (`checkConstituents`) before a family clash in a later entry.
- `renameComponent` keeps the component's constituents, including one named as the component
  was; `removeComponent` removes them; `setComponentColor` keeps them.
- `concentrationsOf` with a well 20% from a component carrying Dye at 10 mM gives
  `[{ name: "Dye", family: family("mM"), value: 0.2 × 10 × factor("mM") }]` (within 1e-12); an
  empty well, or one holding only components without constituents, gives `[]`; after a transfer of
  50 µL from a trough of that component into a well holding 1000 µL of Media, the well's value is
  `10 × factor("mM") × 50 / 1050` at the snapshot after that transfer, and `[]` at the snapshot
  before it.
- `concentrationsOf` checks the well through the snapshot only: a well of `5` throws the
  snapshot's message naming `volumeFractionsOf`; an `end` of `undefined` throws its labware
  message.
- `concentrationsOf` with a well 10% from a component carrying `Cells` in `CELL_DENSITY_UNIT`
  (`config/concentration-units.js`) at 1500000 gives one entry in `familyOf(CELL_DENSITY_UNIT)`,
  value `0.1 × 1500000`.

**Seeding densities** (the labware is found in `DECK` by its type's growth area, never named:
one whose `growthAreaOf` isn't `null`, and one whose is; the area and volume are taken from
`growthAreaOf` and `totalVolumeOf`, so changing `config/` never breaks a test)
- On labware with a growth area, a well holding `V` µL, 10% from a component carrying Cells at
  1500000 cells/mL: `[{ name: "Cells", value: seedingDensity(0.1 × 1500000, V, growthAreaOf(that
  labware)) }]` (within 1e-12 of the value).
- The same well also holding Dye in mM gives only the Cells entry; a well carrying no cells, an
  empty well, and a well carrying cells on labware without a growth area each give `[]`.
- Two components carrying Cells add before the seeding density is worked out (one entry).
- The volume is the whole well's, dead volume included: a well holding just its dead volume of the
  suspension gives `seedingDensity(1500000, deadVolumeOf(labware), growthAreaOf(labware))`, not 0.
- After a transfer that adds Media to the well, the cell density falls but the seeding density at
  the snapshot after it is the same as before (the cells are the same; only the liquid grew), within
  1e-12; after a transfer that takes half the well away, it halves.
- Errors: an `end` of `undefined` throws the snapshot's labware message (as `concentrationsOf`); a
  labware `"Bench"` holding nothing in the snapshot throws the deck's no-such-labware message.
- Inputs aren't changed.
- The REPL (`scripts/repl.js`): `seedingDensitiesOf` in the transfer designer's topic, with a plan
  whose component carries Cells, on a labware with a growth area and on one without (labware
  named as they're named in `config/deck.js` today, e.g. `Plate1` and `Deep1`).

**Osmolality** (2026-11-05)
- `addComponent` gives the new component `osmolality: null`, its properties in the order `name`,
  `color`, `constituents`, `osmolality`. (The existing tests that compare a component to `{ name,
  color, constituents }` are updated to this shape: the specification changed, not the tests'
  purpose.)
- `setOsmolality` sets `300`, then `290.5`; `0` is kept as `0`, not as none; `null` removes it; a
  value above 1000 (e.g. `2800`) is accepted. Setting the value it already has (also `null` on a
  component with none) gives back the same plan object.
- `setOsmolality` throws for a component not in the plan (reported before a bad value), and passes
  on `checkOsmolality`'s message for `-5`, `"300"`, `NaN`, `Infinity` and `undefined`, naming the
  component.
- `renameComponent` keeps the osmolality; `setComponentColor` and `setConstituents` keep it, and
  `setOsmolality` keeps the constituents; `removeComponent` removes it with the component.
- `osmolalityOf` with a well holding only Media at 300 gives `{ value: 300, missing: [] }`; after a
  transfer of 100 µL of Water (0) into a well holding 900 µL of Media (300), the well gives
  `value` 270 (within 1e-9 mOsm/kg, as `osmolality.md` compares) at the snapshot after that transfer and 300 at the snapshot before it;
  with Water given no osmolality instead, `{ value: null, missing: ["Water"] }` after the transfer
  and `{ value: 300, missing: [] }` before; an empty well gives `{ value: null, missing: [] }`.
- `osmolalityOf` checks the well through the snapshot only, as `concentrationsOf` does: a well of
  `5` throws the snapshot's message naming `volumeFractionsOf`.
- Osmolality never reaches the Biomek files: `writeRunFiles` (`file-writer.md`) gives identical
  files (names and texts) for a plan with experiment name, starting contents and transfers whose
  components have osmolalities (`300`, `0`) and for the same plan with every osmolality `null`.
- The REPL's `transfer-designer` topic loads `setOsmolality` and `osmolalityOf`, with an example
  of each beside `concentrationsOf`'s (CLAUDE.md, "Keep the REPL complete").

**Stock tables** (2026-11-05). Tests pass `COMPONENT_COLORS` as `colors` unless they say
otherwise, and work out expected colors from it (CLAUDE.md, "Tests follow `config/`").
- **The form:** `readStockTable` and `addStocks` throw the form message for `[]`, `5`, a row that's
  `[]`, rows of different lengths and a cell that's `null`; then the colors message for `colors` of
  `5` and `[5]`. A header alone (`[["Name"]]`) reads as `{ stocks: [], problems: [] }`.
- **The example:** the header `Name`, `Osmolality`, `Hy-Soy (g/L)`, `Yeast (g/L)`, `Drug A (mM)`,
  `DMSO (%)`, rows `Feed` `310` `4` `0.5` `` ``, `Drug A 10mM` `1450` `` `` `10` `100`, `Water` `0`
  (rest blank), on a plan with Media: three stocks with the first three free colors in
  `COMPONENT_COLORS` order (Media's taken), Feed carrying Hy-Soy 4 g/L and Yeast 0.5 g/L, Drug A
  10mM carrying Drug A 10 mM and DMSO 100 %, Water nothing with osmolality 0; no problems.
  `addStocks` gives a plan whose components are Media then those three, each as read.
- **Headers:** `osmolality`, `OSMOLALITY (mOsm/kg)` and `Osmolality(mOsm/kg)` are osmolality
  columns; `Osmolality (mosm/kg)` isn't (it's read as a constituent named Osmolality in an
  unknown unit: a problem). Every `unit` of `CONCENTRATION_UNITS` in brackets is read as itself,
  and every key of `UNIT_SPELLINGS` as its value (the expectations built from the two lists, not
  written out); `(UM)`, `(G/L)`, `(mm)`, `(mg/mL)` and `(% v/v)` are unknown units when they're
  neither a unit nor a spelling (checked against the configuration, so a test of one that becomes
  configured is skipped rather than wrong); `( mM )` is mM; `Salt (A) (mM)` is the constituent
  `Salt (A)` in mM. The unknown-unit message lists `CONCENTRATION_UNITS`' units in order. Each header
  problem in section 5 is reported at its cell, and the cells under it aren't read (a bad amount
  under it gives no second problem).
- **Ignored:** a fully blank column between two others, and a fully blank row, give no problem and
  no stock, and the problems after them keep their places (row and column indexes count them).
- **Names:** a blank name in a row with text; `Media` when the plan has Media (and ` Media ` with
  spaces); a name repeated in a later row (the later row is the problem): each at its name cell, in
  section 5's words. The rows with a name problem aren't tried, so they take no color and the next
  row takes the color they would have taken.
- **Amounts:** `4`, `0.5`, `.5`, `4.`, `1,500,000` (1500000), `1.5e6` and `1e-7` are read; blank,
  `0` and `0.0` add nothing; `-4`, `+4`, `4 g`, `two`, `1.2.3`, `e5`, `0x10` and `1e400` are problems
  at their cell. Cells in a row whose name is a problem are still read (a bad amount there is a
  second problem, its message naming the row by name, or `Row N` for a blank one, N the row index
  plus 1).
  The same for osmolality, except `0` is the value 0 (and `-5` a problem).
- **Trying rows:** on a plan where Feeding media carries Hy-Soy in g/L, a table with a `Hy-Soy (mM)`
  column gives a whole-row problem to every row with an amount in it, each with `setConstituents`'s
  message (naming Feeding media) prefixed with its own row's name and `: `; rows without an amount
  there are added. Problems come in section 3's reading order.
- **What's tried:** a table with one bad header (`KCl`) and two good rows tries and colors both rows
  (their `color` not `null`), reading only the good columns. A row whose try fails takes no color:
  in a table of three rows where the second fails its try, the third row gets the color the second
  would have had.
- **Colors:** with `colors` of two colors, one taken by the plan, a table of three rows gives the free
  one to the first row and a whole-row problem to the second and third; `color` is `null` for rows
  with a problem.
- **Adding:** `addStocks` throws the first problem's message when there are problems, and the no-
  stocks message for a header alone; it doesn't change the plan it's given; its result is one plan
  (undone as one edit by `plan-history`).
- **Writing out:** `stockTable` of an empty plan is `[["Name"]]`; of a plan with no osmolalities has
  no Osmolality column; with Drug B in µM in one component and mM in another (first met in µM), the
  mM one's 0.5 mM is written under `Drug B (µM)` as 0.5 × the mM factor ÷ the µM factor, worked out
  from `CONCENTRATION_UNITS` (`500` with today's factors); a 0.0003 mM amount in a µM column is
  written without floating-point noise (`0.3` with today's factors, not `0.30000000000000004`); an osmolality of `1e-7` is `1e-7`; constituent columns follow first-met
  order; components follow the plan's order.
- **Round trip:** for a plan of several components (with osmolality, without, one carrying cells
  at 1500000 cells/mL, one carrying nothing), `addStocks(emptyPlan(), stockTable(plan),
  COMPONENT_COLORS)` gives the same names, osmolalities and constituents (amounts compared after
  converting to the base unit, within 1e-9 relative), with no problems.
- **Configuration:** in `transfer-designer.test.js` only (ADR 0009: the module that uses it), not in
  `concentrations.test.js`: every value of `UNIT_SPELLINGS` is a `unit` of `CONCENTRATION_UNITS`, and
  no key is one.

**The REPL** (`scripts/repl.js`): `readStockTable`, `addStocks` and `stockTable` in the transfer
designer's topic, with an example of each (CLAUDE.md, "Keep the REPL complete").

**Copied decks** (2026-11-06). A test plan, built in a helper: Media (osmolality 300) and Drug A
(Drug A 10 mM) at Start in a reservoir trough and a deep well, one stage moving some Media and some
Drug A into one plate well, labeled `Cond 1`, its plate labeled `Assay plate`. Labware is taken from
`config/deck.js` by type, never named, and every volume is worked out from `config/labware-types.js`
(starting volumes the labware's dead volume plus what the stage draws plus some to spare; the
overdraw, dead-volume and overfill snapshots below likewise), so changing a capacity or dead
volume never breaks a test (CLAUDE.md, "Tests follow `config/`"). Tests pass `COMPONENT_COLORS` as
`colors` unless they say otherwise. Empty plans are `emptyPlan().plan`.
- **Copying at the end:** three wells in `listContents()` order, the trough and deep well holding
  their starting volumes minus what the stage drew, the plate well holding both components; both
  components with their details; both labels; `format`, `version` and `point` as given. Copying at
  Start gives the starting contents. A component no listed well holds isn't copied. A well's small
  real amount (a serial dilution's tail, e.g. 1e-7 µL of Drug A) is copied as the snapshot gives it.
- **Refused:** a snapshot after an overdraw, and after a draw into the dead volume, throw the
  copy's message; a snapshot whose only problem is an overfill is copied, with the overfilled
  volume. `point` of `5` or `"  "` throws its message, before any other check.
- **Pasting into an empty plan** gives starting contents, components (with their colors,
  constituents and osmolality) and labels such that `copyDeck` of the result at Start equals the
  copy (but `point`); labware and wells without labels get the copy's. The result is one plan; the
  given plan is unchanged.
- **Start must be empty:** a plan holding anything at the start (one well, then three) throws the
  not-empty message (`1 well holds`, `3 wells hold`), so pasting the same copy twice is refused the
  second time; a plan with components and stages but nothing at the start pastes.
- **Components:** a plan with Media (nothing at the start) at osmolality 300 and its own color keeps
  that color and pastes; with Media at 290, or carrying a constituent the copy's doesn't, it throws
  the mismatch message and pastes nothing; a new component whose copied color is taken gets the
  first free color of `colors` that no copied component carries (a test where the first free color
  is a later copied component's own: the later one keeps its own); with `colors` all taken, the
  no-free-color message.
- **Labels:** a well already labeled `Cond 1` pastes; labeled `Cond 2`, the well message (naming
  the labware by its label); a labware labeled `Assay plate` pastes; labeled `Plate A`, the labware
  message; another labware already labeled `Assay plate`, `setLabel`'s message.
- **The form:** `pasteDeck` throws the not-a-copied-deck message for `5`, `null`, `{}`, copied items
  (`COPIED_ITEMS_FORMAT`), an extra property, and a `version` of `0` and `1.5`; the newer-version
  message for `COPIED_DECK_VERSION + 1`, also with an extra property; the damaged message for each
  part in section 5, in property order (a bad `point` and bad `wells` together give the `point`
  message), a component listed twice, a well listed twice, and a well holding a component not
  among `components`.
- **Round trip through text:** `pasteDeck(emptyPlan().plan, JSON.parse(JSON.stringify(copyDeck(…))),
  COMPONENT_COLORS)` gives the same as pasting the object.
- Nothing reaches the Biomek files differently: `writeRunFiles` for a plan whose starting contents
  came from a paste equals that for the same starting contents made by `addToWells`.

**The REPL** (`scripts/repl.js`): `copyDeck` and `pasteDeck` in the transfer designer's topic, with an
example of each (CLAUDE.md, "Keep the REPL complete").

**Labware**
- `labwareUsed` lists starting contents', transfers' and well labels' labware in deck order; a
  labware with only a well label is listed.
- `setLabel` trims; a blank label, or the labware's own name, removes it; a label that isn't text,
  or labware not on the deck, throws; `labelOf` falls back to the name.
- `setLabel` refuses a label another labware has (also with spaces at the ends), and the name of
  another labware without a label; giving a labware the label it already has changes nothing.
- `setLabels` sets the whole table: `{ Plate: "Deep", Deep: "D1" }` is accepted (in that order too),
  and so is swapping two labware's labels; `{}` removes every label.
- `setLabels` refuses `null` and a list, labware not on the deck, a label of `5`, `""`, `"  "`,
  `" Assay plate"` and `"Plate"` for Plate, and `{ Plate: "Deep" }` while Deep has no label in the
  new table, each with its message; a refused table leaves the plan unchanged.

**Well labels**
- `emptyPlan()`'s `wellLabels` is `{}`; `wellLabelOf` gives `null` for any well of it.
- `setWellLabel` labels `{ labware: "Deep", well: "A1" }` `"Cond 1"`, and `wellLabelOf` gives
  `"Cond 1"`; `wellLabels` is `{ Deep: { A1: "Cond 1" } }`. A reservoir trough (`"5"`) can be
  labeled.
- `setWellLabel` trims `"  Cond 1 "` to `"Cond 1"`; `""` and `"   "` remove the label, and removing
  a labware's last label removes the labware from `wellLabels`; removing a label a well doesn't
  have gives back the same plan, and so does giving a well the label it has.
- Two wells may share a label; a label with spaces inside (`"Cond 1"`) and with other characters
  (`"Drug A 10 µM"`) is accepted.
- `setWellLabel` with `5` as the label, a well not on the grid, and labware not on the deck, each
  throws with its message; `wellLabelOf` with a well not on the deck throws.
- `setWellLabels` sets the whole table: `{ Deep: { A1: "Cond 1", A2: "Cond 1" }, Res: { "5":
  "Media" } }` is accepted; `{}` removes every label.
- `setWellLabels` refuses `null` and a list; labware not on the deck; `{ Deep: 5 }`, `{ Deep: [] }`
  and `{ Deep: {} }`; a well `"Z99"`; and labels of `5`, `""`, `"  "` and `" Cond 1"`, each with its
  message; a refused table leaves the plan unchanged.
- Order of checks: `setWellLabel(plan, { labware: "Deep", well: "Z99" }, 5)` reports the well, not
  the label; `{ Bench: 5 }` reports the labware, not its wells; `{ Deep: { Z99: 5 } }`
  reports the well, not the label.
- Labeling a well leaves its contents, the transfers and everything else as they were.

**Randomizations**
Set up a plan with Deep A1 to A3 holding `Drug A`, `Drug B` and `Media`, one stage with a transfer
before, one after (each with tips of its own), and Plate1's B2 to C11 (20 wells) to fill.
- `addRandomization` before the second stage: `r1`, sitting there, with the defaults and the given
  seed and volume; a second one is `r2`; after removing `r1`, the next is `r3`. `beforeId` unknown,
  a stage inside a tip group, a seed of `0` and a volume of `-1` each throw.
- **Names** (2026-11-08): the first randomization added is named `Randomization1` and the second
  `Randomization2`; after renaming the first `HySoy_dose`, a third is `Randomization1`.
  `renameRandomization` renames one that hasn't run and one that has, leaving every stage, transfer,
  tip change and `isRandomizationOutOfDate` as they were; the same name gives back the same plan;
  `"AA levels"`, `""`, `"   "`, 41 characters, `"Drug/A"`, `"µ"` and `5` throw the name messages;
  another's name throws the "already named" message; an unknown ID throws. Undoing is the caller's
  (the plan is immutable): the plan before the rename still has the old name.
- A pasted copy of a named randomization gets `Randomization` and the smallest free number, never the
  original's name; pasting two randomizations at once into a plan holding `Randomization1` gives
  `Randomization2` and `Randomization3`.
- `renameRandomization` refuses `hysoy_dose` when another is `HySoy_dose` (the "already named"
  message, naming the other's name as stored); renaming one from `HySoy_dose` to `HYSOY_DOSE` is
  allowed (it's its own name). `setRandomizations` refuses two named alike but for capitals.
- **Existing tests that change** (the specification changed, not the tests' purpose): the
  stored-randomization fixtures given to `setRandomizations` gain a `name` after `id` (e.g.
  `Randomization1`, `Randomization2` in order); the form message lists `"name"` after `"id"`
  (eleven properties); tests comparing a whole randomization expect its `name`. No other expected
  result changes.
- `setRandomizations` refuses a randomization without `name`, a name breaking the rule (prefixed
  `Randomization 2: `), and two with one name (`Randomizations 1 and 3 are both named …`), in
  the order of checks; it accepts `Randomization7` alongside `HySoy_dose`.
- `setRandomization` sets sources and wells, with any number of filler wells; `fill` given in any
  order comes back in deck order; every row of section 5 it can give, with its message, leaving the
  plan unchanged; unchanged values give back the same plan; `stages` and `beforeId` never change.
- `randomizationProblems`: each message of section 3, in order, using `sourceName`, with the
  singular forms; `[]` when it can run.
- `sourceName`: a labeled source gives its label; `Drug A` alone gives `Drug A`; a well holding
  three components gives the one with most and ` +2`, the first on a tie; an empty well gives its
  labware's label and well name; contents are those just before the randomization (a well filled
  by the first stage is named after what it holds then).
- `runRandomization` with A1 and A2 at 8 replicates and A3 the filler (4 wells): three stages, in
  source order, named after their sources, just before the second stage, each the only stage of
  its tip group (as no source shares tips; "Sharing tips" below tests sharing), with `settings`, `tipType` and `probes`; 8, 8 and 4 transfers of `volume` from
  each source, into every well to fill exactly once; the stage after keeps its tips;
  `randomizationOf` gives `r1` for each new stage and `null` for the others; `stages` and
  `beforeId` as section 3 says; the assignment matches `assignPool` with the same pool.
- On an exact fit (A1 and A2 at 10), the filler gets no stage; two stages.
- **Several filler wells** (Res1 2, 3 and 4 each holding Media 750 µL above the trough's dead
  volume, A1 at 6 replicates, 24 wells to fill, volume 100): `fillerShares` gives `7`, `7` and `4`;
  a run makes two stages, A1's and one filler stage, named `Media`, on its own tips, whose entry in
  `stages` names Res1 2; it draws 7 transfers from Res1 2, 7 from Res1 3 and 4 from Res1 4, each
  well to fill from the share it fell in (in `fill`'s order); running again gives the same
  transfers; the pool is the same as with one filler well (the same seed gives every well to fill
  the same source, A1 or the filler, as with Res1 2 alone the filler).
- **Shares:** a filler well with less than one transfer above its dead volume takes `0`, and the
  next takes the wells; the last filler well takes all the rest even beyond its usable volume, which
  is then an overdraw; a usable volume of exactly `n` transfers (and one within a millionth of a µL
  under it, from rounding) gives `n`; filler wells listed in another order share in that order; `[]`
  with no filler wells; `null` with `volume` `null`, and with a source's replicates `null`.
- **One liquid:** filler wells holding Media and Media with DMSO (any amount), or Media in one and
  Buffer in another, give `The filler wells hold different liquids.` (last in the order of
  problems); the same components in the same proportions at different volumes, and a filler well
  holding nothing beside one holding Media, give no problem.
- **Out of date:** `false` before any run and right after a run; after topping up a filler well so
  the shares change: `true`; running again: `false`. After an edit that changes no share (a top-up
  that still fits the same transfers): `false`. After every filler well's Media is replaced by
  Buffer in the same volumes: `true` (the name), and a run renames the stage `Buffer`. After a
  problem appears (filler wells holding different liquids): `true`. A source's stage keeps its
  name if nothing it holds changed. The trial run leaves the plan given unchanged.
- **Renaming on a run:** after the component Media is renamed Buffer (`renameComponent`), the filler
  stage's name differs from what a run would give: out of date; a run renames it; one undo brings
  back the old name.
- **The filler stage after changes** (each run after the first): the first filler well unmarked
  (now taking replicates): it keeps the old stage as its own, and the filler gets a new stage keyed
  to the new first filler well; a filler well added in front: the filler keeps its stage, its entry
  re-keyed to the new first; the first filler well's share `0` (holding less than one transfer above
  its dead volume): the stage is kept, keyed to it, drawing only from the others; the first filler
  well empty and a later one holding Media: the stage is named `Media`; the first filler well
  labeled `Main media`: named `Main media`.
- **More shares:** a filler well holding nothing between two holding Media: share `0`, no one-liquid
  problem; too many replicates (the pool's problem): every share `0`; only filler wells: every well
  to fill shared; the same Media with DMSO mix reached through different transfers (fractions
  differing only by arithmetic): no problem.
- **Copying:** `copyOf` writes version 5 (since 2026-11-05, item 20; versions 2, 3 and 4 before); a run randomization with three filler wells, copied and
  pasted (`copyItems`), gives a randomization with the same filler wells, one filler stage and its
  transfers from each; a version 1 copy pastes as before; version 6 is refused as newer (version 3, then 4, then 5 before; 2026-11-05).
- **`setRandomizations`:** accepts a filler stage entry naming a filler well that isn't the first;
  refuses two entries naming filler wells of one randomization with its message.
- **Moving wells with filler wells:** `isWellUsed` is `true` for a filler well that isn't the first
  (no entry in `stages`); moving it moves its transfers and changes no entry; moving the first
  filler well moves the entry; moving a filler well onto labware of another dead volume makes the
  randomization out of date; moving an empty, unlabeled source onto other labware changes its
  name, so out of date.
- **Two randomizations:** updating the first, so a later randomization's filler well holds more,
  makes the later one out of date; each is checked against its own trial run.
- **Unknown ID:** `fillerShares` and `isRandomizationOutOfDate` throw the no-randomization
  message.
- Run again with nothing changed: the same transfers, the same stage IDs and names. With a new seed:
  the same stages, different wells (for two chosen seeds). With a new volume: the same wells, the
  new volume on every transfer.
- **Settings on its stages** (2026-11-05, item 20):
  - `addRandomization` before a stage whose settings are Slow at the source and whose tip group is
    BC1070 on 8 probes: its `settings` are that stage's, `tipType` `"BC1070"`, `probes` all eight;
    at the start of a plan: the first transfer stage's settings and the `START` tips; in a plan with
    only mix steps, `defaultSettings()`.
  - A first run gives every stage `settings` and every group's tips `tipType` and `probes`; after
    it, `settings`, `tipType` and `probes` are `null`.
  - After a run, `changeStageSettings` on one stage (aspirate Slow) and `setTipType` on another
    group's tip change (BC1070): not out of date; running again (nothing else changed) keeps both,
    and every other stage and group as it was.
  - `setStageMix` and `setTipProbes` on an owned stage work as on any stage.
  - A source added after a run, between A1 (aspirate Slow, BC1070) and A2 (Medium, BC230): its new
    stage gets A1's settings and, on new tips, A1's group's tips; added first: A1's settings (the
    nearest after) and A1's tips.
  - A source whose `sharesTips` turns `false` (splitting a group): the new group's first stage, which
    didn't start a group before, gets the tips of the group before it; turning it back `true`: it
    loses its tip change and shares again.
  - `forAll` with `destinationMode` `"Fast"` only: every owned stage's destination is Fast, each
    source end as it was; with `sourceMixes` `true`: every source end mixes, keeping a stage's own
    mix where it had one and `DEFAULT_MIX` elsewhere; `sourceMode` a mode that can't mix on stages
    that mix at the source: that end's mixing turns off (with today's `config/` every source can
    mix, so the case is `destinationMode` Non-Contact on stages mixing at the destination: their
    destination mixing turns off); `destinationMixes` `true` with such a mode throws step 9's
    message, changing nothing; `tipType` and `probes`: every group's tip
    change; `{}`: as no `forAll`. A wrong property or value throws its message.
  - `setRandomization` with `settings`, `tipType` or `probes` after a run throws its message (even
    with the same values); before a run it works as before.
  - `setRandomizations` refuses a run randomization with `settings` not `null`, and one with
    stages `[]` and `settings` `null`, each with its message.
  - Copied items: `copyOf` writes version 5, a run randomization's `settings`, `tipType` and
    `probes` `null`; a version 4 copy of a run randomization with settings pastes with them
    dropped and its stages' own settings and tips; a version 5 copy breaking the rule is refused
    with the form message; version 6 is refused as newer.
  - **Regression fixture** (`tests/fixtures/shared-tips/`): opening `randomized-plan-v9.json` and
    running `r1` with no `forAll` still gives exactly the fixture's files.
  - **Protection** (each with its message, changing nothing): `addTransfer`, `changeVolume`,
    `changeStageVolumes` (2026-11-11), `removeTransfer`, `renameStage`, `removeStage` on an owned
    stage; `removeTipChange` of a
    group's tip change; `addTipChange` before a stage sharing tips; `addStage` before its second
    stage, with `takeTips` before its first, and without `takeTips` just after its last; allowed:
    `addStageWithNewTips` just after its last, and `addStage` without `takeTips` before its first
    when it's the plan's first (its first stage getting its own tip change with the tips it had).
    A run, `removeRandomization`, `moveItems` and `moveWell` still change its stages.
  - **Starting settings:** `addRandomization` with a mix step just before its place takes the
    transfer stage before the mix step; with only mix steps before it, the nearest transfer stage
    after it.
  - **Tips kept on a later run:** A1 and A2 sharing tips set to BC1070, A1 taken out and run: A2's
    group keeps BC1070; a source turned to share tips with the group above joins its tips.
  - **Nothing kept, or a new filler stage:** every source replaced, the old first stage Slow on
    BC1070: every new stage Slow and every group BC1070; the filler wells replaced (the old filler
    stage aspirating Fast on BC1070 on 8 probes, the others on BC230): the new filler stage Fast on BC1070, 8 probes, while
    the other stages keep theirs.
  - **`forAll` refused:** `destinationMixes` `true` with a stage dispensing Non-Contact throws its
    message naming that stage, the plan unchanged (2026-12-28: the case of a stage whose end isn't
    one of the modes is gone with its test); `forAll` `tipType` when the randomization's
    first stage is the plan's first: `START`'s tip change gets it.
  - **`randomizationStageValues`:** the example of section 3; all stages alike gives every value;
    before a run, its own values;
    after a group's tips change with its ✎ (`setTipType`), `tipType` `null`; an unknown ID throws.
- After `setRandomization` takes A2 out of `sources`, its stage is still in `stages`
  (`randomizationOf` still `r1`); the next run removes it. After adding A4: a new stage after the
  last, on new tips. Replacing the only source of a randomization whose stage is the plan's only
  stage runs without error (new stage first).
- Added before the run's first stage: its first stage gets the `START` tips, set to its tips, and
  the old first stage a tip change of its own loading the tips it had.
- `removeStage` of the stage a randomization sits before moves it to the next stage, or `null`; of
  the stage just after a randomization's last stage, gives the stage after that its own tips.
  `removeTipChange` of that stage's tip change throws its message.
- `placeRandomization` moves one that hasn't run; one that has, throws.
- `runRandomization` with a problem throws its message, leaving the plan unchanged.
- `removeRandomization` takes out the randomization and its stages; the tip change the run added
  after it stays; with no stages, only the randomization; when its stages are all the plan's
  stages, it throws, and `canRemoveRandomization` is `false`.
- `setRandomizations` accepts the randomizations of a plan after running (the round trip a plan file
  makes), and refuses each of its rows in section 5, in the order of checks, prefixed
  `Randomization N: `.
- `setRandomizations` accepts a randomization whose stage's well was taken out of its sources
  before a rerun; refuses one well with two stages; refuses a randomization sitting before another
  one's second stage, even when loading both at once (from a plan with none).
- Every function leaves the plan given unchanged; in the table of which parts each edit may change,
  `addRandomization`, `setRandomization` and `placeRandomization` change only `randomizations`;
  `runRandomization` and `removeRandomization` change `randomizations`, `stageList`, `stageOrder`,
  `operationList` and `tipChanges`; `removeStage` may change `randomizations` too. The plan that
  table's edits run on holds a randomization that has run.
- `emptyPlan()`'s `randomizations` is `[]`.

**The REPL** (`scripts/repl.js`): the randomization functions in the transfer designer's topic, with
an example that adds, sets up and runs one; and a topic of its own for `random-pool`.

**Sharing tips** (2026-11-05). Existing tests whose sources lack `sharesTips` are given
`sharesTips: false` on every source (the specification changed, not the tests' purpose); the
two existing tests of `removeTipChange`'s message after a randomization expect its new ending,
`A randomization never shares tips with other stages.` (the message changed, section 5); the
Randomizations set-up above serves, with Deep A4 holding `Drug A` at a second concentration where
four sources are needed.
- **Regression fixture** (`tests/fixtures/shared-tips/`, whose `README.md` says how it was made).
  It was captured from the code before this change was built, so these tests show that a
  randomization whose sources all start new tips gives the same Biomek files as before. **It's a
  regression fixture, not a golden file**: Andy hasn't verified its files, so it shows "unchanged",
  not "correct". Never edit it to make a test pass. The tests, in `transfer-designer.test.js`
  (they use `plan-file` and `file-writer` to read and write, as the page does):
  - `randomized-plan-v9.json`, opened with `planFromText`, then `writeRunFiles(plan, new
    Date(2026, 10, 5, 9, 30, 0))`, gives exactly the files in `biomek-files-before/`: the same
    names, in the same order (`Setup.csv`, `Stages.csv`, `Stage01_A.csv` to `Stage06_A.csv`), and
    each file's text equal character for character (line endings included) to the fixture file's,
    **except that `Stages.csv` is compared with the fixture's `Stages.csv` as GP_v2 names it**
    (2026-12-15, item 36; Andy chose this over editing or regenerating the fixture):
    - **The expected `Stages.csv`** is made in the test from the fixture's, line by line, keeping
      its CRLF line endings: the header line gets `,SrcAspSpeed,DestDispSpeed` added at its end;
      each tip-change line (`NewTip` `1`) gets `,,` added; each transfer line (`NewTip` `0`) has its
      fields `SrcTechnique` and `DestTechnique` (`Operation` in the fixture) replaced by the Medium
      mode's `technique`, its `SrcLiquidType` and `DestLiquidType` (`Medium`) by the Medium mode's
      `liquidType`, and the Medium mode's `speed` added twice at its end, written as the file writer
      writes numbers (`file-writer.md`, "How values are written"). The Medium mode's values are read
      from `config/` (CLAUDE.md, "Tests follow `config/`"), not typed out: since 2026-12-28 (option
      C) as `biomekSettings` gives them for a stage with Medium at both ends and no mixes
      (`biomek-settings.md`), which equal the Medium mode's own `technique`, `liquidType` and
      `speed` in `config/pipetting-modes.js` (Medium has no pair). The fixture's plan file, version
      9, opens through `old-settings` (`Operation` and `Medium` → the Medium mode, by
      `GP_V1_NAMES`), so this test also shows the translation keeps the files unchanged. The
      fields are found by the header's column names, not by position. The test also checks that
      every transfer line of the fixture holds `Operation` and `Medium` in those four fields before
      replacing them, so a fixture that held anything else fails loudly rather than being compared
      wrongly. (A field holding a comma is quoted in the fixture, e.g. `"1,2,3,4"`; the test splits
      lines as CSV, RFC 4180, and writes them back the same way.)
    - **Splitting lines:** the fixture's `Stages.csv` ends with CRLF, so splitting its text on
      CRLF leaves an empty piece after the last line; that piece is left as it is (nothing added
      to it), and the pieces are joined with CRLF again.
    - **Test first:** the build commits this changed test on its own, before any change to the
      code or to `config/`, and shows in the commit message (or the pull request's Build section)
      that it fails against the code at that commit. It fails there because that code writes 17
      columns, with no `SrcAspSpeed` or `DestDispSpeed` (at that commit `config/` has no `speed`, so
      the expected file holds `undefined` speeds and the old names; the failure is still on the
      header and the speed columns). The change to `config/pipetting-modes.js` is part of the code
      change that follows, which makes it pass (Andy, 2026-12-15). The fixture's files are never
      edited. **Option C (2026-12-28) doesn't change the expected file** (Medium's values are the
      same), so the test keeps passing through the change; the rule stays: any later change to what
      this test expects is committed on its own first and shown to fail against the code before it.
  - The same after Update with nothing changed: the opened plan's randomization `r1` isn't out of
    date, and after `runRandomization(plan, "r1")` the files are again exactly the fixture's (with
    `Stages.csv` as GP_v2 names it, above).
  - **With two adjacent sources sharing:** the opened plan, `setRandomization` with Deep1 A2's
    `sharesTips` `true` (sharing Deep1 A1's tips), then `runRandomization`: in `Stages.csv`, the
    rows of the tip group holding Deep1 A1's and Deep1 A2's stages begin with exactly one
    tip-change row (`NewTip` `1`, with `TipType` and `LoadProbes` as in the fixture) followed by
    the two stages' transfer rows (`NewTip` `0`) with no tip-change row between them; there's one
    fewer row with `NewTip` `1` overall than in the fixture's `Stages.csv` (the column names are
    `file-writer.md`'s, section 3, "`Stages.csv`, the stage worklist"); every transfer row (as the
    expected `Stages.csv` above gives it, GP_v2's names and speeds) and
    every Transfer From File file is as in the fixture (the same wells to each source, since
    sharing changes no well's source).
- **`sourceGroups`:** `[]` for no sources; `false, true, true, false, true` gives `[[0, 1, 2], [3,
  4]]`; every `false` gives one group per source; a first source with `true` (as a caller's list
  might hold) still starts a group; refusals with their messages.
- **`setSourceSharesTips`:** joining (`true` on a group's first, not the list's first) merges it
  and the sources sharing its tips into the group above; splitting (`false` inside a group) makes
  it and the sources after it in that group a new group; setting the list's first to `true` is
  refused; an unchanged value gives the same list; entries whose value didn't change are the same
  objects, and other properties (e.g. `replicatesText`) are kept.
- **`moveSource`:** each example of section 3, "Sharing tips"; a source moved between groups at
  each index (`0`, between two, the end) gets `false`; into a group at each position: at the top it
  starts the group and the old first shares; elsewhere it shares; a group's first moved away hands
  its tips to the next (`false`); a group's only source moved away leaves no empty group; moving to
  the very top (`between` 0) gives it `false` and the old first keeps `false`; a place pointing at
  the moved source (its own group's position, its own position + 1, `between` its own group's
  index when it's the group's only source) gives the same list; a move that changes only
  `sharesTips` (a group's first moved to `between` just above its own group, while the next shares
  it) isn't the same list; refusals with their messages, in the order of checks.
- **`removeSources`:** removing a group's first hands its tips to the next; removing every source of
  a group removes the group; removing the list's first leaves the new first `false`;
  `removeSources(s, [])` gives the same list `s`; refusals, including with a list of one source and
  an empty list (their messages, section 5).
- **The first source made `false`:** given a list whose first source holds `true`,
  `setSourceSharesTips` (on another source, its value unchanged), `moveSource` (a place that moves
  nothing) and `removeSources(s, [])` each give a new list, not the same one, whose first entry is a
  copy with `sharesTips` `false` and every other entry the same object.
- **No source at an index:** `setSourceSharesTips` and `moveSource` with index `7` on four
  sources, `1` on one source and `0` on none give the three forms of the message.
- **`tipSetsToMake`:** A1, A2 and A3 sharing and the filler on new tips: `2`; every source on new
  tips: the number of stages a run makes (`4`); on an exact fit with the filler starting a group of
  its own: the groups that get a stage only (A1 to A3 sharing: `1`); A2 sharing but A3 not: `3`;
  `null` with a problem (no seed); the same before and after a run; the plan given unchanged;
  throws for `r9` with its message.
- **A run with shared tips** (A1, A2, A3 at 4 replicates, A4 the filler; A2 and A3 sharing A1's
  tips, A4 not): four stages in source order; A1's stage has a tip change (or `START`) loading
  `tipType` and `probes`; A2's and A3's have none, so `tipGroups` gives one group of three stages
  then the filler's alone; `columnBoxes` gives the randomization's box with two tip groups; the
  stage after the randomization keeps its own tip change; the stage before it isn't joined.
- **The filler's place:** with the first filler well sharing the tips of the source above it, the
  filler's stage is in that source's group; with a later filler well marked as sharing, it changes
  nothing about the filler's stage, but the source after it in `sources` (if it shares) is in the
  filler's group; on an exact fit (no filler stage) a source sharing the filler's tips shares the
  tips of the source before the filler instead (the group's first stage that exists starts its
  tips); a source that gets no stage at the start of a group: the group's next stage starts its
  tips.
- **Rerunning with new sharing:** after a run with every source on new tips, set A2 to share
  (`setRandomization`): out of date (`isRandomizationOutOfDate` `true`); a run takes out A2's tip
  change; the transfers and stage IDs are unchanged. Set back to `false`: out of date; a run gives
  A2 a tip change again. Each as one undo with `plan-history`.
- **Reordering:** after a run, sources reordered (`setRandomization` with A3, A1, A2): out of date;
  a run puts the stages in the order A3, A1, A2 (the same stage IDs, moved), consecutive, where the
  first was; the operation list's blocks follow the new stage order; stages outside it keep their
  places and tips; the wells each source gets match `assignPool` of the reordered pool (so differ
  from before for the chosen seed). A randomization without stages sitting before its first stage
  still sits above it after the run.
- **Reordering with shared tips:** A3 moved to the top of the group A1, A2, A3 (`moveSource`), then
  run: A3's stage first with new tips, A1 and A2 sharing it.
- **At the top of the plan:** a randomization whose first stage is the plan's first, its sources
  reordered and run: the new first stage's tips are `START`'s (set to `tipType` and `probes`), no
  tip change is keyed by the first stage, and the old first stage, if it shares, has none.
- **Unchanged:** every source `false`: a run gives the same plan as before this change (each stage
  alone in its tip group, the same tip changes); running twice with nothing changed gives the same
  stage order and tip changes.
- **`setRandomization`:** a source with `sharesTips` missing, `"yes"`, or `true` on the first source
  is refused with its message; changing only `sharesTips` gives a new plan (not the same plan), and
  so does changing only the sources' order (the same sources and values, A3, A1, A2 for A1, A2,
  A3).
- **Plans saved before this change, stages out of the sources' order** (section 3, "Out of
  date"): a run randomization set with `setRandomizations` as a pre-change run could leave it:
  sources Res1 1 (taking 2 replicates), Res1 2 (the filler) and Deep A1 (2 replicates), every
  `sharesTips` `false`, its stages in the order Res1 1, Deep A1, Res1 2 (each on tips of its own),
  as unmarking the first of two filler wells and running again left it: accepted;
  `isRandomizationOutOfDate` is `true`; a run puts its stages in the order Res1 1, Res1 2, Deep A1
  (the same stage IDs and transfers) and it's no longer out of date.
- **`setRandomizations`:** accepts a run randomization whose stages share tip groups with each
  other; refuses one whose first stage shares the tip group of the stage before it, and one whose
  last stage shares with the stage after it, each with `stage "N" shares tips with a stage outside
  the randomization…`; accepts one whose stored `sharesTips` don't match its stages (out of date).
- **Removing a stage inside a shared group:** `removeStage` is never offered for an owned stage,
  but `removeStage` of the stage just after a randomization whose last group shares still gives the
  next stage its own tips.
- **Moving and copying:** moving a run randomization with shared tips keeps its tip groups;
  `copyOf` writes version 3 with `sharesTips` on each source and `tips` `null` on each sharing
  stage; pasting it gives the same tip groups, and the pasted randomization passes
  `setRandomizations`; a version 2 copy pastes with every source `false` and each stage alone; a
  version 3 copy whose first owned stage's `tips` is `null` is refused with the form message; a
  version 6 copy is refused as newer; copying one stage of a shared group gives an ordinary stage
  with that group's tips; copying two stages of one shared group and pasting `between` boxes gives
  one tip group.
- **To the top of the plan:** a run randomization whose sources A1, A2 and A3 share (A1 new tips)
  and whose filler is on new tips, sitting below a tip group, moved (`moveItems`) to `between` 0:
  its first stage's tips are `START`'s (`tipType` and `probes`), no tip change is keyed by it, A2's
  and A3's stages have no tip change, the filler's stage has its own, and the old first tip group's
  first stage gets a tip change loading the tips `START` had; it isn't out of date. Copied
  (`copyItems`) to `between` 0: the same for the copy, the original unchanged.
- **Copied items version 1 and 2 with `sharesTips`:** a version 1 copy, and a version 2 copy, whose
  randomization's source has `sharesTips` (`false` or `true`) is refused with the form message,
  `Can't paste: item N isn't a stage, tip group or randomization as the transfer designer copies
  them.`; a version 2 source that is `null` is refused with `setRandomization`'s message for a
  source that isn't an object, after `Can't paste: item N: `; a version 2 copy whose second owned
  stage's `tips` is `null` is refused with the form message.
- **Copied items version 3 disagreeing:** a version 3 copy whose sources say A2 shares A1's tips
  but whose A2 stage has `tips` (its own tip group), and one whose sources say no source shares but
  whose A2 stage has `tips` `null`: each pastes, with its stages in the tip groups the copy gives,
  and the pasted randomization is out of date; Update puts its tips as its sources say.
- **Moving wells:** moving a source that shares tips keeps its `sharesTips`.

**The REPL** (`scripts/repl.js`): `sourceGroups`, `setSourceSharesTips`, `moveSource` and
`removeSources` in the transfer designer's topic, with an example that groups three sources, moves
one to the top of its group, and runs the randomization to show the tip groups.

**Transfer tables** (2026-11-05). A test plan, built in a helper: components Media, Drug A and
DMSO; Res1 1 holding Media 3,000 µL, Res1 2 holding Media 10,000 µL, Deep1 A1 Drug A 1,000 µL,
Deep1 A3 DMSO 1,000 µL, Deep1 A4 holding Media and DMSO (a mix); Plate1 A1 to A3 labeled `Control`,
B1 to B3 `A low`; one stage, `New stage`. Volumes and counts in these tests are worked out from
`config/labware-types.js`'s dead volumes, never named (CLAUDE.md, "Tests follow config/").
- **Reading:** a header row and two rows give one column per component, each amount's wells in deck
  order; cells' spaces are trimmed; `1,500` reads as 1500, `2.5` and `.5` as numbers; blank, `0`,
  `0.0` add nothing; a column with no amounts is listed with `amounts` `[]`.
- **Each reading problem** of section 3's table, with its `row`, `column` and message; `-5`, `1e3`,
  `lots` and `5 µL` aren't amounts; a cell under a problem header or in a problem row gives no
  amount problem of its own; problems come in reading order.
- **The form:** `readTransferTable` throws for `[]`, a row that's `[]`, rows of different lengths,
  and a cell that isn't text, each with section 5's message; a one-row table and a one-column table
  are read (no amounts, no problems), and their draft's only problem is "adds nothing".
- **Blank rows:** a fully blank row between two rows (and one at the end) is ignored: no problem,
  no amounts, and the rows after it keep their row numbers in messages.
- **Stock wells:** Media gives Res1 1 then Res1 2 (deck order), not Deep1 A4; a component in no well
  gives `[]`; after `emptyWells` of Res1 1, only Res1 2.
- **A draft's problems:** "adds nothing" when every amount is blank; no stock well; no wells chosen
  (key missing); a chosen well holding a mix (Deep1 A4) or another component; a source well that's
  also a destination: a stock of Media labeled `Control` (a label a row uses), and Drug A's column
  filling Res1 2 (labeled) while Media draws from Res1 2; in section 3's order; `[]` for a good
  draft. An empty source list, a well off the deck or listed twice, and a blank key are refused
  as the draft's form (thrown); a key naming no component is accepted (since 2026-11-06, item 24).
- **The split:** Media at 190 µL into 12 wells from Res1 1 then Res1 2: Res1 1 takes as many whole
  transfers as fit in its usable volume (worked out from the dead volume) and Res1 2 the rest; a
  well with room for exactly `n` transfers takes `n`; a first well with no room passes every
  transfer on; with rows of 300 and then 100 µL, a well stops at the first transfer that doesn't
  fit, and later, smaller ones go to the next well too; contents are those just before `at` (a
  stage before `at` drawing from Res1 1 lowers its share; one after it doesn't); `sourceSplit`
  works while another column has a problem.
- **Copying the nearest transfer stage:** with a transfer stage on Slow and then a mix step just
  before `at`, the first new column copies the transfer stage's settings (not the mix step's) and
  that stage's tips.
- **Adding:** a draft of Media, Drug A and DMSO (DMSO blank in every row) before stage 1: two
  stages, named Media and Drug A, in column order, before stage 1, each the only stage of its tip
  group, stage 1 keeping its tips; their transfers as `transferTableStages` gives them; with no
  stage before, the first gets `defaultSettings()` and the `START` tips' type and probes, and the
  second the first's; added at the end after a stage on Slow with BC1070 on 8 probes: both get
  those; `transferTables` holds `t1` with the table and sources copied (changing the draft
  afterwards changes nothing) and `stages` `[{ component: "Media", stage }, { component: "Drug A",
  stage }]`; one edit (one undo state); a second table is `t2`.
- **Where it can be added:** `null`; the first stage of a tip group; before a randomization's first
  stage or another transfer table's first stage (it goes above); refused before a stage inside a
  tip group, a randomization or a transfer table.
- **Updating:** after setting the Media stage to Slow and its tips to BC1070 on 8 probes, an update
  changing Media's amounts keeps the stage's ID, settings and tips and replaces its transfers; a
  column added (DMSO amounts) between Media and Drug A gets a new stage between them with Media's
  settings and tips (the column before it); a column cleared (Drug A all blank) loses its stage;
  after two columns swap places in the table, the stages are in the new column order, keeping their
  IDs; the stage just after the table keeps its tip change; one edit; nothing to change gives the
  same plan.
- **`renamedFrom`:** the header Media changed to DMSO with `{ DMSO: "Media" }`: the Media stage is
  kept (same ID, settings, tips), renamed DMSO, with DMSO's transfers; without it, the Media stage
  is removed and DMSO gets a new stage copying the column before it (or the stage before the
  table); an entry whose old component has no stage, or whose stage another column keeps, is
  ignored.
- **Randomizations around an update:** a randomization without stages sitting before the transfer
  table's first stage still sits before its first stage after an update that removes that stage
  (its column cleared), and after one that reorders its columns so another stage is first;
  `setTransferTables` refuses a not-run randomization sitting before a stage of it other than its
  first, with its message.
- **A run randomization above a reorder** (from the code review, 2026-11-05): a randomization run
  just above a transfer table (its `beforeId` the table's first stage) has the new first stage as
  its `beforeId` after moving the table's second stage to position 0, and after an update whose
  first column is cleared and a new column added before the second; `setRandomizations` accepts the
  result.
- **`transferTableStages` with an `id`:** gives the same with `at` `null` as with its first stage.
- **Out of date:** `false` right after adding and after updating; `true` after relabeling one of its
  wells, emptying a stock at Start, adding a stage before it that draws from Res1 1 (changing the
  split), or `removeComponent` of Drug A, or the transfer table moved (`moveItems`) below a stage that draws
from Res1 1 (changing the split); `false` again after updating (for the removed component,
  after its column is deleted from the draft); still `false` after changing a stage's settings or
  tips (`changeStageSettings`, `setStageMix`, `setTipType`, `setTipProbes`).
- **Renaming a component:** Media renamed DMEM renames the header cell (also one written ` Media `,
  which becomes `DMEM`), the `sources` key, the `stages` entry and the stage's name, in one edit; the
  table stays up to date; undo brings all of it back.
- **Removing a component:** Drug A removed: its `sources` key stays (since 2026-11-06, item 24; it went
  before), its header stays, the table is
  out of date, its stage is still owned.
- **Protection:** each refusal of section 5 for a transfer table's stage: adding, removing and
  changing a transfer's volume, changing all its transfers' volumes (`changeStageVolumes`,
  2026-11-11), renaming, removing the stage, removing its tip change, removing the
  tip change just after it, adding a stage, mix step, randomization or transfer table before its
  second stage, and `takeTips` before its first; `addStage` and `addMixStep` without `takeTips`
  before the stage just after it, and with `null` when it's last, refused with their own message;
  and each allowed edit works: `changeStageSettings`, `setStageMix`, `setTipType`, `setTipProbes`,
  `addStage` before its first stage without `takeTips` (the new stage joins the tip group above),
  `addStageWithNewTips` and `addMixStepWithNewTips` before its first stage and just after its last
  (new tips of their own, the stage below keeping its tips).
- **Adding above a first transfer table:** with the transfer table's first stage the plan's first,
  `addStage` (and `addMixStep`) without `takeTips` before it: the new stage is first, on the
  `START` tips, and the transfer table's first stage has a tip change loading the tips it had
  (each of its stages still the only stage of its tip group). `removeStage` of the stage just after it gives the next stage a tip
  change loading the removed one's tips.
- **Removing:** takes out the table and its stages; tip changes on the stage after it stay; refused,
  and `canRemoveTransferTable` `false`, when its stages are all the plan's; a randomization without
  stages sitting before its first stage then sits before the stage just after it (or `null`).
- **Its own edits skip the refusals:** updating (removing a cleared column's stage, replacing
  transfers), removing, `renameComponent` (renaming its stage) and `moveWell` (its transfers) all
  work on its stages, and `removeStage`'s randomization rules still apply in them.
- **`setTransferTables`:** accepts what adding gives; each refusal of section 5, in the order of
  checks, including a stage owned by a randomization and a transfer table.
- **`columnBoxes`:** a transfer table is a `transferTable` box whose tip groups each hold one stage;
  a randomization's and a transfer table's boxes side by side are two boxes.
- **Moving and copying:** moving a transfer table between boxes keeps its stages, settings and tips;
  refused inside a tip group; a stage of it alone is refused; `copyOf` writes version 4, with
  `transferTable` and `stages`; a pasted copy is a new transfer table (the next free ID) with new
  stages, each on its own tips as copied, and the same table and sources; a version 3 copy holding
  a transfer table item is refused with the form message; **moving inside it** (Andy, 2026-11-05):
the second of three stages moved to position 0 makes it first in the stage order and in `stages`,
its column first among the component columns in `table` (a blank-header column and a column making
no stage staying where they are among the others), each stage keeping its ID, settings and its own
tip change, the stage just after the table keeping its tips, one edit, not out of date; to the
bottom (position 3), its column last among the stages' columns; with the table's first stage the
plan's first, moving another to the top gives it the `START` tips and the old first a tip change
of its own; the same order gives the same plan; a stage moved inside another transfer table, an
ordinary stage moved into one, a tip group or randomization put there, and a table's stage moved
between boxes are refused with section 5's messages; a pasted table whose stage names a
  component without a column is refused with `Can't paste: item 1: its stage for Dye has no column
  in its table.`; a copy whose `sources` name a component this plan lacks (and whose header names
  it) pastes, keeping that key (since 2026-11-06, item 24), and is out of date; copies of its stages copied alone are ordinary
  stages, owned by nothing.
- **Moving wells, transfer order:** with `Control` on Plate1 A1 to A3, moving A1 to H9 (past A2
  and A3, so its transfers come in another order) leaves the transfer table up to date, and an
  update then gives back the same plan; with Media drawing from Res1 1 then Res1 2 (Res1 1 giving
  all but the last transfer), moving `A low`'s B1 to H9 makes H9 the last transfer, drawing from
  Res1 2 instead of B3: out of date.
- **Moving wells:** `isWellUsed` is `true` for a source well with no starting contents and no
  transfers (one emptied at Start after adding); Res1 1 is in use (a source); moving it to Res1 5 puts Res1 5 in Res1 1's place in
  `sources` and in the transfers, and the table stays up to date; moving a labeled destination moves
  its label and transfers, and it stays up to date.
- **Immutability:** every function above leaves the plan and the draft given unchanged; a plan's
  `table` and `sources` are frozen.
- **Existing tests whose results change** (item 24; update their expected results, this being a
  change of behavior, not a test bent to pass): the reading problems' messages for a header naming
  nothing (`… isn't a component or a well label in the plan.`), a repeated header (`Each component
  or label gets one column.`) and a blank header with amounts (`… but no component or label.`); the
  no-stock-well problem (now ending `…, or label the well to draw from “Media”.`); the sources form
  message (`an object of names (a component or a well label)`); the removed message `A transfer
  table draws Dye from wells, but there's no component called "Dye" in this plan.` (that key is now
  accepted); `readTransferTable`'s `columns` entries gaining `isComponent` and `labelWells`;
  `removeComponent` keeping the `sources` key; a pasted copy keeping a key for a component this
  plan lacks; a column's sources problems giving the column's index in `column` (the test listing
  the Water, Media, Drug A and DMSO problems: columns 1 to 4).
- **Label-named columns** (2026-11-06, item 24). On the same test plan, with Deep1 A4 (the Media and
  DMSO mix) labeled `Premix`, and Deep1 B1 (holding DMSO) and Deep1 B2 (empty) labeled `Media`:
  - **Reading:** a `Premix` header reads as a column with `isComponent` `false` and `labelWells`
    `[Deep1 A4]`; a `Media` header with `isComponent` `true` and `labelWells` `[Deep1 B1, Deep1
    B2]`; a `Drug C` header (neither) gives `“Drug C” isn't a component or a well label in the
    plan.`; `Premix` twice gives the "more than one column" message with `component or label`; a
    blank header with an amount gives `Column 3 has amounts but no component or label.`
  - **`sourceWellsOf`:** `Media` gives Res1 1, Res1 2 (its stock wells), then Deep1 B1, Deep1 B2 (its
    labeled wells); `Premix` gives Deep1 A4; `Drug A` gives Deep1 A1; a stock well that's also
    labeled with its component's name is listed once, among the stock wells; a name that's neither
    gives `[]`; `5` and `"  "` throw section 5's message. Labels are matched exactly after trimming
    the header (`Premix ` matches `Premix`; `premix` doesn't).
  - **A draft's problems:** a `Premix` column drawing from Deep1 A4 has none, though Deep1 A4 holds a
    mix, and an empty labeled well (Deep1 B2 chosen for `Media`) has none either (what a labeled
    well holds is never checked); a `Premix` column drawing from Res1 1 gives `Res1 1 isn't labeled
    “Premix”, so “Premix” can't draw from it.`; a `Media` column drawing from Deep1 A1 gives `Deep1
    A1 doesn't hold only Media at Start and isn't labeled “Media”, so Media can't draw from it.`; a
    `DMSO` column with Deep1 A3 emptied gives `No well holds only DMSO at Start. Fill one with DMSO
    at Start first, or label the well to draw from “DMSO”.`; a `Control` column (a label a row also
    uses) drawing from Plate1 A1 gives the "both a source of Control and a well the table fills"
    message.
  - **Adding:** a table with a `Premix` column adds a stage named `Premix`, its transfers drawing
    from Deep1 A4, and `stages` entry `{ component: "Premix", stage }`; the plan's contents show
    Deep1 A4 losing its mix in proportion (contents tracking, unchanged).
  - **Splitting:** two `Media`-labeled wells, Deep1 B1 and Deep1 B2, filled at Start for this test
    (Deep1 B1 with less than the column needs, its volume worked out from `config/labware-types.js`'s
    dead volume, Deep1 B2 with plenty), split as section 3 says, from what each holds just before the table;
    with Deep1 B1 empty just before the table (emptied by an earlier stage), all transfers draw
    from Deep1 B2.
  - **Out of date:** after `setWellLabel` clears Deep1 A4's `Premix` label, a table drawing from it is
    out of date (the header names nothing); after the label moves to Deep1 A5 (cleared on A4, set
    on A5), it's out of date (Deep1 A4 isn't a source well any more); after an earlier stage adds
    more DMSO to Deep1 A4, it's **not** out of date (one source well: its transfers don't change);
    after `moveWell` of Deep1 A4 to Deep1 A6, it's not out of date (the label moves with it, and
    `sources` follows).
  - **Components:** `renameComponent` Media → DMEM renames a `Media` header that's also a label (to
    `DMEM`), its key and stage; a table whose `Media` sources included Deep1 B1 (labeled `Media`)
    is then out of date; a `Premix` header isn't touched by any rename. `removeComponent` of DMSO
    keeps `sources` (the key stays) and a `DMSO` header that's no label reads as a problem (out of
    date); with Deep1 A3 also labeled `DMSO` and the column drawing only from it, `removeComponent`
    of DMSO leaves the table **up to date** (the header is still a label, its well still a source
    well), while one drawing from a stock well that isn't labeled is out of date.
    `renameComponent` Media → Premix with a table holding both a `Media` and a `Premix` column is
    refused with section 5's message, the plan unchanged; with no `Media` column in that table it's
    allowed, and an unused `Media` key replaces an unused `Premix` key.
  - **A second labeled well:** labeling Deep1 A5 `Premix` too, with the table drawing from Deep1 A4:
    the table stays up to date; `sourceWellsOf` gives Deep1 A4, Deep1 A5.
  - **Pasting:** a copied transfer table with a `Premix` column pasted into a plan with no `Premix`
    label keeps its `sources` key, and is out of date; pasted into a plan where a well has that
    label, it's up to date only if its sources are that plan's labeled wells.
  - **The form:** a draft whose `sources` has the key `"Premix"` (no component of that name) is
    accepted; a key `""` or `"  "` throws the sources form message.
  - **Settings by name:** updating a table whose `Premix` stage was set to aspirate Slow keeps it;
    `renamedFrom` `{ "Premix 2": "Premix" }` keeps it on a column renamed in the table.

**The REPL** (`scripts/repl.js`): `readTransferTable`, `addTransferTable`, `updateTransferTable` and
`isTransferTableOutOfDate` in the transfer designer's topic, with an example building a two-column
table on the real deck (`Res1`, `Deep1`, `Plate1`).

**Mixing boxes** (2026-11-11). A test plan, built in a helper: components Media, Drug A and DMSO;
Res1 1 holding Media and Deep1 A1 holding Drug A, plenty of each; one transfer stage, `Fill`, on the
`START` tips, filling Plate1 A1 to D1 with 90 µL of Media and 10 µL of Drug A each, Plate1 E1 to H1
and A2 with 100 µL of Media, and Plate1 B2 with 180 µL of Media and 20 µL of Drug A (the same
shares as A1, twice the volume, so out of `MIX_VOLUME_TOLERANCE` with every other well, whatever its
value below 100, as the config check requires); then a stage `Wash` on tips of its own. Tip types and probe counts
are taken from `TIP_TYPES` and `probesFor`, never named where a test doesn't need a particular one,
and the standard mix from `DEFAULT_MIX` and `DEFAULT_MIX_STEP_TYPE` (CLAUDE.md, "Tests follow
config/"); a T type is found in `MIX_STEP_TYPES` by `usesMix` `false`.
- **Types of mix in a mixing box** (2026-12-28, decision 7d): a draft without `type` makes mix steps
  of `DEFAULT_MIX_STEP_TYPE` with `DEFAULT_MIX`, as before; a draft with a T type makes every mix
  step that type with no mixes, grouped exactly as without it; `mixingBoxDraft` gives `type` (the
  default for a box made without one); Update with the same draft and another type remakes the box
  (new mix step IDs) with the new type; Update with the same type gives back the same plan; a box
  one of whose mix steps has another type (built with `setMixingBoxes`) is out of date;
  `setMixStepType` on one of its mix steps is refused with the mixing box message; a draft with
  `type` `"T9"` is refused with the type message, after `probes` in the order of checks; a draft
  with an extra property besides `type` is refused with the form message.
- **`MIXING_WAYS`** is `["freshTip", "sameContents"]` and frozen.
- **Probe order:** `mixingGroups` with `"freshTip"` on 8 probes for Plate1 A2, B1, A1, H1 (given in
  that order) gives A1 and B1, then H1 (a gap: C1 to G1 not picked), then A2: down each column,
  then the next; with `"sameContents"`, all one volume and the same contents, one group A1, B1,
  H1, A2, in that order; wells on Deep1 and
  Plate1 together come in the deck's labware order (whichever `config/deck.js` lists first, worked
  out from it); Res1 5, 1 and 3 give Res1 1, 3, 5 (each a group of its own, a trough being a column
  of its own).
- **Fresh tip, column batches** (decision B; wells of one volume, so volume plays no part): on 4
  probes, Plate1 A1 to H1 gives A1 to D1, then E1 to H1; Plate1 A1 to C1 and A2 to C2 give A1 to C1,
  then A2 to C2 (never A1 to C1 with A2); Plate1 A1 to A12 gives 12 groups of one, in column order.
  On 3 probes, Plate1 G1, H1 and A2 give G1 and H1, then A2 (a new column starts a batch even when
  the last isn't full). On 1 probe, any wells give groups of one.
- **Fresh tip, gaps** (Andy, 2026-11-11 11:42; wells of one volume): on 4 probes, Plate1 A1, C1 and
  E1 give three groups of one (three mix steps once added); Plate1 A1, B1, D1, E1 and F1 give A1 and
  B1, then D1 to F1; on 8 probes, Plate1 A1 to H1 without D1 (a gap inside an otherwise full column)
  gives A1 to C1, then E1 to H1, never one batch of seven; on 4 probes, the same wells give A1 to C1,
  then E1 to H1; a gap and a new column at once (Plate1 A1 and C2 on 8 probes) give two groups; with `"sameContents"` (the same
  contents, one volume), each of these is one group: gaps never split it.
- **Fresh tip, restart at labware:** Plate1 A1 to C1 and another 96-well labware's A1 to C1 (the
  same labware type), on 8 probes: two batches, one per labware, never a batch with wells on both.
- **Fresh tip, the test plan:** its 10 wells on Plate1 (A1 to H1, A2, B2) on 4 probes: A1 to D1, E1
  to H1, then A2, then B2 (B2 holds twice A2's volume: a volume break, below); on 8 probes: A1 to
  H1, A2, then B2. `components` on 4 probes: `["Media", "Drug A"]` for A1 to D1 (all hold the same;
  Media before Drug A, the plan's `components` order), `["Media"]` for E1 to H1 and for A2, and
  `["Media", "Drug A"]` for B2; on 8 probes, `null` for A1 to H1 (Media alone, and Media with Drug
  A).
- **Fresh tip ignores contents:** the same wells, holding the same volumes, give the same batches
  whatever they hold, and after an edit before it that changes what they hold but not how much.
- **Volume tolerance** (decision A; the numbers worked out from `MIX_VOLUME_TOLERANCE`, called `t`
  here, never naming its value: CLAUDE.md, "Tests follow config/"), with wells of the same contents,
  in one column, in rows right next to each other (Plate1 A1, B1, C1 …, so no gap plays a part), on
  8 probes, the first holding 100 µL; for each way:
  - a second well holding `100 × (1 + 0.9 t / 100)` µL shares the first's group; one holding
    `100 × (1 + 1.1 t / 100)` µL doesn't (with `"sameContents"`, it starts a second group; with
    `"freshTip"`, a new batch);
  - a smaller second well likewise: `100 / (1 + 0.9 t / 100)` µL shares the group (the tolerance is
    of the smallest, so the first, the larger, is then within it), `100 / (1 + 1.1 t / 100)` µL
    doesn't;
  - **no chaining:** three wells of `100`, `100 × (1 + 0.6 t / 100)` and `100 × (1 + 1.2 t / 100)`
    µL: the first two share a group, the third doesn't, though it's within `t`% of the second
    (judged on the group's smallest volume, not its last well's); with `"sameContents"` the third
    starts a group of its own;
  - **exactly at the limit:** a second well holding `100 × (1 + t / 100)` µL, worked out in the
    test as written (so with whatever leftovers the arithmetic leaves), shares the first's group:
    one group, for each way (the comparison allows `NEGLIGIBLE_MICROLITERS`, section 3, "About the
    same volume");
  - below, `far` is `100 × (1 + 2 t / 100)` µL, out of tolerance with 100 µL for any `t`;
  - with `"freshTip"`, wells of `100`, `far` and `100` µL in one column: three batches (a batch
    starts again at the `far` well, and again at the next, out of tolerance with it), not a batch
    of the first and third;
  - with `"sameContents"`, the same three wells: two groups, the first and third together (the
    third joins the first group it fits), then the `far` well; groups in the probe order of their
    first wells;
  - with `"sameContents"`, four wells of `100`, `far`, `100` and `far` µL (greedy, section 3, "Its
    groups"): two groups, the 1st and 3rd, then the 2nd and 4th (the 4th skips the first group on
    volume and joins the later one); with `"freshTip"`, four batches of one;
  - the volumes are what the wells hold just before the box: wells filled to one volume at Start,
    one of them topped up past the tolerance by a stage before `at`, are two groups; with `at`
    before that stage, one.
- **Same contents, grouping:** the test plan's Plate1 A1 to H1, A2 and B2, on 4 probes: three
  groups, A1 to D1 (`["Media", "Drug A"]`), E1 to H1 with A2 (`["Media"]`), then B2 (`["Media",
  "Drug A"]`: the same contents as A1, twice the volume, so split by volume); groups in the probe
  order of their first wells; each group's wells in probe order (A2 last in the second group). A
  group of 5 wells on 4 probes is kept whole (more wells than probes), as is a group of wells in
  two columns.
- **Same contents, order of first appearance:** with Plate1 A1 holding Media alone and B1 to D1
  Media and Drug A (all one volume), the Media group comes first, then the Media and Drug A group.
- **Same contents, precision** (`SAME_SHARE_ALLOWANCE` is `0.000001`; the other numbers are worked
  out from it): `holdSameContents` is `true` for `{ Media: 0.9, "Drug A": 0.1 }` and the same with
  each share moved by half the allowance (one up, one down); `false` with each moved by ten times
  the allowance; `false` for `{ Media: 1 }` and `{ Media: 0.99, DMSO: 0.01 }`, and for `{ Media: 1 }`
  and `{ DMSO: 1 }`; `true` for `{}` and `{}`; `false` for `{}` and `{ Media: 1 }`; the order of keys
  doesn't matter; swapping its arguments never changes the answer; `false` for `{ Media: 1 }` and
  `{ Media: 1 - SAME_SHARE_ALLOWANCE / 2, DMSO: SAME_SHARE_ALLOWANCE / 2 }` (a component in one
  well only, below the allowance, still differs, as in the filler wells' rule). In `mixingGroups`, wells 0.1% apart in
  Drug A's share are two groups; wells holding the same shares through different routes (one filled
  at Start, one by transfers) are one.
- **No chaining (shares):** three wells whose Drug A shares are `x`, `x + 0.8 × SAME_SHARE_ALLOWANCE` and
  `x + 1.6 × SAME_SHARE_ALLOWANCE` (Media's shares moving the other way): the second joins the
  first's group, the third doesn't (compared with the group's first well, not its last).
- **Empty wells** (decision D): with `"sameContents"`, Plate1 C3 and D3 holding nothing just before
  it, picked with A1 to D1, form one group with `components` `[]`, placed by probe order of its
  first well like any group, never joining a group of wells that hold something; after adding, the
  mix step mixing them has a contents problem (`stagesWithContentsProblem`: each mixed well draws
  `MIX_STEP_VOLUME` from nothing), as any mix step of an empty well, and nothing refuses the pick.
  With `"freshTip"` on 8 probes, Plate1 A3 holding 100 µL and B3 and C3 empty: A3, then B3 and C3
  (empty wells batch only with empty wells).
- **Contents just before it:** `at` before `Fill` sees Plate1 empty (with `"sameContents"`, one
  group of all, `[]`); `at` `Wash` (after `Fill`) sees `Fill`'s contents; `at` `null` sees every
  stage; a stage after `at` changes nothing.
- **Many labware:** wells on Plate1, Plate2 and Deep1 together, all one volume, with
  `"sameContents"`: a group may hold wells of several labware (wells of the same contents on two
  plates share a mix step), in probe order; with `"freshTip"`, batches never span two labware or
  two columns.
- **Reservoir troughs** (decision C): `addMixingBox` and `updateMixingBox` with a `"freshTip"` draft
  holding Plate1 A1 and Res1 3 and 1 refuse it with `A fresh tip for every well can't mix reservoir
  troughs until that's checked in simulation: Res1 1. Use one tip for wells with the same contents,
  or leave the troughs out.` (Res1 1, the first trough in probe order), the plan unchanged;
  `mixingGroups` with that draft gives its groups (Plate1 A1, Res1 1, Res1 3, in the deck's labware
  order) without refusing; the same wells with `"sameContents"` are added. **Order of checks:** a
  `"freshTip"` draft with troughs and a bad `tipType` reports the tip type; with troughs and an
  unknown `beforeId`, the stage; with troughs and an unknown ID (`updateMixingBox`), the ID; the
  trough refusal comes only once everything else passes.
- **What counts as a trough** (`isTroughGrid`, tested with grids built in the test, since the deck
  may hold none of them): `true` for the grid of `DeepReservoir12` (`GRID_1X12_NUMBERED`), for a
  one-row lettered grid (`new WellGrid(1, 12)`) and for a one-well reservoir's grid (`new
  WellGrid(1, 1, { naming: "number" })`); `false` for `GRID_96` and for a numbered grid of two rows
  (`new WellGrid(2, 6, { naming: "number" })`).
- **Troughs got round the refusal** (decision C): with a `"freshTip"` box of Plate1 A1 alone added
  (one mix step), `moveWell` of Plate1 A1 to Res1 5 (an unused trough) is allowed and makes the box
  out of date (`isMixingBoxOutOfDate` `true`, though its one group, Res1 5, matches its one mix
  step: the trough alone makes it out of date), and `updateMixingBox` with `mixingBoxDraft` then refuses with the trough
  message (naming Res1 5), not giving back the same plan; with the way changed to `"sameContents"`
  it updates, and the box is up to date. Likewise a plan built with `setMixingBoxes` (as a plan file
  gives it) holding a `"freshTip"` box whose one mix step mixes Res1 1: accepted, out of date, and
  Update with its own draft refused with the trough message. A `"sameContents"` box with a trough
  is never out of date for it.
- **The draft's form:** each refusal of section 5, in the order of checks: `5`, `null`, an object
  with a property missing or extra; `way` `"byRow"`; `wells` `null`, a well off the deck (`Well to
  mix 3: …`), a well twice; `tipType` `"BC50"`; `probes` `[9]`, `[1, 1]`; an empty `wells` is in its
  form (`mixingGroups` gives `[]`), but `addMixingBox` and `updateMixingBox` refuse it with `Pick at
  least one well to mix.`; `at` `"9"`.
- **Adding:** the Plate1 wells above with `"sameContents"` on BC230 (`TIP_TYPES[0]`) and 3 probes
  before `Wash`: three mix steps before `Wash`, named `Mix 1 of 3`, `Mix 2 of 3` and `Mix 3 of 3`, each a mix step
  (`isMixStep`) with the default mix step settings (whatever the nearest mix step before it uses:
  a mix step with another mix, added before the box, isn't copied), each the only stage of its tip
  group, loading the draft's tip type on `probesFor(3)`; their mixed wells are the groups' wells,
  each a transfer of `MIX_STEP_VOLUME`; `Wash` keeps its tips; `mixingBoxes` holds `{ id: "m1", way:
  "sameContents", stages: [first, second, third] }`; one edit (one undo state); a second box is `m2`; with
  `m1` removed and `m2` kept, the next is `m3`. Added at the end (`null`): after `Wash`, `Wash`
  keeping its tips. Added before the plan's first stage: the first mix step loads the draft's tips
  as the `START` tips, and `Fill` gets a tip change loading the tips it had.
- **One mix step:** a draft of one well gives one mix step named `Mix 1 of 1`.
- **`addMixingBox` with an unknown `beforeId`** (`"9"`): `There's no stage "9" to add a mixing box
  before.`, the plan unchanged.
- **`mixingBoxAt` and `mixingBoxOf`:** after adding `m1`, `mixingBoxAt(plan, "m1")` is the box
  (`{ id, way, stages }`, frozen) and `mixingBoxAt(plan, "m9")` is `null` (not a throw);
  `mixingBoxOf` gives `"m1"` for each of its mix steps, and `null` for `Fill`, `Wash`, a
  randomization's stage, a transfer table's stage and an ID that isn't a stage.
- **Where it can be added:** `null`; the first stage of a tip group; before a randomization's,
  transfer table's or mixing box's first stage (it goes above); refused before a stage inside a tip
  group, inside a randomization, a transfer table or a mixing box, with each one's message.
- **`mixingBoxDraft`:** after adding, gives the draft's way, its wells (all of them, in probe order,
  whatever order the draft gave), and its tip type and probes; with its first mix step the plan's
  first, the `START` tips; a new object each time (changing it changes nothing in the plan).
- **`mixedContentsOf`:** `["Media", "Drug A"]`, `["Media"]` and `["Media", "Drug A"]` for a
  same-contents box's three mix steps; `null` for a fresh-tip batch whose wells differ (A1 to H1 on
  8 probes); `[]` for a mix step of empty wells; after
  `renameComponent` of Media to DMEM, `["DMEM", "Drug A"]`; refused for `Fill` (not a mixing box's)
  and for `"9"`.
- **Updating:** the same draft gives back the same plan (the same object); the same wells in another
  order too; a draft whose only change is the way (`"freshTip"`), the tip type or the probe count
  remakes it: new mix step IDs, new names (`Mix 1 of 5` … for `"freshTip"` on 3 probes: A1 to C1,
  D1 to F1, G1 and H1, A2, B2), the tips given, in the same place (before
  `Wash`), the box keeping its ID and its place in `mixingBoxes`, `Wash` keeping its tips; one edit
  (undo brings back the old mix steps with their old IDs); adding a well, and taking one out,
  remake it; a box whose mix steps are all but one stage of the plan updates (new mix steps are
  added before the old ones go).
- **Randomizations around an update:** a randomization without stages sitting before the box's
  first mix step still sits before its new first mix step after an update; one run just above it
  (its `beforeId` the box's first mix step) has the new first mix step as its `beforeId`;
  `setRandomizations` accepts both results. A randomization without stages sitting **below** the
  box (its `beforeId` `Wash`, the stage just after the box) still sits before `Wash` after an
  update, below the new mix steps, never above or among them.
- **Updating at the top of the plan:** with the box's first mix step the plan's first stage (on the
  `START` tips), an update with another tip type (`TIP_TYPES`' other) and probe count gives the new
  first mix step the `START` tips, set to the draft's; the old first mix step's tips go with it, and
  every other new mix step has a tip change loading the draft's tips; `Wash` keeps its own.
- **`updateMixingBox`'s order of checks** (section 5): an unknown ID with a draft not in its form
  reports the ID; a draft with a bad `way` and a well off the deck reports the way; a draft with no
  wells and an unknown ID reports the ID; a draft with no wells otherwise in its form gives `Pick at
  least one well to mix.`
- **Out of date:** `false` right after adding and after updating. With `"sameContents"`: `true` after
  adding DMSO to Plate1 A1 before the box (a new stage before it, or `addToWells` at Start, either
  way A1 now holds three components and leaves A1 to D1's group); `false` after adding DMSO to B2
  alone the same way (alone in its group, it groups the same); `false` after adding 10 µL of Media
  to every well of a group the same way, if their shares stay equal to each other (e.g. the group
  whose wells all hold Media alone); `true` after topping up A1 with 90 µL of Media and 10 µL of
  Drug A before the box (the same shares, twice the volume: it now groups with B2, decision A);
  `true` after a change that makes two groups' contents the same at the same volume (they'd merge);
  `true` after `removeStage` of `Fill` (every well now empty: one group); after `removeComponent` of
  Drug A, every well holds Media alone, A1 to D1 90 µL, E1 to H1 and A2 100 µL, B2 180 µL, so the
  expected answer is worked out in the test from `t` (`MIX_VOLUME_TOLERANCE`) by this closed form,
  never by calling `mixingGroups`: A1 to D1 and E1 to H1 with A2 merge exactly when `100 <= 90 × (1
  + t / 100)`, that is `t >= 100 / 9`; B2 stays alone for any allowed `t` (below 100, since `180 > 90
  × (1 + t / 100)`, and, when the first two don't merge, `180 > 100 × (1 + t / 100)` too, as `t <
  100 / 9`); so the box is out of date exactly when `t >= 100 / 9` (e.g. at `t` = 10 it
  isn't: the three groups stay as they were);
  `false` after `renameComponent`; `false` after `Fill`'s settings change; `false` again after
  `updateMixingBox` with `mixingBoxDraft`. With `"freshTip"` on 4 probes (Plate1 A1 to H1, A2 and
  B2: batches A1 to D1, E1 to H1, A2, then B2): `false` after a change to which components its
  wells hold that keeps their volumes (Media at Start replaced by DMSO in the same amount); `true`
  after adding 100 µL of Media to A2 before the box (A2 and B2 then hold the same volume: one
  batch); `false` after `moveWell` of B2 to C2 (still a batch of its own: a gap after A2, and out of
  tolerance with it);
  `true` after `moveWell` of A1 to C2 (now B1 to E1, F1 to H1, then A2, B2 and C2 each alone).
- **Removing:** takes out the box and its mix steps, as one edit; tip changes on the stage after it
  stay; a randomization without stages sitting before its first mix step then sits before `Wash`;
  refused, with its message, and `canRemoveMixingBox` `false`, when its mix steps are all the plan's
  stages (a plan of one box: built with `setMixingBoxes`, or by removing the other stages through
  their own edits); unknown IDs refused by every function taking one except `mixingBoxAt`, which
  gives `null` (tested below).
- **Protection:** each refusal of section 5 for a mixing box's mix step, with its message and the
  plan unchanged: `addTransfer` (a mixed well), `addTransfers`, `changeVolume`, `removeTransfer`,
  `mixWells`, `unmixWell`, `renameStage`, `changeStageSettings` (even to the same settings),
  `setStageMix`, `setTipType` and `setTipProbes` on its tip changes (and on `START` with its first
  mix step the plan's first), `removeStage`, `removeTipChange` of its own and of the stage just after
  it, adding a stage, mix step, randomization, transfer table or mixing box before its second mix
  step, `takeTips` before its first, `addStage` and `addMixStep` without `takeTips` before the stage
  just after it and with `null` when it's last; and what's allowed works: `addStageWithNewTips` and
  `addMixStepWithNewTips` before its first mix step and just after its last (new tips of their own,
  the stage below keeping its tips); `addStage` and `addMixStep` without `takeTips` before its first
  mix step (joining the tip group above), and, with its first mix step the plan's first, the new
  stage first on the `START` tips and its first mix step given a tip change loading the tips it had;
  `removeStage` of the stage just after it gives the next stage a tip change loading the removed
  one's tips.
- **Its own edits skip the refusals:** adding, updating (removing old mix steps), removing,
  `moveItems`, `pasteItems` and `moveWell` (its mixed wells) all work on its mix steps, and
  `removeStage`'s randomization rules still apply in them.
- **`setMixingBoxes`:** accepts what adding gives; each refusal of section 5, in the order of checks
  (not a list, `5`; an entry `5`, and one with a property missing or extra; an ID `"x"`, `"m0"`,
  `"m1.5"` and `5`; two boxes with the ID `"m2"`; a `way` of `"byRow"`; `stages` `"7"`, `[]` and
  `[5]`; a stage `"9"` not in the plan; a stage listed twice; a stage that's a transfer stage; a mix step with no wells; a name `Mix 1 of 3` on the second of
  two; a well in two of its mix steps; stages out of order or apart; a mix step sharing its tip group
  with another stage; two mix steps on different tips; a stage in two boxes; a not-run randomization
  sitting before its second mix step); a box whose mix steps use another mix (built through the
  internal helpers, as a plan file saved before `DEFAULT_MIX` changed in `config/` holds one; no
  plan file before version 14 holds a mixing box) is accepted: settings aren't checked beyond being
  a mix step's. Such a box is out of date (`isMixingBoxOutOfDate` `true`), and `updateMixingBox`
  with `mixingBoxDraft` remakes it with the default mix step settings (a new plan, not the same
  object), after which it's up to date.
- **`columnBoxes`:** a mixing box is a `mixingBox` box whose tip groups each hold one mix step;
  beside a transfer table and a randomization, three boxes.
- **`tipsUsed`:** a box of three mix steps on 4 probes counts 12 tips of its tip type, as any tip
  changes.
- **Moving and copying:** moving a mixing box between boxes keeps its mix steps, their IDs, wells and
  tips, and its ID; moving it to the place just above or just below itself gives back the same plan
  object ("Nothing changes", section 3, "Moving and copying"); listing the box and one of its mix
  steps moves or copies the box once (the mix step is part of it already), and `copyOf` of the two
  gives one `mixingBox` item and no `stage` item; refused inside a tip group (`A tip group, randomization, transfer table or mixing
  box can't go inside another tip group: put it between tip groups.`); a mix step of it alone refused to any place, with its
  message, including inside its own box (`inTipGroup` naming its box: `Box 3 is a mixing box: nothing
  can be put inside it.`; `inTransferTable` naming it: `Box 3 isn't a transfer table.`); moving it
  above a stage that changes what its wells hold makes a `"sameContents"` box out of date; `copyOf`
  writes version 6, with `{ kind: "mixingBox", mixingBox: { way }, stages: [{ stage, tips }] }`; a
  pasted copy is a new mixing box (the next free ID) with new mix steps of the same names, settings,
  wells and tips, each on its own tips, `placed` naming it; pasted at the top of the plan, its first
  mix step's tips are the `START` ones; a copy survives `JSON.stringify` and `JSON.parse` and pastes
  into another plan, out of date there if its wells hold other contents; copies of its mix steps
  copied alone are ordinary mix steps, owned by nothing; a version 5 copy holding a mixing box item
  is refused with the form message; each `setMixingBoxes` refusal in a version 6 copy is refused with
  `Can't paste: item N: ` and the message; `mixingBoxes` is in column order after a move or paste.
- **Moving wells:** `isWellUsed` is `true` for a mixing box's well (a mixed well); moving Plate1 A1
  to an unused well moves its mixed-well transfer (both ends) in its mix step, the box changing
  nothing stored, `mixingBoxDraft` then giving the new well; out of date only as above.
- **Undo:** with `plan-history`, one undo takes out an added box, one brings back an updated one's
  old mix steps, one brings back a removed one.
- **Immutability:** every function above leaves the plan and the draft given unchanged; a plan's
  mixing boxes and their `stages` are frozen; `mixingBoxDraft` gives new lists.
- **The filler wells' one-liquid rule** uses `holdSameContents`: the existing tests of `The filler
  wells hold different liquids.` pass unchanged.
- **Existing tests whose results change** (the specification changed, not the tests' purpose):
  `moveItems`, `copyOf` and `copyItems` given something that isn't a list now name `… or mixing
  boxes`; an item of an unknown kind now lists `"transferTable" or "mixingBox"`; `pasteItems` given
  something that isn't copied items now names `… transfer tables or mixing boxes copied from …`;
  `copyOf` writes version 6 (tests checking version 5 check 6); a newer version is now `7`; tests
  of a tip group, randomization or transfer table put inside a tip group expect the message naming
  all four containers (`A tip group, randomization, transfer table or mixing box can't go inside
  another tip group: …`);
  `emptyPlan()` has `mixingBoxes` `[]`, and the table of which parts each edit may change lists it.

**Existing tests whose settings change** (2026-12-28, option C; the specification changed, not the
tests' purpose): tests that build settings, by hand or with the 2026-12-15 helpers (`modeSettings`
with three arguments, `MIX_STEP_MODE`, eight settings), build the five instead, with mode names
from `config/` (`modeSettings`, `defaultSettings`, `DEFAULT_PIPETTING_MODE`, found by property where
a particular mode is needed) and `DEFAULT_MIX_STEP_TYPE` for mix steps; tests reading a stored
technique, liquid type or speed read `biomekSettings` instead. Tests about an end that isn't a mode
are removed (no such end can exist). The shared test helper `tests/fixtures/gp-v1-settings.js`
(roadmap, "Technical debt") is kept where a test needs GP_v1 settings to translate, and its reverse
of `GP_V1_NAMES` reads the table from `config/former-names.js`. What each remaining test checks
doesn't change.

**The REPL** (2026-12-28; `scripts/repl.js`): the transfer designer's topic builds its settings
with `modeSettings` or `defaultSettings`, shows `biomekSettings` of a stage before and after its
destination is set to Non-Contact, and `setMixStepType` of a mix step to a T type and back; the
`fromGpV1Settings` example is removed (translating is shown in the `old-settings` topic,
`old-settings.md`).

**Copied items version 8** (2026-12-28, option C, item 36)
- Each place listed in section 3 ("Copied items version 8") is translated: a version 6 copy holding
  a stage, a tip group of two stages, a run randomization with its stages, a transfer table and a
  mixing box, all with GP_v1's names, pastes with every stage's settings in the five-setting form;
  likewise a version 7 copy of the same items with the eight settings as the 2026-12-15 build wrote
  them (built in the test from `config/`: each mode's own technique, liquid type and speed, with
  `Transfer_Above_v1` as Non-Contact's technique, the former name).
- A version 6 copy whose stage's settings hold an extra `probes` is refused with the stage list's
  extra-setting message naming `probes` (kept by the translation), prefixed `Can't paste: item 1: `.
- `copyOf` writes version 8, with every stage's settings and a not-yet-run randomization's
  `settings` in the five-setting form; existing tests checking version 7 check 8, and a newer
  version is now `9`.
- A version 6 copy of a stage with `OperationMix` and `Slow` at the source (mixing) and `NonContact`
  and `Medium` at the destination pastes as `{ sourceMode: "Slow", destinationMode: "Non-Contact",
  mixType: null }` (the names read from `GP_V1_NAMES`) with its mixes and transfers kept.
- A version 6 copy of a mix step (`MixOnly2` and `Medium` at both ends) pastes as a mix step of type
  `Standard` (`GP_V1_NAMES`' type), its destination mix kept.
- A version 7 copy of a T3 mix step (`T3` at both ends, as #161's build wrote it, with a destination
  mix) pastes as a T3 mix step with both mixes `null`.
- A version 5 copy of a randomization that hasn't run, whose `settings` hold `Operation` and `Fast`
  at both ends, pastes with `sourceMode` and `destinationMode` Fast.
- A version 6 copy whose stage's settings hold `sourceAspirateSpeed` is refused with the form
  message, changing nothing; so is one whose randomization's `settings` hold
  `destinationDispenseSpeed`.
- A version 7 copy whose stage's source matches no mode (a speed no source mode has, e.g. the
  largest plus 1) is refused with `Can't paste: item 1: stage 1: ` and `old-settings`' message,
  changing nothing; a version 7 copy of a randomization whose own settings match nothing, with
  `Can't paste: item 1: the randomization's settings: `.
- A version 8 copy whose stage's settings have the eight settings of version 7 is refused with the
  stage list's missing message (naming `sourceMode`, `destinationMode` and `mixType`), prefixed
  `Can't paste: item 1: `.

**The REPL** (`scripts/repl.js`): `mixingGroups`, `addMixingBox`, `updateMixingBox`,
`mixingBoxDraft`, `mixedContentsOf` and `isMixingBoxOutOfDate` in the transfer designer's topic,
with an example that fills four plate wells two ways at Start, then makes a same-contents mixing box
of them (two mix steps) and a fresh-tip one (on 2 probes), on the real deck (`Res1`, `Plate1`).

**Moving and copying**
Set up a plan with Res1 troughs 1 and 2 holding `Media` and `Drug`, and four stages in two tip
groups, each with a transfer: `Media` and `Drug` on BC230 tips (`START`), then `Top-up` and `Wash`
on BC1070 tips; and a randomization that has run, with two stages, after them.
- `columnBoxes`: two tip group boxes, then the randomization's, with its two one-stage tip groups;
  a randomization that hasn't run sits before its `beforeId`'s box, or last; two at one place in
  the order of `randomizations`; every tip group in exactly one box.
- **A stage into another tip group** (`Top-up` to position 1 of box 0): `Media`, `Top-up`, `Drug`
  on BC230; `Wash` alone on BC1070, its group keeping its tips (the tip change now keyed by
  `Wash`); every stage keeps its ID, name, settings and transfers; the operation list's blocks
  follow the new stage order, each stage's transfers in their old order.
- **A stage to the top of a tip group** (`Wash` to position 0 of box 0): `Wash` is first, on the
  `START` BC230 tips; `Top-up` keeps BC1070.
- **A stage between boxes** (`Top-up` to `between` 0): a tip group of its own on BC1070, first, so
  its tips are the `START` ones; `Media` and `Drug` get a tip change loading BC230 on the probes
  they had.
- **Stages from two tip groups between boxes** (`Drug` and `Top-up` to the end): two new tip groups,
  BC230 then BC1070; `Media` alone; `Wash` alone.
- **Stages from one tip group together** (`Media` and `Drug` between the BC1070 group and the
  randomization): one tip group, BC230, with both.
- **A tip group moved** to the top and to the end; **a randomization moved** to the top: its stages
  stay each on tips of their own, `randomizationOf` still names it, `beforeId` is the stage after
  its last; the stage after it has tips of its own.
- **A randomization that hasn't run, moved**: its `beforeId` is the first stage of the next box with
  one, or `null`; `randomizations` is in column order.
- **The last stage of a tip group moved away**: the group is gone, with its tip change; the first
  stage of the first group moved away: the rest keep the `START` tips.
- **Moving every stage of the target tip group into itself** (its only stage to position 0 of its
  own box): the same plan.
- **Nothing changes**: a stage dropped where it is, a tip group just before or after itself; the
  same plan object is given back.
- **Copies**: `copyItems` of a stage, a tip group and a randomization: new IDs, the same names,
  settings and transfers; the originals unchanged; a copied randomization gets the next free ID
  and owns the copies of its stages; a copy of a randomization's stage is owned by none and keeps
  its own tips between boxes.
- **Copied items as JSON**: `copyOf` gives data that survives `JSON.stringify` and `JSON.parse`;
  pasting it into a different plan gives the same stages, tips and transfers;
  `copyOf` doesn't change the plan.
- **Items**: listed out of column order, they're placed in column order; a stage inside a listed tip
  group is left out; an item listed twice counts once.
- **Refusals**, each with its message and the plan unchanged: every row of section 5 in this
  section, including a tip group and a randomization put inside a tip group, a randomization's stage
  moved without its randomization (copying it is fine), and a place outside the column.
- **Pasting checks**: wrong format, a newer version, an entry not in its form, a well not on the
  deck, refused settings, a transfer breaking the stage rule, a transfer into a mix step that isn't
  a mixed well, an unknown tip type, a randomization's refused value, and
  a randomization with two stages for one well; each refused with `Can't paste: ` and its message.
- **Places pointing at moved things**: group [A, B, C], A and B moved to position 0 or 1 of their
  own group: unchanged order, the same plan (position 1 means just before B, the first stage there
that isn't moving); A moved to position 2: B, A, C, the tip change on B.
  A tip group moved `between` at its own index or just below itself: the same plan. A tip group's
  only stage moved, with the place `between` that group's index: lands where the group was.
- **Splitting**: a tip group's last stage moved `between` just below its group: a new tip group,
  same tips; not the same plan.
- **Randomizations around moves**: moving the box an unrun randomization sits before: the
  randomization stays at its place in the column (before the next box), its `beforeId` updated;
  moving away the stage just after a run randomization, and moving a stage into the tip group just
  after it: the stage after the randomization still has its own tip change.
- **Pasting at the top**: into `inTipGroup` position 0 of the first box: the pasted stage is first,
  on the `START` tips (the group's); the old first stage has no tip change of its own.
- **A copied randomization with a leftover stage** (a source taken out, not run again): `copyOf` and
  `pasteItems` keep the leftover stage, and the pasted plan's randomizations pass
  `setRandomizations`.
- **Copies from two tip groups with the same tips**: two BC230 tip groups, one stage copied from
  each and pasted `between` boxes: two tip groups, as moving them gives; two stages copied from one
  tip group: one.
- **Pasting into a new plan** (`emptyPlan()`, whose one stage is `New stage`): a copied tip group
  pasted `between` 0 lands above `New stage`, whose tips become a tip change of its own.
- **Position out of range** in `inTipGroup`: its message.
- **Overdraws after a move**: moving `Drug` (drawing from a trough `Media` fills) before a stage
  that fills it gives a contents problem in `Drug`'s stage (`stagesWithContentsProblem`).
- **`placed`**: the moved items with their IDs; for copies, the new IDs; for a tip group, its first
  stage's ID; in column order.
- **Immutability**: every edit leaves the plan given unchanged; parts it didn't change are the same
  objects; `moveItems` changes only `stageOrder`, `tipChanges`, `operationList` and
  `randomizations`.

**The REPL** (`scripts/repl.js`): `columnBoxes`, `moveItems`, `copyOf`, `copyItems` and
`pasteItems` in the transfer designer's topic, with an example that moves a stage into another tip
group and pastes a copied tip group into an empty plan.

**Deleting** (2026-11-11; Andy asked for these to be thorough, as the preview showed deleting to be
easy to get wrong). Use the **test plan with a bit of everything**,
`tests/fixtures/delete-test-plan.js` (`trash.md`, section 6, which gives it exactly; stages are
named here by their first word): stages `S01` to `S11` in tip groups [S01, S02] (`START`), [S03,
S04, S05, S06] with S06 a mix step, [S07], [S08, S09], then a run randomization with three stages,
then [S10, S11], then a transfer table with two stages, each group's tips different.
- **Each kind alone**, each one edit (one `PlanHistory` record undoes it to the very same plan):
  - a stage in the middle of a group (S04): gone with its transfers; S03's group keeps its tips;
  - a group's first stage (S03): S04 to S06 keep the group's tip type and probes (keyed by S04);
  - a mix step (S06): gone, its mixed wells with it;
  - a lone group's stage (S07): the group gone, its tip change with it; S08's group unchanged;
  - the plan's first stage (S01): S02 on the `START` tips, which keep their tip type and probes;
  - the plan's last stage, a transfer table's (refused, below), and S11, the last ordinary stage:
    S10 alone in its group;
  - an ordinary tip group (S03's): S03 to S06 gone, and its tip change; the groups either side
    unchanged;
  - the first tip group (S01's): S01 and S02 gone; S03's group is first, on the `START` tips set to
    its own tip type and probes;
  - a randomization: it and its three stages gone, as `removeRandomization` gives (the same plan,
    compared part by part); S10 keeps its own tips;
  - a randomization that hasn't run (add one before S07): gone, nothing else changes, `removed` 0;
  - a transfer table: it and its stages gone, as `removeTransferTable` gives.
- **Mixed and scattered:** S02 and S05 (from two groups); S02 and S03 (either side of a group
  boundary: S02's group keeps S01, S03's group keeps its tips on S04); S03 and S04 (a group's first
  two); S07, S08 and S09 (a lone group and the whole next group: both groups gone); S01, S03's
  tip group and the randomization; S06, S11 and the transfer table; S09 and S10 (either side of the
  randomization: the randomization's `beforeId` and tips as `removeStage` leaves them, and the
  stage after it keeps tips of its own); and, from a test plan with the transfer table moved to the
  top (`moveItems`, `between` 0), the randomization and the transfer table, listed in that order
  (they're removed in column order, the table first). For each: the stages left, in order, with the tip type
  and probes of each one's tip group, exactly as listed in the test; `removed` the number of stages
  taken out; `deleted` the items in column order.
- **An unrun randomization sitting before what's deleted** (`beforeId` moves on, as `removeStage`
  moves it): one added before S07, then S07 deleted: it sits before S08; then (from the test plan
  again) S07's and S08's tip groups deleted together: it sits before the run randomization's first
  stage; one added before S03, then S03's tip group deleted: it sits before S07; one added before
  the transfer table's first stage, then the transfer table deleted: nothing's left after it, so
  its `beforeId` is `null` (it sits last). Each also through `removeStage` one stage at a time,
  giving the same `beforeId`.
- **The same as removing one by one:** for **every stage of the test plan `removeStage` can
  remove** (every stage not a randomization's or a transfer table's), `deleteItems(plan, [that
  stage])` gives the same plan as `removeStage(plan, id)`, compared part by part, with `removed` 1.
  For each "Mixed and scattered" case above, the plan after `deleteItems` gives the same
  `planOutline` and the same **Biomek output** (`biomekOutput`, the test plan's helper: the same
  files, byte for byte, and the same tips used) as the plan after the equivalent removals, made one
  after another as this section says ("randomizations and transfer tables first, in column order,
  then the stages left, in column order": `removeRandomization`, `removeTransferTable`,
  `removeStage`; the test works out that order itself, from `columnBoxes` of the plan before, not
  from `deleteItems`), and `writeRunFiles` succeeds for each (the troughs hold enough for every case).
- **A transfer table followed by an ordinary stage** (the test plan with the transfer table moved
  to just before S10's tip group): `removeTransferTable`, and `deleteItems` of the table, leave
  S10's own tip change as it was, and no tip change of the table's stages moves onto S10.
- **The items:** given out of column order, `deleted` is in column order; a stage of a listed tip
  group, randomization or transfer table is left out of `deleted` and not counted twice; an item
  listed twice counts once.
- **Refusals**, each with its message and the plan unchanged: a randomization's stage alone; with
  other things; a transfer table's stage alone; both, the randomization's first in column order
  (named first); every stage of the plan (every item listed; every tip group, the randomization
  and the transfer table listed; and a plan of one stage); the list and item messages as for
  `moveItems`, with `delete`; order of checks (a bad item before an owned stage; an owned stage
  before every stage).
- **Not refused:** a randomization's stage listed with its randomization; a transfer table's stage
  listed with its transfer table (the stage left out of `deleted`, the table and both its stages
  gone); a plan left with one stage; only an unrun randomization.
- **A mixing box** (2026-11-11), from the test plan with a fresh-tip mixing box added before S08's
  tip group (the plate's A1 to A4 and C1, on `TIP_TYPES[0]` and `probesFor(4)`: five mix steps;
  `mixingBoxTestPlan` in the fixture):
  - alone: one edit (one `PlanHistory` record undoes it to the very same plan), the same plan as
    `removeMixingBox` gives (compared part by part), `removed` 5, `deleted` the mixing box; the same
    `planOutline` and Biomek output as `removeMixingBox`;
  - with other things (S02, the mixing box and the transfer table, given out of order): `deleted`
    in column order, `removed` 8, and the same `planOutline` and Biomek output as removing them
    one by one in this section's order (`removeMixingBox`, `removeTransferTable`, then
    `removeStage`); a mix step of the box listed with it is left out of `deleted`;
  - one of its mix steps alone, and with other things but without its box: refused with the mixing
    box message, the plan unchanged; listed with a randomization's stage alone too, the mixing
    box's message, its mix step being first in column order.
- **Immutability:** the plan given is unchanged; in the table of which parts each edit may change,
  `deleteItems` may change `operationList`, `stageList`, `stageOrder`, `tipChanges`,
  `randomizations`, `transferTables` and `mixingBoxes`.

**The REPL** (`scripts/repl.js`): `deleteItems` in the transfer designer's topic, with an example
deleting a tip group's first stage and a whole tip group, showing the tips that stay.

**Moving wells**
- `isWellUsed`: `false` for every well of `emptyPlan()`; `true` for a well with starting contents,
  for a transfer's source, for its destination, for a mix step's mixed well, for a well with only a
  label, for a randomization's source, its well to fill, and the well of a stage it owns whose
  source was since taken out (section 3, "Randomizations"); `false` for an unused well on the same
  labware.
- `isWellToFill`: `true` for a randomization's well to fill, `false` for its source and for a well
  no randomization fills.
- **A trough moved to another trough:** `Res1 3` holds Media, is labeled `Media stock`, and is the
  source of two transfers in stage 1 and one in stage 2. Moving it to `Res1 7`: the starting
  contents entry is `Res1 7`'s, in the same place, with the same components; the three transfers
  draw from `Res1 7`, each in its place, stage and volume; `wellLabelOf` gives `Media stock` for
  `Res1 7` and `null` for `Res1 3`, and `Res1` stays in `wellLabels` only while it has another
  labeled well; `isWellUsed` is `false` for `Res1 3`; contents tracking gives every other well the
  same contents after every stage as before the move.
- **A destination moved:** a plate well that only receives transfers moved to another plate well:
  the transfers fill the new well, and the old one is empty after every stage.
- **A mix step's well moved:** both ends of its mixed-well transfer are the new well.
- **To other labware:** a trough holding more than a plate well's capacity moved to a plate well:
  the move is allowed and the plan has an overfill (`stagesWithContentsProblem` and contents
  tracking report it).
- **A randomization's source moved:** its source keeps its place in `sources`, with its replicates
  and filler, and its stage's entry in `stages` names the new well; running it again with the same
  seed gives every well to fill the same source as before the move.
- **More uses moved together:** a well that's the source of a transfer in one stage and the
  destination of one in another: both move. A source of a randomization that hasn't run (`stages`
  empty): its `sources` entry moves. A randomization's stage entry whose well is no longer one of its
  sources (built with `setRandomizations`, as a plan file can hold it): the entry moves, and
  `isWellUsed` is `true` for that well even with no transfers from it.
- **Labels land as `setWellLabel` places them:** with `Res1` labeling `1`, `3` and `5`, moving `3`
  to `9` gives `Res1`'s labels in the order `1`, `5`, `9`; moving `Res1 3` (the only labeled well
  of `Res1`) to `Plate1 A1` when `Deep1` has labels gives `wellLabels` `Deep1` then `Plate1`.
- **Plan files:** a plan with a randomization whose source was moved is saved with `planToText` and
  opened with `planFromText`, giving the same plan (`setRandomizations` accepts it).
- **Refusals**, each with its message, leaving the plan unchanged: `to` the same as `from`; `from`
  not in use; `from` a randomization's well to fill; `to` with starting contents, `to` a transfer's
  destination, `to` with only a label, `to` a randomization's source, `to` only the well of a randomization's
  stage entry, and `to` a randomization's well to fill; `from` or `to` not on the deck.
- **Order of checks:** both wells off the deck reports `from`'s; `to` the same as an unused `from`
  reports the same well, not `from` unused; an unused `from` with a `to` in use reports `from`; a
  `from` that's a well to fill with a `to` in use reports the well to fill.
- **Sharing:** `moveWell` changes only `startingContents`, `operationList`, `wellLabels` and
  `randomizations`, and each only if the moved well is in it; the operation list shares every
  transfer that doesn't touch `from`.
- **Undo:** with `plan-history`, one undo brings back the plan before the move.

**The REPL** (`scripts/repl.js`): `isWellUsed`, `isWellToFill` and `moveWell` in the transfer
designer's topic, with an example that moves a labeled trough to another trough and shows its
transfers and label following it.

**Immutability and sharing**
- Every edit leaves the plan it was given unchanged.
- After any edit, parts it didn't change are the very same objects in the new plan.
- In the table of which parts of the plan each edit may change, `setWellLabel` and `setWellLabels`
  change only `wellLabels`; no other edit changes it. The plan that table's edits run on holds well
  labels, so the check means something.

**The REPL** (`scripts/repl.js`): `tipsUsed` in the transfer designer's topic, with an example of
two tip types and one of a tip group without transfers counting nothing.

**The REPL** (`scripts/repl.js`): `wellLabelOf`, `setWellLabel` and `setWellLabels` in the transfer
designer's topic, with examples; the plan file topic's examples of older and newer versions follow
the new version (e.g. version 5 opening, version 7 refused).
