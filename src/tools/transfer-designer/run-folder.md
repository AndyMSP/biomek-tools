# run-folder — specification

> **Draft (2026-12-31).** Written for roadmap item 37 (ADR 0020, amended 2026-12-31), moving into a
> logic module what the transfer designer's page did itself. What a run's folder holds doesn't
> change. Written in the hands-off workflow (CLAUDE.md, "Workflows"), so the choices made for Andy are
> listed in its pull request. It becomes Final once built and tested by Andy.

## 1. Purpose
`run-folder.js` works out **everything a run's folder holds** for a plan: the files the Biomek reads
and the files for people in its `Records` folder (`docs/glossary.md`; ADR 0020). It gives their names
and text; the caller saves them, for example as one zip (`zip.md`) or straight into a folder
(`folder-writer.md`).

It's for any tool that builds its plans with the transfer designer's logic, so every such tool writes
the same folder for the same plan. It makes none of the files' contents itself: it decides which
files there are, what they're called, where they go and in what order, and refuses a plan with a part
that's out of date. The contents come from:

| Files | Made by |
|---|---|
| `Setup.csv`, `Stages.csv` and the Transfer From File files | `writeRunFiles` (`file-writer.md`) |
| the labware sheet | `labwareSheet` (`labware-sheet.md`) |
| the plan file | `planToText` (`plan-file.md`) |
| the well maps | `wellMaps` (`well-maps.md`) |

**Why it's here and not in `src/shared/`:** the labware sheet, the plan file and the well maps all read
the transfer designer's plan through its logic (`transfer-designer.md`), which itself uses the
file writer. Inside `file-writer`, this step would make the two modules import each other; in
`src/shared/`, a shared module would depend on a tool. Beside the modules it joins, it does neither.
It holds no page code, so another tool can import it, as the tutorial does `plan-file`.

## 2. Scope
Not in version 1:
- **Choosing which records to write.** Every run gets them all.
- **Records of a tool's own.** A caller can add entries to the list it's given; nothing here needs to
  know about them.
- **Saving anything**, or reading the clock.

## 3. Data model

### Inputs
- **The plan**, as the transfer designer keeps it (`transfer-designer.md`). Plans are made only
  through the transfer designer's checks, so its form isn't checked again before the out-of-date
  check (section 5).
- **The timestamp**: when the files are made, a JavaScript `Date`, as `writeRunFiles` takes it. The
  folder's name and the labware sheet are both dated with it.
- **`savedBy`**: text naming the tool and its version, as `planToText` takes it, e.g.
  `"transfer designer v0.2.0"`. Each tool gives its own, so a plan file says which tool wrote it.

### Output
`runFolder(plan, timestamp, savedBy)` gives `{ folderName, files, records, entries }`:
- `folderName`: the run's folder name, as `writeRunFiles` gives it, e.g. `2026-11-08_134118_Exp36`.
- `files`: the Biomek's files, exactly the list `writeRunFiles(plan, timestamp)` gives, each
  `{ name, text }`.
- `records`: the files for people, each `{ name, text }`, in this order: the run's fixed files first,
  then the list that varies with the plan.
  1. The labware sheet, exactly as `labwareSheet(plan, folderName, timestamp)` gives it.
  2. The plan file: its name is `folderName` followed by `PLAN_FILE_SUFFIX` (`config/records.js`),
     e.g. `2026-11-08_134118_Exp36 plan.json`, so a copy taken out of the folder still says which run
     it was; its text is exactly `planToText(plan, savedBy)`, so opening it gives the plan back.
  3. The well maps, exactly as `wellMaps(plan)` gives them, in its order. There may be none, so
     `records` always has at least two files, and the rest are well maps.
- `entries`: every file with its path, each `{ name, text }`, the form `zipFiles` and
  `writeIntoFolder` take: first `files`, in order, each named `<folderName>/<name>`, then `records`,
  in order, each named `<folderName>/<RECORDS_FOLDER>/<name>` (`config/records.js`). For example:
  `2026-11-08_134118_Exp36/Setup.csv`, `…/Stages.csv`, `…/Stage01_A.csv`,
  `…/Records/Labware sheet.pdf`, `…/Records/2026-11-08_134118_Exp36 plan.json`,
  `…/Records/HySoy_dose well map.csv`.

Like the modules it uses, it's a **pure function**: the result depends only on the inputs, which it
doesn't change.

## 4. Interface
| Function | Takes | Returns |
|---|---|---|
| `runFolder(plan, timestamp, savedBy)` | section 3's inputs | `{ folderName, files, records, entries }` (section 3), new each time |

### Configuration
It uses `RECORDS_FOLDER` and `PLAN_FILE_SUFFIX` from `config/records.js` (`labware-sheet.md`,
section 4). This module's tests check `PLAN_FILE_SUFFIX`, moved from the page's tests, as this
module is now what uses it.

Comments that say the page does this work change with it: the header comments of
`config/records.js` (which names this specification and this module's tests for `PLAN_FILE_SUFFIX`),
`transfer-designer-page.test.js` (it no longer checks `PLAN_FILE_SUFFIX`), `well-maps.js` ("The page
puts each…") and `transfer-designer-page.js` (the modules it uses for the Biomek files), and the
page's comment on its once-per-plan out-of-date results, which the Biomek files box no longer uses.

### The REPL
`scripts/repl.js` gains a topic, `run-folder`, with `runFolder` and a small plan with an experiment
name, a transfer and one run, named randomization ready to try, e.g.
`runFolder(folderPlan, new Date(), "repl").entries.map((entry) => entry.name)`.

## 5. Errors
Checked in this order; the first problem throws, and nothing is returned, so a refused plan gets no
files.

1. **A part of the plan is out of date.** The file writer never reads randomizations, transfer tables
   or mixing boxes, only the stages they made, and a well map needs its randomization's stages to
   match its sources, so an out-of-date one is refused here. Which are out of date:
   `isRandomizationOutOfDate`, `isTransferTableOutOfDate` and `isMixingBoxOutOfDate`
   (`transfer-designer.md`). There's **one message**, naming the first out of date in column order
   (`columnBoxes`), whichever kind it is, by its first stage (the first stage of the box's first tip
   group):

   | Kind | Message |
   |---|---|
   | randomization | `A randomization (at stage 1, “Drug”) is out of date: open it and press Update.` |
   | transfer table | `A transfer table (at stage 3, “Media”) is out of date: open it and press Update.` |
   | mixing box | `A mixing box (at stage 7, “Mix 1 of 3”) is out of date: open it and press Update.` |

   The stage is named with `stageNamedInText` (`transfer-designer.md`), whose words these are.
2. **The file writer's refusals**, unchanged (`file-writer.md`, section 5): the timestamp, then the
   plan.
3. **`savedBy` isn't a name**: `planToText`'s message, unchanged. (The labware sheet's own checks
   can't fail here: the folder name and the timestamp have already passed.)

## 6. Test cases
Each becomes at least one unit test in `run-folder.test.js`, inside `describe("run-folder", …)`. Tests
build plans with the transfer designer's own edits, pick labware from `labwareNames()` by its type,
and build expected names from `config/records.js` (CLAUDE.md, "Tests follow config/").

**The folder**
- For a plan with an experiment name and transfers and no randomization: `folderName` and `files` equal
  `writeRunFiles(plan, timestamp)`'s; `records` is exactly two files, equal to `labwareSheet(plan,
  folderName, timestamp)` and `{ name: folderName + PLAN_FILE_SUFFIX, text: planToText(plan,
  savedBy) }`.
- With two run randomizations and one that hasn't run: `records` goes on with the two files
  `wellMaps(plan)` gives, in its order.
- `entries` has `files.length + records.length` entries, in order, with the texts unchanged and the
  names under `<folderName>/` and `<folderName>/<RECORDS_FOLDER>/`.
- `zipFiles(entries, timestamp)` accepts the entries.
- `planFromText` opens the plan file, with the same experiment name, and transfers with the same
  source, destination and volume in stages at the same places in the stage order (opening renumbers
  stage IDs, so IDs aren't compared). Its `savedBy`, read with `JSON.parse`, is the one given, and two
  different ones give plan files that differ only there, with every other file the
  same.
- The plan is unchanged afterwards; calling twice gives equal results.

**Refusing**
- An out-of-date randomization, transfer table and mixing box, each alone: its message in section 5.
  Each box holds at least two stages, in different tip groups, and comes after another stage, so its
  first stage is neither the plan's first nor the box's last.
- An out-of-date mixing box above an out-of-date randomization: the mixing box is named; the other way
  round, the randomization. The same for a transfer table and a randomization.
- A randomization that hasn't run isn't out of date (`isRandomizationOutOfDate`) and doesn't refuse the
  plan.
- An out-of-date randomization in a plan with no experiment name: the out-of-date message, not the
  file writer's.
- A plan with no experiment name, and a timestamp that isn't a date: the file writer's messages.
- A `savedBy` of `""`: `planToText`'s message. In a plan with no experiment name: the file writer's
  message, not `planToText`'s.

**The configuration** (moved from the page's tests, unchanged)
- `PLAN_FILE_SUFFIX` is text ending `.json`; a 40-character experiment name's folder name
  (`folderNameFor`) followed by it, in the Records folder, is a name `zip` accepts; and it differs from
  `LABWARE_SHEET_FILE_NAME` and `WELL_MAP_SUFFIX`, so the plan file's name never matches another
  record's.
