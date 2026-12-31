// Unit tests for run-folder.js. Each test comes from the "Test cases" section of run-folder.md.
//
// Plans are built with the transfer designer's own edits. Labware is picked from labwareNames() by
// its labware type, never named, and the records' names are built from config/records.js, so a
// change to config/ doesn't break the tests (CLAUDE.md, "Tests follow config/"). They also check
// PLAN_FILE_SUFFIX in config/records.js (ADR 0009), as run-folder.js is what uses it.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  RECORDS_FOLDER,
  LABWARE_SHEET_FILE_NAME,
  WELL_MAP_SUFFIX,
  PLAN_FILE_SUFFIX,
} from "../../../config/records.js";
import { TIP_TYPES } from "../../../config/tip-types.js";
import { labwareNames, labwareTypeOf, gridOf, capacityOf } from "../../shared/deck/deck.js";
import { GRID_96, GRID_1X12_NUMBERED } from "../../shared/well-grid/well-grid.js";
import { writeRunFiles, folderNameFor } from "../../shared/file-writer/file-writer.js";
import { zipFiles } from "../../shared/zip/zip.js";
import {
  emptyPlan,
  setExperimentName,
  stageOrder,
  addComponent,
  addToWells,
  emptyWells,
  addTransfer,
  transfersIn,
  setWellLabel,
  addRandomization,
  setRandomization,
  runRandomization,
  isRandomizationOutOfDate,
  addTransferTable,
  isTransferTableOutOfDate,
  addMixingBox,
  isMixingBoxOutOfDate,
  columnBoxes,
} from "./transfer-designer.js";
import { labwareSheet } from "./labware-sheet.js";
import { planToText, planFromText } from "./plan-file.js";
import { wellMaps } from "./well-maps.js";
import { runFolder } from "./run-folder.js";

// The first reservoir (numbered grid), the first two 96-well plates (both of the first 96-well
// labware's type) and the first 96-well labware of another type (a deep-well plate).
const RESERVOIR = labwareNames().find((name) => gridOf(name) === GRID_1X12_NUMBERED);
const PLATE_TYPE = labwareTypeOf(labwareNames().find((name) => gridOf(name) === GRID_96));
const [PLATE1, PLATE2] = labwareNames().filter((name) => labwareTypeOf(name) === PLATE_TYPE);
const DEEP = labwareNames().find((name) => gridOf(name) === GRID_96 && labwareTypeOf(name) !== PLATE_TYPE);

// When the tests' files are made, and who saves their plan files.
const TIMESTAMP = new Date(2026, 10, 8, 13, 41, 18);
const SAVED_BY = "transfer designer v0.2.0";

// What the two sources of each test randomization, transfer table and mixing box hold.
const MEDIA = "Media";
const DRUG = "Drug";

// The label of the wells the test transfer table fills, and the wells the test mixing box mixes.
const TABLE_LABEL = "Treated";
const MIXED_WELLS = [at(PLATE1, "A1"), at(PLATE1, "B1")];

// A well, e.g. at(RESERVOIR, "9").
function at(labware, well) {
  return { labware, well };
}

// A plan named "Exp36" whose one stage, "1", moves Media from trough 1 into a deep well. Trough 1
// holds Media and trough 2 holds Drug, both full; of the wells the mixing box mixes, one holds each.
function basePlan() {
  let plan = setExperimentName(emptyPlan().plan, "Exp36");
  plan = addComponent(plan, MEDIA, "#4e79a7");
  plan = addComponent(plan, DRUG, "#e15759");
  plan = addToWells(plan, [at(RESERVOIR, "1")], MEDIA, capacityOf(RESERVOIR));
  plan = addToWells(plan, [at(RESERVOIR, "2")], DRUG, capacityOf(RESERVOIR));
  plan = addToWells(plan, [MIXED_WELLS[0]], MEDIA, 100);
  plan = addToWells(plan, [MIXED_WELLS[1]], DRUG, 100);
  return addTransfer(plan, {
    type: "transfer",
    source: at(RESERVOIR, "1"),
    destination: at(DEEP, "H12"),
    volume: 100,
    stage: "1",
  });
}

// `plan` with a randomization added last, not run, of Drug then Media into two wells of the second
// plate's row `row`, e.g. "B": { plan, id }.
function withRandomization(plan, row = "B") {
  const added = addRandomization(plan, null, { seed: 37, volume: 20 });
  const sources = ["2", "1"].map((well) => ({
    ...at(RESERVOIR, well),
    replicates: 1,
    filler: false,
    sharesTips: false,
  }));
  const fill = [at(PLATE2, `${row}2`), at(PLATE2, `${row}3`)];
  return { plan: setRandomization(added.plan, added.id, { sources, fill }), id: added.id };
}

// `plan` with withRandomization's randomization, run: two stages, “Drug” and “Media”, each on new
// tips: { plan, id }.
function withRunRandomization(plan, row) {
  const added = withRandomization(plan, row);
  return { plan: runRandomization(added.plan, added.id), id: added.id };
}

// `plan` with a transfer table added last, of two stages, “Media” and “Drug”: { plan, id }.
function withTransferTable(plan) {
  const labeled = setWellLabel(plan, at(DEEP, "A1"), TABLE_LABEL);
  const draft = {
    table: [
      ["Dest Well Label", MEDIA, DRUG],
      [TABLE_LABEL, "50", "20"],
    ],
    sources: { [MEDIA]: [at(RESERVOIR, "1")], [DRUG]: [at(RESERVOIR, "2")] },
  };
  return addTransferTable(labeled, draft, null);
}

// `plan` with a mixing box added last, of two mix steps, as its two wells hold different things:
// { plan, id }.
function withMixingBox(plan) {
  return addMixingBox(plan, { way: "sameContents", wells: MIXED_WELLS, tipType: TIP_TYPES[0], probes: [1, 2] }, null);
}

// The plan with randomization `id` put out of date: its volume changed since it ran.
function withRandomizationChanged(plan, id) {
  const changed = setRandomization(plan, id, { volume: 30 });
  assert.equal(isRandomizationOutOfDate(changed, id), true);
  return changed;
}

// The plan with transfer table `id` put out of date: the wells it fills have lost their label.
function withTransferTableChanged(plan, id) {
  const changed = setWellLabel(plan, at(DEEP, "A1"), "");
  assert.equal(isTransferTableOutOfDate(changed, id), true);
  return changed;
}

// The plan with mixing box `id` put out of date: its two wells now hold the same, nothing.
function withMixingBoxChanged(plan, id) {
  const changed = emptyWells(plan, MIXED_WELLS);
  assert.equal(isMixingBoxOutOfDate(changed, id), true);
  return changed;
}

// Everything a plan holds, as text, so a test can check a plan is unchanged by comparing before and
// after. The two lists are written out through their own methods.
function snapshot(plan) {
  return JSON.stringify({
    ...plan,
    operationList: plan.operationList.listOperations(),
    stageList: plan.stageList.listStages(),
  });
}

// Each stage's transfers in stage order, each { source, destination, volume }, so two plans whose
// stage IDs differ can be compared.
function transfersByPlace(plan) {
  return stageOrder(plan).map((stage) =>
    transfersIn(plan, stage).map(({ source, destination, volume }) => ({ source, destination, volume })),
  );
}

// The message `action` throws; fails if it doesn't throw.
function messageOf(action) {
  try {
    action();
  } catch (error) {
    return error.message;
  }
  return assert.fail("it should have thrown");
}

// Checks that runFolder refuses `plan` with exactly `message`.
function assertRefused(plan, message) {
  assert.throws(() => runFolder(plan, TIMESTAMP, SAVED_BY), { message });
}

describe("run-folder", () => {
  // --- The folder ---

  test("a plan without randomizations: the file writer's files, the labware sheet and the plan file", () => {
    const plan = basePlan();
    const { folderName, files, records } = runFolder(plan, TIMESTAMP, SAVED_BY);
    assert.deepEqual({ folderName, files }, writeRunFiles(plan, TIMESTAMP));
    assert.deepEqual(records, [
      labwareSheet(plan, folderName, TIMESTAMP),
      { name: folderName + PLAN_FILE_SUFFIX, text: planToText(plan, SAVED_BY) },
    ]);
  });

  test("the well maps of the randomizations that have run come after the plan file, in wellMaps' order", () => {
    const first = withRunRandomization(basePlan(), "B");
    const notRun = withRandomization(first.plan, "C");
    const { plan } = withRunRandomization(notRun.plan, "D");
    const { records } = runFolder(plan, TIMESTAMP, SAVED_BY);
    assert.equal(records.length, 4);
    assert.deepEqual(records.slice(2), wellMaps(plan));
  });

  test("entries: every file in order, under the run's folder and its Records folder, texts unchanged", () => {
    const { plan } = withRunRandomization(basePlan());
    const { folderName, files, records, entries } = runFolder(plan, TIMESTAMP, SAVED_BY);
    assert.equal(entries.length, files.length + records.length);
    assert.deepEqual(entries, [
      ...files.map(({ name, text }) => ({ name: `${folderName}/${name}`, text })),
      ...records.map(({ name, text }) => ({ name: `${folderName}/${RECORDS_FOLDER}/${name}`, text })),
    ]);
  });

  test("zipFiles accepts the entries", () => {
    const { plan } = withRunRandomization(basePlan());
    const { entries } = runFolder(plan, TIMESTAMP, SAVED_BY);
    assert.doesNotThrow(() => zipFiles(entries, TIMESTAMP));
  });

  test("the plan file opens as the plan", () => {
    const { plan } = withRunRandomization(basePlan());
    const opened = planFromText(runFolder(plan, TIMESTAMP, SAVED_BY).records[1].text);
    assert.equal(opened.experimentName, plan.experimentName);
    assert.deepEqual(transfersByPlace(opened), transfersByPlace(plan));
  });

  test("savedBy is in the plan file and changes nothing else", () => {
    const { plan } = withRunRandomization(basePlan());
    const otherName = "another tool v1.0.0";
    const run = runFolder(plan, TIMESTAMP, SAVED_BY);
    const other = runFolder(plan, TIMESTAMP, otherName);
    const saved = JSON.parse(run.records[1].text);
    const otherSaved = JSON.parse(other.records[1].text);
    assert.equal(saved.savedBy, SAVED_BY);
    assert.equal(otherSaved.savedBy, otherName);
    assert.deepEqual({ ...otherSaved, savedBy: SAVED_BY }, saved);
    assert.equal(other.folderName, run.folderName);
    assert.deepEqual(other.files, run.files);
    assert.deepEqual(other.records.toSpliced(1, 1), run.records.toSpliced(1, 1));
  });

  test("the plan is unchanged, and calling twice gives equal results", () => {
    const { plan } = withRunRandomization(basePlan());
    const before = snapshot(plan);
    const first = runFolder(plan, TIMESTAMP, SAVED_BY);
    assert.deepEqual(runFolder(plan, TIMESTAMP, SAVED_BY), first);
    assert.equal(snapshot(plan), before);
  });

  // --- Refusing ---

  test("a randomization, transfer table or mixing box out of date is named by its first stage", () => {
    const cases = [
      {
        ...withRunRandomization(basePlan()),
        change: withRandomizationChanged,
        message: "A randomization (at stage 2, “Drug”) is out of date: open it and press Update.",
      },
      {
        ...withTransferTable(basePlan()),
        change: withTransferTableChanged,
        message: "A transfer table (at stage 2, “Media”) is out of date: open it and press Update.",
      },
      {
        ...withMixingBox(basePlan()),
        change: withMixingBoxChanged,
        message: "A mixing box (at stage 2, “Mix 1 of 2”) is out of date: open it and press Update.",
      },
    ];
    for (const { plan, id, change, message } of cases) {
      // Two stages in different tip groups, after another stage, so the first stage is neither the
      // plan's first nor the box's last.
      assert.equal(columnBoxes(plan)[1].tipGroups.length, 2);
      assert.doesNotThrow(() => runFolder(plan, TIMESTAMP, SAVED_BY));
      assertRefused(change(plan, id), message);
    }
  });

  test("with a mixing box and a randomization out of date, the first in column order is named", () => {
    const mixingFirst = withMixingBox(basePlan());
    const randomizationBelow = withRunRandomization(mixingFirst.plan);
    assertRefused(
      withRandomizationChanged(withMixingBoxChanged(randomizationBelow.plan, mixingFirst.id), randomizationBelow.id),
      "A mixing box (at stage 2, “Mix 1 of 2”) is out of date: open it and press Update.",
    );
    const randomizationFirst = withRunRandomization(basePlan());
    const mixingBelow = withMixingBox(randomizationFirst.plan);
    assertRefused(
      withRandomizationChanged(withMixingBoxChanged(mixingBelow.plan, mixingBelow.id), randomizationFirst.id),
      "A randomization (at stage 2, “Drug”) is out of date: open it and press Update.",
    );
  });

  test("with a transfer table and a randomization out of date, the first in column order is named", () => {
    const tableFirst = withTransferTable(basePlan());
    const randomizationBelow = withRunRandomization(tableFirst.plan);
    assertRefused(
      withRandomizationChanged(withTransferTableChanged(randomizationBelow.plan, tableFirst.id), randomizationBelow.id),
      "A transfer table (at stage 2, “Media”) is out of date: open it and press Update.",
    );
    const randomizationFirst = withRunRandomization(basePlan());
    const tableBelow = withTransferTable(randomizationFirst.plan);
    assertRefused(
      withRandomizationChanged(withTransferTableChanged(tableBelow.plan, tableBelow.id), randomizationFirst.id),
      "A randomization (at stage 2, “Drug”) is out of date: open it and press Update.",
    );
  });

  test("a randomization that hasn't run isn't out of date and doesn't refuse the plan", () => {
    const { plan, id } = withRandomization(basePlan());
    assert.equal(isRandomizationOutOfDate(plan, id), false);
    assert.doesNotThrow(() => runFolder(plan, TIMESTAMP, SAVED_BY));
  });

  test("out of date comes before the file writer's checks", () => {
    const { plan, id } = withRunRandomization(basePlan());
    assertRefused(
      setExperimentName(withRandomizationChanged(plan, id), ""),
      "A randomization (at stage 2, “Drug”) is out of date: open it and press Update.",
    );
  });

  test("the file writer's refusals, unchanged: no experiment name, and a timestamp that isn't a date", () => {
    const unnamed = setExperimentName(basePlan(), "");
    assertRefused(unnamed, messageOf(() => writeRunFiles(unnamed, TIMESTAMP)));
    for (const timestamp of ["today", new Date("not a date")]) {
      assert.throws(() => runFolder(basePlan(), timestamp, SAVED_BY), {
        message: messageOf(() => writeRunFiles(basePlan(), timestamp)),
      });
    }
  });

  test('a savedBy of "" is refused with planToText\'s message', () => {
    assert.throws(() => runFolder(basePlan(), TIMESTAMP, ""), {
      message: messageOf(() => planToText(basePlan(), "")),
    });
  });

  test("the file writer's checks come before savedBy's", () => {
    const unnamed = setExperimentName(basePlan(), "");
    assert.throws(() => runFolder(unnamed, TIMESTAMP, ""), {
      message: messageOf(() => writeRunFiles(unnamed, TIMESTAMP)),
    });
  });

  // --- Configuration: PLAN_FILE_SUFFIX in config/records.js ---

  test("PLAN_FILE_SUFFIX is text ending .json", () => {
    assert.equal(typeof PLAN_FILE_SUFFIX, "string");
    assert.ok(PLAN_FILE_SUFFIX.endsWith(".json"));
  });

  test("a 40-character experiment name's folder name and PLAN_FILE_SUFFIX make a name zip accepts", () => {
    const folderName = folderNameFor(TIMESTAMP, "E".repeat(40));
    const name = `${folderName}/${RECORDS_FOLDER}/${folderName}${PLAN_FILE_SUFFIX}`;
    assert.doesNotThrow(() => zipFiles([{ name, text: "" }], TIMESTAMP));
  });

  test("PLAN_FILE_SUFFIX differs from the other records' names, so the plan's name can't match one", () => {
    assert.notEqual(PLAN_FILE_SUFFIX, LABWARE_SHEET_FILE_NAME);
    assert.ok(!PLAN_FILE_SUFFIX.endsWith(WELL_MAP_SUFFIX) && !WELL_MAP_SUFFIX.endsWith(PLAN_FILE_SUFFIX));
    assert.ok(!LABWARE_SHEET_FILE_NAME.endsWith(PLAN_FILE_SUFFIX));
  });
});
