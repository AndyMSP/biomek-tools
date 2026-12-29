// Unit tests for plan-file.js. Each test comes from the "Test cases" section of plan-file.md, and
// each row of its error table has at least one.
//
// They use the real config/deck.js and config/tip-types.js. Tests find what they need in the config
// files rather than naming it, so they still pass when the configuration changes.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TIP_TYPES } from "../../../config/tip-types.js";
import { DECK } from "../../../config/deck.js";
import { gridOf, deadVolumeOf } from "../../shared/deck/deck.js";
import { GRID_96, GRID_1X12_NUMBERED } from "../../shared/well-grid/well-grid.js";
import {
  START,
  emptyPlan,
  probesFor,
  stageOrder,
  addStage,
  addMixStep,
  isMixStep,
  mixWells,
  transfersIn,
  renameStage,
  setStageMix,
  removeStage,
  addTransfer,
  addComponent,
  addToWells,
  addTipChange,
  setTipType,
  setTipProbes,
  setLabel,
  setWellLabels,
  setExperimentName,
  addStageWithNewTips,
  addRandomization,
  setRandomization,
  runRandomization,
  isRandomizationOutOfDate,
  renameRandomization,
  tipGroups,
  setConstituents,
  setOsmolality,
  setWellLabel,
  modesFor,
  modeOf,
  modeSettings,
  defaultSettings,
  changeStageSettings,
  addTransferTable,
  transferTableAt,
  isTransferTableOutOfDate,
  addMixingBox,
  updateMixingBox,
  mixingBoxDraft,
  isMixingBoxOutOfDate,
  setMixStepType,
} from "./transfer-designer.js";
import { DEFAULT_PIPETTING_MODE, PIPETTING_MODES } from "../../../config/pipetting-modes.js";
import { toGpV1Settings, toGpV2Settings } from "../../../tests/fixtures/gp-v1-settings.js";
import { DEFAULT_MIX, MIX_STEP_TYPES, DEFAULT_MIX_STEP_TYPE } from "../../../config/mixing.js";
import { FORMER_TECHNIQUES, GP_V1_NAMES } from "../../../config/former-names.js";
import { PLAN_FILE_FORMAT, PLAN_FILE_VERSION, planToText, planFromText } from "./plan-file.js";
import { CONCENTRATION_UNITS, CELL_DENSITY_UNIT } from "../../../config/concentration-units.js";
import { familyOf, unitsOf } from "../../shared/concentrations/concentrations.js";

// Units for the constituent tests, named by symbol as concentrations.md, section 6, allows, with
// everything else about them read from config/concentration-units.js: a molar unit, a mass unit,
// and the offered units in the file's order.
const MOLAR_UNIT = "mM";
const MASS_UNIT = "g/L";
const OFFERED_UNITS = CONCENTRATION_UNITS.filter((entry) => entry.offered).map((entry) => entry.unit);

// Two 96-well labware and the numbered (reservoir) labware, found in DECK, in the deck's order.
const [PLATE, OTHER_PLATE] = DECK.filter((entry) => gridOf(entry.name) === GRID_96).map(
  (entry) => entry.name,
);
const RESERVOIR = DECK.find((entry) => gridOf(entry.name) === GRID_1X12_NUMBERED).name;

// A 96-well labware of another labware type than PLATE's (a deep-well plate), found in DECK.
const DEEP = DECK.find(
  (entry) =>
    gridOf(entry.name) === GRID_96 &&
    entry.labwareType !== DECK.find((plate) => plate.name === PLATE).labwareType,
).name;

const SAVED_BY = "transfer designer v0.2.0";

// How every message from planFromText starts.
const CANT_OPEN = "This file can't be opened: ";

// A well on the reservoir, e.g. trough("1") → { labware: "Res", well: "1" }.
function trough(well) {
  return { labware: RESERVOIR, well };
}

// A transfer in `stage` from reservoir trough `from` into `well` on PLATE,
// e.g. transferTo("2", "B3") → { type: "transfer", source: { labware: "Res", well: "1" }, … }.
function transferTo(stage, well, volume = 50, from = "1") {
  return {
    type: "transfer",
    source: trough(from),
    destination: { labware: PLATE, well },
    volume,
    stage,
  };
}

// A plan with something in every part: the experiment name "Exp36"; components Media and Dye in
// troughs 1 and 2; stages "1" (Seeding), "2" (Wait, without transfers) and "3" (Treatment), in
// that order; transfers of 2.5 and 50 µL in stage 1 and 0.1 µL in stage 3; START tips on probes 1
// to 4; a tip change before stage 3 with the last tip type, on probe 1; and a label on PLATE. It
// has no well labels, so that files of every version open to it.
function fullPlan() {
  let { plan } = emptyPlan();
  plan = setExperimentName(plan, "Exp36");
  plan = addComponent(plan, "Media", "#4e79a7");
  plan = addComponent(plan, "Dye", "#e15759");
  plan = addToWells(plan, [trough("1")], "Media", 12000);
  plan = addToWells(plan, [trough("2")], "Dye", 500);
  plan = renameStage(plan, "1", "Seeding");
  plan = renameStage(addStage(plan, null).plan, "2", "Wait");
  plan = renameStage(addStage(plan, null).plan, "3", "Treatment");
  plan = addTransfer(plan, transferTo("1", "A1", 2.5));
  plan = addTransfer(plan, transferTo("1", "A2", 50));
  plan = addTransfer(plan, transferTo("3", "A1", 0.1, "2"));
  plan = setTipProbes(plan, START, probesFor(4));
  plan = setTipType(addTipChange(plan, "3"), "3", TIP_TYPES.at(-1));
  plan = setTipProbes(plan, "3", [1]);
  return setLabel(plan, PLATE, "Assay plate");
}

// fullPlan() with a third component, "Feed", and constituents: Media carries [], Dye carries Dye at
// 10 of the molar unit, and Feed carries two constituents in different families, Hy-Soy at 4 of
// the mass unit and Drug A at 0.1 of the molar unit.
function constituentsPlan() {
  let plan = addComponent(fullPlan(), "Feed", "#59a14f");
  plan = setConstituents(plan, "Dye", [{ name: "Dye", amount: 10, unit: MOLAR_UNIT }]);
  return setConstituents(plan, "Feed", [
    { name: "Hy-Soy", amount: 4, unit: MASS_UNIT },
    { name: "Drug A", amount: 0.1, unit: MOLAR_UNIT },
  ]);
}

// The file fullPlan() saves as, as an object a test can change before opening it. A new object
// each time.
function fullFile() {
  return JSON.parse(planToText(fullPlan(), SAVED_BY));
}

// The mix the specification's examples use, e.g. { share: 90, times: 3, speed: 400 }. A new object
// each time.
function exampleMix() {
  return { share: 90, times: 3, speed: 400 };
}

// fullPlan() with stage "1" mixing its sources with exampleMix() and stage "3" mixing its
// destinations with { share: 50, times: 2, speed: 100 }, each switched on with setStageMix, so its
// technique is the mixing one; stage "2" doesn't mix.
function mixingPlan() {
  const plan = setStageMix(fullPlan(), "1", "source", exampleMix());
  return setStageMix(plan, "3", "destination", { share: 50, times: 2, speed: 100 });
}

// `file` (a parsed version 16 plan file) as a version 15 file, as saved from 2026-12-15 to 2026-12-28:
// every stage's settings, and every randomization's that aren't null, in the eight settings of
// 2026-12-15 (toGpV2Settings: each end's technique, liquid type and speed from biomekSettings, so a
// Non-Contact stage holds the pair at the source, as #161's build wrote it). A new object; `file`
// isn't changed.
function asVersion15(file) {
  return {
    ...file,
    version: 15,
    stages: file.stages.map((stage) => ({ ...stage, settings: toGpV2Settings(stage.settings) })),
    randomizations: file.randomizations.map((randomization) => ({
      ...randomization,
      settings: toGpV2Settings(randomization.settings),
    })),
  };
}

// `file` (a parsed version 16 plan file) as a version 14 file, as saved from 2026-11-11 to
// 2026-12-15 for GP_v1: every stage's settings, and every randomization's that aren't null, in
// GP_v1's form (toGpV1Settings: GP_v1's names, no speeds). A new object; `file` isn't changed.
function asVersion14(file) {
  return {
    ...file,
    version: 14,
    stages: file.stages.map((stage) => ({ ...stage, settings: toGpV1Settings(stage.settings) })),
    randomizations: file.randomizations.map((randomization) => ({
      ...randomization,
      settings: toGpV1Settings(randomization.settings),
    })),
  };
}

// `file` (a parsed version 16 plan file) as a version 13 file, as saved from 2026-11-08 to
// 2026-11-11 before mixing boxes: as version 14 (asVersion14), without mixingBoxes. A new object;
// `file` isn't changed.
function asVersion13(file) {
  const { mixingBoxes, ...rest } = asVersion14(file);
  return { ...rest, version: 13 };
}

// `file` (a parsed version 16 plan file) as a version 12 file, as saved from 2026-11-05 to
// 2026-11-08 before randomizations had names: as version 13 (asVersion13), each randomization
// without its name. A new object; `file` isn't changed.
function asVersion12(file) {
  const asThirteen = asVersion13(file);
  return {
    ...asThirteen,
    version: 12,
    randomizations: asThirteen.randomizations.map(({ name, ...rest }) => rest),
  };
}

// `file` (a parsed version 16 plan file) as a version 11 file, as saved on 2026-11-05 before a
// randomization's settings lived only on its stages: as version 12 (asVersion12), and each run
// randomization holds the settings of its first stage and the tips that stage starts with, as every
// run then gave every stage. A new object; `file` isn't changed.
function asVersion11(file) {
  const randomizations = asVersion12(file).randomizations.map((randomization) => {
    if (randomization.stages.length === 0) {
      return randomization;
    }
    const first = randomization.stages[0].stage;
    const key = file.stages[0].id === first ? "start" : first;
    const { tipType, probes } = file.tipChanges[key];
    const { settings } = file.stages.find((stage) => stage.id === first);
    return { ...randomization, settings: toGpV1Settings(settings), tipType, probes };
  });
  return { ...asVersion12(file), version: 11, randomizations };
}

// `file` (a parsed version 16 plan file) as a version 10 file, as saved on 2026-11-05 before
// transfer tables: as version 11 (asVersion11), with no transferTables. A new object; `file` isn't
// changed.
function asVersion10(file) {
  const { transferTables, ...rest } = asVersion11(file);
  return { ...rest, version: 10 };
}

// `file` (a parsed version 16 plan file) as a version 9 file, as saved on 2026-11-05 before sources
// sharing tips: each randomization source without sharesTips, and no transferTables. A new object;
// `file` isn't changed.
function asVersion9(file) {
  return {
    ...asVersion10(file),
    version: 9,
    randomizations: asVersion10(file).randomizations.map((randomization) => ({
      ...randomization,
      sources: randomization.sources.map(({ sharesTips, ...rest }) => rest),
    })),
  };
}

// `file` (a parsed version 16 plan file) as a version 8 file, as saved from 2026-11-02 to 2026-11-05,
// before osmolality: each component is { name, color, constituents }, and each randomization source
// without sharesTips. A new object; `file` isn't changed.
function asVersion8(file) {
  return {
    ...asVersion9(file),
    version: 8,
    components: file.components.map(({ name, color, constituents }) => ({ name, color, constituents })),
  };
}

// fullFile() as a version 8 file (asVersion8). Opened, it gives fullPlan(), whose components have
// no osmolality.
function version8File() {
  return asVersion8(fullFile());
}

// fullFile() as a version 6 file, as saved on 2026-11-01, before constituents: each component is
// { name, color } only. Opened, it gives fullPlan(), whose components carry nothing.
function version6File() {
  const file = { ...asVersion10(fullFile()), version: 6 };
  file.components = file.components.map(({ name, color }) => ({ name, color }));
  return file;
}

// version6File() as a version 5 file, as saved on 2026-11-01, before randomizations: no
// randomizations. Opened, it gives fullPlan(), which has none.
function version5File() {
  const file = { ...version6File(), version: 5 };
  delete file.randomizations;
  return file;
}

// version5File() as a version 4 file, as saved from 2026-10-30 to 2026-11-01, before well labels: no
// wellLabels. Opened, it gives fullPlan(), which has no well labels.
function version4File() {
  const file = { ...version5File(), version: 4 };
  delete file.wellLabels;
  return file;
}

// version4File() as a version 3 file, as saved on 2026-10-30 before mixing: each stage's settings
// have no sourceMix or destinationMix. Opened, it gives fullPlan(), whose stages don't mix.
function version3File() {
  const file = { ...version4File(), version: 3 };
  file.stages = file.stages.map((stage) => {
    const { sourceMix, destinationMix, ...settings } = stage.settings;
    return { ...stage, settings };
  });
  return file;
}

// version3File() as a version 2 file, as saved from 2026-10-28 to 2026-10-30: each stage's settings
// hold its probes (stages 1 and 2, under START, use [1, 2] and [1, 2, 3, 4]; stage 3, under its own
// tip change, uses [1]), and each tip change is { tipType } only. Opened, it gives fullPlan():
// START on [1, 2, 3, 4] and the tip change on [1].
function version2File() {
  const file = { ...version3File(), version: 2 };
  const probesOfStages = [[1, 2], [1, 2, 3, 4], [1]];
  file.stages = file.stages.map((stage, index) => ({
    ...stage,
    settings: { ...stage.settings, probes: probesOfStages[index] },
  }));
  file.tipChanges = Object.fromEntries(
    Object.entries(file.tipChanges).map(([key, tipChange]) => [key, { tipType: tipChange.tipType }]),
  );
  return file;
}

// fullFile() as a version 1 file, as saved before 2026-10-28: like version 2, without
// experimentName.
function version1File() {
  const file = { ...version2File(), version: 1 };
  delete file.experimentName;
  return file;
}

// Opens `file`, an object, as a plan file's text.
function open(file) {
  return planFromText(JSON.stringify(file));
}

// What a plan holds, as plain data, for comparing two plans: its stages in stage order (each with
// its ID, name and settings), its operations, and its other parts.
function contentsOf(plan) {
  return {
    experimentName: plan.experimentName,
    components: plan.components,
    startingContents: plan.startingContents,
    stages: stageOrder(plan).map((id) => plan.stageList.get(id)),
    operations: plan.operationList.listOperations(),
    tipChanges: plan.tipChanges,
    labwareLabels: plan.labwareLabels,
    wellLabels: plan.wellLabels,
    randomizations: plan.randomizations,
    transferTables: plan.transferTables,
    mixingBoxes: plan.mixingBoxes,
  };
}

// Checks that opening `file` throws `problem` after CANT_OPEN. `problem` is text for the whole
// message, or a RegExp for its start (for messages from other modules, whose wording isn't
// plan-file's).
function assertRefused(file, problem) {
  const message =
    typeof problem === "string" ? CANT_OPEN + problem : new RegExp(`^${escapeRegExp(CANT_OPEN)}${problem.source}`);
  assert.throws(() => open(file), { message });
}

// `text` with every character that means something in a RegExp escaped, so it matches only itself,
// e.g. escapeRegExp("a.b") → "a\\.b".
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

describe("plan-file", () => {
  // --- Saving ---

  test("planToText gives JSON with exactly the file's properties, in order, indented by 2 spaces", () => {
    const text = planToText(fullPlan(), SAVED_BY);
    const file = JSON.parse(text);
    assert.deepEqual(Object.keys(file), [
      "format",
      "version",
      "savedBy",
      "experimentName",
      "components",
      "startingContents",
      "stages",
      "operations",
      "tipChanges",
      "labwareLabels",
      "wellLabels",
      "randomizations",
      "transferTables",
      "mixingBoxes",
    ]);
    assert.equal(file.format, PLAN_FILE_FORMAT);
    assert.equal(file.version, PLAN_FILE_VERSION);
    assert.equal(file.savedBy, SAVED_BY);
    assert.equal(file.experimentName, "Exp36");
    assert.equal(text, JSON.stringify(file, null, 2));
  });

  test("the format and version are the specification's", () => {
    assert.equal(PLAN_FILE_FORMAT, "biomek-tools transfer plan");
    assert.equal(PLAN_FILE_VERSION, 16);
  });

  test("planToText writes each tip change with its probes, and each stage's settings without any", () => {
    const file = fullFile();
    assert.deepEqual(file.tipChanges, {
      [START]: { tipType: TIP_TYPES[0], probes: [1, 2, 3, 4] },
      3: { tipType: TIP_TYPES.at(-1), probes: [1] },
    });
    for (const stage of file.stages) {
      assert.equal(Object.hasOwn(stage.settings, "probes"), false, stage.id);
    }
  });

  test("planToText writes each stage's settings as the stage list holds them, mixes included", () => {
    const file = JSON.parse(planToText(mixingPlan(), SAVED_BY));
    const plan = mixingPlan();
    for (const stage of file.stages) {
      assert.deepEqual(stage.settings, plan.stageList.get(stage.id).settings, stage.id);
    }
    assert.deepEqual(file.stages[0].settings.sourceMix, exampleMix());
    assert.equal(file.stages[0].settings.destinationMix, null);
    assert.equal(file.stages[1].settings.sourceMix, null);
  });

  test("planToText refuses a savedBy that isn't a name", () => {
    const plan = emptyPlan().plan;
    assert.throws(() => planToText(plan, 5), {
      message: "The name of the tool saving the plan must be text, but got 5.",
    });
    assert.throws(() => planToText(plan, ""), {
      message: "The name of the tool saving the plan is blank. Give it at least one character that isn't a space.",
    });
    assert.throws(() => planToText(plan, " v0.2.0"), {
      message: 'The name of the tool saving the plan " v0.2.0" has spaces at the start or end. Remove them.',
    });
  });

  // --- Round trip ---

  test("a plan saved and opened has the same name, stages, transfers, tip changes, components and labels", () => {
    const plan = fullPlan();
    const opened = planFromText(planToText(plan, SAVED_BY));
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
    assert.equal(opened.experimentName, "Exp36");
    assert.deepEqual(stageOrder(opened), ["1", "2", "3"]);
    const volumes = opened.operationList.listOperations().map((operation) => operation.volume);
    assert.deepEqual(volumes, [2.5, 50, 0.1]);
  });

  test("tip changes keep their probes: START on [1, 2, 3, 4] and a tip change on [1]", () => {
    const opened = planFromText(planToText(fullPlan(), SAVED_BY));
    assert.deepEqual(opened.tipChanges[START].probes, [1, 2, 3, 4]);
    assert.deepEqual(opened.tipChanges["3"].probes, [1]);
  });

  test("a component is written as name, color, constituents, osmolality, and each constituent as name, amount, unit", () => {
    const file = JSON.parse(planToText(constituentsPlan(), SAVED_BY));
    for (const component of file.components) {
      assert.deepEqual(Object.keys(component), ["name", "color", "constituents", "osmolality"]);
    }
    assert.deepEqual(Object.keys(file.components[1].constituents[0]), ["name", "amount", "unit"]);
  });

  test("constituents, saved and opened, give the same constituents, in order, at full precision", () => {
    const plan = constituentsPlan();
    const opened = planFromText(planToText(plan, SAVED_BY));
    assert.deepEqual(
      opened.components.map((component) => component.constituents),
      plan.components.map((component) => component.constituents),
    );
    assert.deepEqual(opened.components[2].constituents.map((entry) => entry.name), ["Hy-Soy", "Drug A"]);
    assert.equal(opened.components[2].constituents[1].amount, 0.1);
  });

  test("cells, saved and opened, give the same constituent, in a file of the same version", () => {
    const cells = { name: "Cells", amount: 1500000, unit: CELL_DENSITY_UNIT };
    const plan = setConstituents(fullPlan(), "Dye", [cells]);
    const text = planToText(plan, SAVED_BY);
    const file = JSON.parse(text);
    assert.equal(file.version, PLAN_FILE_VERSION);
    assert.match(text, /"amount": 1500000,/);
    const opened = planFromText(text);
    const component = opened.components.find((candidate) => candidate.name === "Dye");
    assert.deepEqual(component.constituents, [cells]);
  });

  test('a plan with no name saves "experimentName": "" and opens with none', () => {
    const plan = setExperimentName(fullPlan(), "");
    const text = planToText(plan, SAVED_BY);
    assert.equal(JSON.parse(text).experimentName, "");
    assert.equal(planFromText(text).experimentName, "");
  });

  test("planToText writes the stages in stage order, not the order they were added", () => {
    const { plan } = addStage(emptyPlan().plan, "1");
    const file = JSON.parse(planToText(plan, SAVED_BY));
    assert.deepEqual(
      file.stages.map((stage) => stage.id),
      ["2", "1"],
    );
  });

  test("stages are renumbered on opening, and transfers and tip changes follow them", () => {
    // Stages "1" to "7", then all but "2", "5" and "7" removed.
    let { plan } = emptyPlan();
    for (let added = 2; added <= 7; added += 1) {
      plan = addStage(plan, null).plan;
    }
    for (const id of ["1", "3", "4", "6"]) {
      plan = removeStage(plan, id);
    }
    plan = renameStage(plan, "5", "Middle");
    plan = addTransfer(plan, transferTo("2", "A1"));
    plan = addTransfer(plan, transferTo("7", "A2"));
    plan = addTipChange(plan, "7");
    assert.deepEqual(stageOrder(plan), ["2", "5", "7"]);

    const opened = planFromText(planToText(plan, SAVED_BY));
    assert.deepEqual(stageOrder(opened), ["1", "2", "3"]);
    assert.equal(opened.stageList.get("2").name, "Middle");
    assert.deepEqual(
      opened.operationList.listOperations().map((operation) => operation.stage),
      ["1", "3"],
    );
    assert.deepEqual(Object.keys(opened.tipChanges).sort(), ["3", START].sort());
  });

  test('an empty plan, saved and opened, has the same contents, and is written as version 16, with "wellLabels": {}, "randomizations": [], "transferTables": [] and "mixingBoxes": []', () => {
    const plan = emptyPlan().plan;
    const text = planToText(plan, SAVED_BY);
    assert.equal(JSON.parse(text).version, 16);
    assert.deepEqual(JSON.parse(text).wellLabels, {});
    assert.deepEqual(JSON.parse(text).randomizations, []);
    assert.deepEqual(JSON.parse(text).transferTables, []);
    assert.deepEqual(JSON.parse(text).mixingBoxes, []);
    const opened = planFromText(text);
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
  });

  test("well labels, saved and opened, give the same well labels", () => {
    const labels = { [PLATE]: { A1: "Cond 1", A2: "Cond 1" }, [RESERVOIR]: { 5: "Media" } };
    const plan = setWellLabels(fullPlan(), labels);
    const text = planToText(plan, SAVED_BY);
    assert.deepEqual(JSON.parse(text).wellLabels, labels);
    const opened = planFromText(text);
    assert.deepEqual(opened.wellLabels, labels);
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
  });

  test("stages keep their mixes: sourceMix { share: 90, times: 3, speed: 400 } and destinationMix null, saved and opened, give the same mixes", () => {
    const plan = mixingPlan();
    const opened = planFromText(planToText(plan, SAVED_BY));
    assert.deepEqual(opened.stageList.get("1").settings.sourceMix, exampleMix());
    assert.equal(opened.stageList.get("1").settings.destinationMix, null);
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
  });

  test("a mix step, saved and opened, is still a mix step, with its settings and mixed wells (transfer-designer.md, \"Mix steps\": the plan file needs nothing new)", () => {
    const { plan: withMixStep, id } = addMixStep(fullPlan(), "3");
    const plan = mixWells(withMixStep, id, [
      { labware: PLATE, well: "H1" },
      { labware: PLATE, well: "H2" },
    ]);
    const opened = planFromText(planToText(plan, SAVED_BY));
    // Stages are renumbered on opening: the mix step is third in the stage order.
    const openedId = stageOrder(opened)[2];
    assert.equal(isMixStep(opened, openedId), true);
    assert.deepEqual(opened.stageList.get(openedId), {
      ...plan.stageList.get(id),
      id: openedId,
    });
    assert.deepEqual(
      transfersIn(opened, openedId).map((transfer) => [transfer.source.well, transfer.volume]),
      transfersIn(plan, id).map((transfer) => [transfer.source.well, transfer.volume]),
    );
  });

  test("a plan file whose mix step has a source mix, or no destination mix, is refused with its stage and changeStageSettings's message", () => {
    const { plan: withMixStep, id } = addMixStep(fullPlan(), "3");
    const plan = mixWells(withMixStep, id, [{ labware: PLATE, well: "H1" }]);
    // The mix step is third in the stage order, so it's stage 3 in the file.
    const withSourceMix = JSON.parse(planToText(plan, SAVED_BY));
    withSourceMix.stages[2].settings.sourceMix = exampleMix();
    assertRefused(withSourceMix, "stage 3: A mix step mixes after dispensing only, so it can't have a source mix.");
    const withoutDestinationMix = JSON.parse(planToText(plan, SAVED_BY));
    withoutDestinationMix.stages[2].settings.destinationMix = null;
    assertRefused(withoutDestinationMix, "stage 3: A mix step needs a destination mix: that's what it does.");
  });

  // --- Version 9: osmolality ---

  test("osmolalities 300, 0, 290.5 and none, saved and opened, are the same", () => {
    let plan = addComponent(addComponent(fullPlan(), "Feed", "#59a14f"), "Water", "#76b7b2");
    plan = setOsmolality(plan, "Media", 300);
    plan = setOsmolality(plan, "Water", 0);
    plan = setOsmolality(plan, "Feed", 290.5);
    const text = planToText(plan, SAVED_BY);
    assert.deepEqual(
      JSON.parse(text).components.map((component) => component.osmolality),
      [300, null, 290.5, 0],
    );
    const opened = planFromText(text);
    assert.deepEqual(
      opened.components.map((component) => component.osmolality),
      [300, null, 290.5, 0],
    );
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
  });

  test("a version 8 file opens, every component with osmolality null, its several filler wells as before", () => {
    const opened = open(version8File());
    assert.deepEqual(
      opened.components.map((component) => component.osmolality),
      [null, null],
    );
    assert.deepEqual(contentsOf(opened), contentsOf(fullPlan()));
    const several = asVersion8(JSON.parse(planToText(severalFillersPlan(), SAVED_BY)));
    assert.deepEqual(contentsOf(open(several)), contentsOf(severalFillersPlan()));
  });

  test("a version 8 component with osmolality, and a version 9 component without it, are refused", () => {
    const withOsmolality = version8File();
    withOsmolality.components[1] = { ...withOsmolality.components[1], osmolality: 300 };
    assertRefused(
      withOsmolality,
      'component 2 must be an object with exactly "name", "color" and "constituents".',
    );
    const withoutOsmolality = asVersion9(fullFile());
    delete withoutOsmolality.components[1].osmolality;
    assertRefused(
      withoutOsmolality,
      'component 2 must be an object with exactly "name", "color", "constituents" and "osmolality".',
    );
  });

  test("a version 9 component whose osmolality is -5, \"300\" or {} is refused with checkOsmolality's message", () => {
    for (const [value, shown] of [
      [-5, "-5"],
      ["300", '"300"'],
      [{}, "an object"],
    ]) {
      const file = asVersion9(fullFile());
      file.components[1].osmolality = value;
      assertRefused(
        file,
        `component 2: The osmolality of Dye must be a number of mOsm/kg, 0 or more, like 300, or none if it isn't known, but got ${shown}.`,
      );
    }
  });

  test("in a version 9 component with a bad constituent and a bad osmolality, the constituent is reported", () => {
    const file = asVersion9(fullFile());
    file.components[1].constituents = [{ name: "Dye", amount: 0, unit: MOLAR_UNIT }];
    file.components[1].osmolality = -5;
    assertRefused(file, 'component 2: The amount of "Dye" must be a number above 0, like 10, but got 0.');
  });

  test("version 6 and version 1 files open with osmolality null", () => {
    for (const file of [version6File(), version1File()]) {
      assert.deepEqual(
        open(file).components.map((component) => component.osmolality),
        [null, null],
      );
    }
  });

  // --- Version 6 files ---

  test("a version 6 file opens, every component carrying []", () => {
    const opened = open(version6File());
    assert.deepEqual(
      opened.components.map((component) => component.constituents),
      [[], []],
    );
    assert.deepEqual(contentsOf(opened), contentsOf(fullPlan()));
  });

  test("a version 6 component with constituents is refused as not having exactly its properties", () => {
    const file = version6File();
    file.components[1] = { ...file.components[1], constituents: [] };
    assertRefused(file, 'component 2 must be an object with exactly "name" and "color".');
  });

  test("a version 7 component without constituents is refused as not having exactly its properties", () => {
    const file = version8File();
    delete file.components[1].constituents;
    assertRefused(file, 'component 2 must be an object with exactly "name", "color" and "constituents".');
  });

  test("a version 7 component whose constituents checkConstituents refuses gives its message", () => {
    const withConstituents = (constituents) => {
      const file = version8File();
      file.components[1].constituents = constituents;
      return file;
    };
    assertRefused(
      withConstituents({}),
      'component 2: A component\'s constituents must be a list, like [{ name: "Dye", amount: 10, unit: "mM" }], but got an object.',
    );
    assertRefused(
      withConstituents([{ name: "Dye", amount: 0, unit: MOLAR_UNIT }]),
      'component 2: The amount of "Dye" must be a number above 0, like 10, but got 0.',
    );
    assertRefused(
      withConstituents([{ name: "Dye", amount: 10, unit: "mg/mL" }]),
      `component 2: The unit of "Dye" must be one of ${OFFERED_UNITS.join(", ")}, but got "mg/mL".`,
    );
  });

  test("the family rule holds across the file's components, in file order", () => {
    const file = fullFile();
    file.components[0].constituents = [{ name: "Hy-Soy", amount: 4, unit: MASS_UNIT }];
    file.components[1].constituents = [{ name: "Hy-Soy", amount: 10, unit: MOLAR_UNIT }];
    assertRefused(
      file,
      `component 2: Hy-Soy is in ${MASS_UNIT} in Media. Give it a unit of that kind (${unitsOf(familyOf(MASS_UNIT)).join(", ")}), or a different name.`,
    );
  });

  test('a constituent named " Dye" is refused, not trimmed, over the whole list before setConstituents', () => {
    const spacesMessage =
      'component 2: The constituent name " Dye" has spaces at the start or end. Remove them.';
    const file = fullFile();
    file.components[1].constituents = [{ name: " Dye", amount: 10, unit: MOLAR_UNIT }];
    assertRefused(file, spacesMessage);
    const laterSpaces = fullFile();
    laterSpaces.components[1].constituents = [null, { name: " Dye", amount: 10, unit: MOLAR_UNIT }];
    assertRefused(laterSpaces, spacesMessage);
    const nullFirst = fullFile();
    nullFirst.components[1].constituents = [null, { name: "Dye", amount: 10, unit: MOLAR_UNIT }];
    assertRefused(
      nullFirst,
      "component 2: Constituent 1 must be an object with a name, an amount and a unit, but got null.",
    );
  });

  // --- Version 5 files ---

  test("a version 5 stage without sourceMix gets the stage list's missing-setting message", () => {
    const file = fullFile();
    delete file.stages[1].settings.sourceMix;
    assertRefused(file, /stage 2: A stage's settings need .+, but are missing "sourceMix"\./);
  });

  test("a version 5 stage whose mix the stage list refuses gives its message", () => {
    const file = fullFile();
    file.stages[2].settings.destinationMix = { share: 0, times: 3, speed: 400 };
    assertRefused(file, /stage 3: The destination mix's share must be a number above 0 and at most 100/);
  });

  test("a version 14 stage whose settings hold an own __proto__ property is refused as an extra setting", () => {
    const text = JSON.stringify(asVersion14(fullFile())).replace(
      '"destinationMix":null}',
      '"destinationMix":null,"__proto__":{}}',
    );
    assert.notEqual(text.indexOf('"__proto__"'), -1);
    assert.throws(() => planFromText(text), /also got "__proto__"/);
  });

  test('mixing must match the technique: an older stage 2 with a sourceMix and sourceTechnique "Operation" is refused with old-settings\' message; with "OperationMix" it opens', () => {
    // An older file holds GP_v1's names; a technique that disagrees with its mix matches no mode.
    const file = asVersion14(fullFile());
    // Stage 2 uses the default mode, Medium, at its source.
    assert.equal(file.stages[1].settings.sourceTechnique, "Operation");
    assert.equal(file.stages[1].settings.sourceLiquidType, "Medium");
    file.stages[1].settings.sourceMix = exampleMix();
    assertRefused(
      file,
      /stage 2: The source's settings from an older version \(technique "Operation", liquid type "Medium", mixing\) match no pipetting mode for the source/,
    );
    file.stages[1].settings.sourceTechnique = "OperationMix";
    const opened = open(file);
    assert.deepEqual(opened.stageList.get("2").settings.sourceMix, exampleMix());
    assert.equal(opened.stageList.get("2").settings.sourceMode, DEFAULT_PIPETTING_MODE);
  });

  // --- Randomizations, and version 5 files ---

  // A plan with stages "2", "5" and "7" (stages 1 to 7 made, the others removed), each with tips of
  // its own; DEEP A1 and A2 holding Drug A and Drug B; a randomization "r1" before stage 5, run; and
  // a second, "r2", sitting before stage 7, not run. Saved, its stages are "2", "5", "7" and the
  // run's two stages, "8" and "9", which open as "1" to "5".
  function randomizingPlan() {
    let { plan } = emptyPlan();
    for (let added = 2; added <= 7; added += 1) {
      plan = addStageWithNewTips(plan, null).plan;
    }
    for (const id of ["1", "3", "4", "6"]) {
      plan = removeStage(plan, id);
    }
    plan = addComponent(plan, "Drug A", "#4e79a7");
    plan = addComponent(plan, "Drug B", "#e15759");
    plan = addToWells(plan, [deepWell("A1")], "Drug A", 500);
    plan = addToWells(plan, [deepWell("A2")], "Drug B", 500);
    plan = addRandomization(plan, "5", { seed: 37, volume: 10 }).plan;
    plan = setRandomization(plan, "r1", {
      sources: [
        { ...deepWell("A1"), replicates: 2, filler: false, sharesTips: false },
        { ...deepWell("A2"), replicates: null, filler: true, sharesTips: false },
      ],
      fill: ["B2", "B3", "B4", "B5"].map((well) => ({ labware: PLATE, well })),
    });
    plan = runRandomization(plan, "r1");
    return addRandomization(plan, "7", { seed: null, volume: null }).plan;
  }

  // A well on the first deep-well labware (a 96-well labware of another type than PLATE's).
  function deepWell(well) {
    return { labware: DEEP, well };
  }

  test("randomizations, saved and opened, are the same, their stage IDs following the renumbered stages", () => {
    const plan = randomizingPlan();
    assert.deepEqual(stageOrder(plan), ["2", "8", "9", "5", "7"]);
    const text = planToText(plan, SAVED_BY);
    assert.deepEqual(JSON.parse(text).randomizations, plan.randomizations);
    const opened = planFromText(text);
    assert.deepEqual(stageOrder(opened), ["1", "2", "3", "4", "5"]);
    const renumber = { 2: "1", 8: "2", 9: "3", 5: "4", 7: "5" };
    assert.deepEqual(
      opened.randomizations,
      plan.randomizations.map((randomization) => ({
        ...randomization,
        beforeId: randomization.beforeId === null ? null : renumber[randomization.beforeId],
        stages: randomization.stages.map((owned) => ({ ...owned, stage: renumber[owned.stage] })),
      })),
    );
    assert.equal(opened.randomizations[0].beforeId, "4");
    assert.equal(opened.randomizations[1].beforeId, "5");
  });

  // --- Version 8: several filler wells ---

  // A plan with one stage and, after it, a randomization whose filler is three troughs of the
  // reservoir, each holding Media two 10 µL transfers above the reservoir's dead volume, run:
  // troughs 3, 4 and 5 after DEEP A1 at 2 replicates, filling eight wells of PLATE, so the filler's
  // six wells are drawn two from each trough.
  function severalFillersPlan() {
    let { plan } = emptyPlan();
    plan = addComponent(plan, "Drug A", "#4e79a7");
    plan = addComponent(plan, "Media", "#59a14f");
    plan = addToWells(plan, [deepWell("A1")], "Drug A", 500);
    plan = addToWells(plan, [trough("3"), trough("4"), trough("5")], "Media", deadVolumeOf(RESERVOIR) + 20);
    // Last, so the run's stages come after stage 1 and keep their IDs when the file is opened.
    plan = addRandomization(plan, null, { seed: 37, volume: 10 }).plan;
    plan = setRandomization(plan, "r1", {
      sources: [
        { ...deepWell("A1"), replicates: 2, filler: false, sharesTips: false },
        ...["3", "4", "5"].map((well) => ({ ...trough(well), replicates: null, filler: true, sharesTips: false })),
      ],
      fill: ["B2", "B3", "B4", "B5", "B6", "B7", "B8", "B9"].map((well) => ({ labware: PLATE, well })),
    });
    return runRandomization(plan, "r1");
  }

  // `file` (a parsed plan file) with its version set to `version`: for a version before 13, its
  // randomizations without names (plan-file.md, "Version 13"); for a version before 12, its run
  // randomizations holding settings and tips (plan-file.md, "Version 12"); and for a version before
  // 11, without transferTables (plan-file.md, "Version 11").
  function asVersion(file, version) {
    if (version < 11) {
      return { ...asVersion10(file), version };
    }
    if (version < 12) {
      return asVersion11(file);
    }
    if (version < 13) {
      return asVersion12(file);
    }
    if (version < 14) {
      return asVersion13(file);
    }
    if (version < 15) {
      return asVersion14(file);
    }
    return version < 16 ? asVersion15(file) : { ...file, version };
  }

  test("a randomization with three filler wells, run, is saved (now as version 16) and opens as the same plan", () => {
    const plan = severalFillersPlan();
    const text = planToText(plan, SAVED_BY);
    assert.equal(JSON.parse(text).version, 16);
    const opened = planFromText(text);
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
    assert.deepEqual(opened.randomizations[0].sources, plan.randomizations[0].sources);
    const fillerStage = opened.randomizations[0].stages.find((owned) => owned.labware === RESERVOIR);
    assert.equal(opened.randomizations[0].stages.length, 2);
    const fillerSources = transfersIn(opened, fillerStage.stage).map((transfer) => transfer.source.well);
    assert.deepEqual(fillerSources, ["3", "3", "4", "4", "5", "5"]);
  });

  test("a version 7 file with two filler wells opens; one as saved before (one filler) opens as before", () => {
    const several = JSON.parse(planToText(severalFillersPlan(), SAVED_BY));
    assert.deepEqual(contentsOf(open(asVersion(asVersion8(several), 7))), contentsOf(severalFillersPlan()));
    const one = JSON.parse(planToText(randomizingPlan(), SAVED_BY));
    assert.deepEqual(contentsOf(open(asVersion(asVersion8(one), 7))), contentsOf(open(one)));
  });

  test("a filler stage entry naming a later filler well opens; two filler entries are refused", () => {
    const file = JSON.parse(planToText(severalFillersPlan(), SAVED_BY));
    const [randomization] = file.randomizations;
    const fillerIndex = randomization.stages.findIndex((owned) => owned.labware === RESERVOIR);
    const later = structuredClone(randomization);
    later.stages[fillerIndex].well = "4";
    assert.equal(open({ ...file, randomizations: [later] }).randomizations[0].stages[fillerIndex].well, "4");
    const twoFillers = structuredClone(randomization);
    twoFillers.sources[0] = { ...twoFillers.sources[0], replicates: null, filler: true, sharesTips: false };
    assertRefused(
      { ...file, randomizations: [twoFillers] },
      "randomizations: Randomization 1: its filler has two stages.",
    );
  });

  // --- Version 10: sources sharing tips ---

  // A plan with one stage and, after it, a randomization of DEEP A1, A2 and A3 (each at 2
  // replicates, holding Drug A, Drug B and Drug C) and the filler trough 3 (Media), with sources'
  // sharesTips from `shares`, filling PLATE's B2 to B9; run unless `run` is false. Last, so its
  // stages keep their IDs when the file is opened.
  function sharingPlan(shares = [false, true, true, false], { run = true } = {}) {
    let { plan } = emptyPlan();
    plan = addComponent(plan, "Drug A", "#4e79a7");
    plan = addComponent(plan, "Drug B", "#e15759");
    plan = addComponent(plan, "Drug C", "#f28e2b");
    plan = addComponent(plan, "Media", "#59a14f");
    plan = addToWells(plan, [deepWell("A1")], "Drug A", 500);
    plan = addToWells(plan, [deepWell("A2")], "Drug B", 500);
    plan = addToWells(plan, [deepWell("A3")], "Drug C", 500);
    plan = addToWells(plan, [trough("3")], "Media", deadVolumeOf(RESERVOIR) + 100);
    plan = addRandomization(plan, null, { seed: 37, volume: 10 }).plan;
    plan = setRandomization(plan, "r1", {
      sources: [
        ...["A1", "A2", "A3"].map((well, index) => ({
          ...deepWell(well),
          replicates: 2,
          filler: false,
          sharesTips: shares[index],
        })),
        { ...trough("3"), replicates: null, filler: true, sharesTips: shares[3] },
      ],
      fill: ["B2", "B3", "B4", "B5", "B6", "B7", "B8", "B9"].map((well) => ({ labware: PLATE, well })),
    });
    return run ? runRandomization(plan, "r1") : plan;
  }

  // The stages of a plan's tip groups, e.g. [["1"], ["2", "3", "4"], ["5"]].
  function tipGroupStages(plan) {
    return tipGroups(plan).map((group) => group.stages);
  }

  test("a run randomization with sources sharing tips is saved as version 16, sharesTips last, and opens as the same plan", () => {
    const plan = sharingPlan();
    const text = planToText(plan, SAVED_BY);
    const file = JSON.parse(text);
    assert.equal(file.version, 16);
    for (const entry of file.randomizations[0].sources) {
      assert.deepEqual(Object.keys(entry), ["labware", "well", "replicates", "filler", "sharesTips"]);
    }
    assert.deepEqual(file.randomizations[0].sources.map((entry) => entry.sharesTips), [false, true, true, false]);
    const opened = planFromText(text);
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
    assert.deepEqual(opened.randomizations, plan.randomizations);
    assert.deepEqual(tipGroupStages(opened), [["1"], ["2", "3", "4"], ["5"]]);
    assert.equal(isRandomizationOutOfDate(opened, "r1"), false);
  });

  test("a randomization that hasn't run keeps its sharing when saved and opened", () => {
    const plan = sharingPlan([false, true, false, false], { run: false });
    const opened = planFromText(planToText(plan, SAVED_BY));
    assert.deepEqual(opened.randomizations[0].sources.map((entry) => entry.sharesTips), [false, true, false, false]);
  });

  test("version 9 and version 6 files holding a run randomization open with every source on new tips, as before", () => {
    const file = JSON.parse(planToText(sharingPlan([false, false, false, false]), SAVED_BY));
    const expected = contentsOf(open(file));
    for (const older of [asVersion9(file), asVersion(asVersion8(file), 6)]) {
      if (older.version === 6) {
        older.components = older.components.map(({ name, color }) => ({ name, color }));
      }
      const opened = open(older);
      assert.deepEqual(opened.randomizations[0].sources.map((entry) => entry.sharesTips), [false, false, false, false]);
      assert.deepEqual(opened.randomizations[0].stages, open(file).randomizations[0].stages);
      assert.deepEqual(contentsOf(opened).tipChanges, expected.tipChanges, `version ${older.version}`);
    }
  });

  test("a version 9 source with sharesTips, and a version 10 source without it, are refused", () => {
    const file = asVersion10(JSON.parse(planToText(sharingPlan(), SAVED_BY)));
    const version9 = asVersion9(file);
    version9.randomizations[0].sources[1].sharesTips = false;
    assertRefused(version9, 'randomization 1, source 2, has "sharesTips", which a version 9 file\'s sources don\'t have.');
    delete file.randomizations[0].sources[1].sharesTips;
    assertRefused(file, 'randomization 1, source 2, is missing "sharesTips", which a version 10 file\'s sources have.');
  });

  test("a version 10 file whose first source shares tips is refused with setRandomizations' message", () => {
    const file = asVersion10(JSON.parse(planToText(sharingPlan(), SAVED_BY)));
    file.randomizations[0].sources[0].sharesTips = true;
    assertRefused(
      file,
      'randomizations: Randomization 1: Source 1 is the first source, so it starts on new tips: its "sharesTips" must be false. A randomization never shares tips with stages outside it.',
    );
  });

  test("a version 10 file whose randomization's first stage shares the stage before's tips is refused; one with sharing its stages don't follow opens, out of date", () => {
    const file = asVersion10(JSON.parse(planToText(sharingPlan(), SAVED_BY)));
    const joined = structuredClone(file);
    delete joined.tipChanges["2"];
    assertRefused(
      joined,
      'randomizations: Randomization 1: stage "2" shares tips with a stage outside the randomization. A randomization never shares tips with other stages.',
    );
    // Saved after A2 was set to share and before a run: its stages each on tips of their own.
    const unrun = asVersion10(JSON.parse(planToText(sharingPlan([false, false, false, false]), SAVED_BY)));
    unrun.randomizations[0].sources[1].sharesTips = true;
    const opened = open(unrun);
    assert.equal(opened.randomizations[0].sources[1].sharesTips, true);
    assert.equal(isRandomizationOutOfDate(opened, "r1"), true);
  });

  test("check 13's order: a stage that isn't the file's is reported before a missing sharesTips, which is reported before setRandomizations' checks", () => {
    const file = asVersion10(JSON.parse(planToText(sharingPlan(), SAVED_BY)));
    delete file.randomizations[0].sources[1].sharesTips;
    const badStage = structuredClone(file);
    badStage.randomizations[0].stages[0].stage = "9";
    assertRefused(badStage, 'randomization 1 names stage "9", which isn\'t one of the file\'s stages.');
    const badSeed = structuredClone(file);
    badSeed.randomizations[0].seed = -1;
    assertRefused(badSeed, 'randomization 1, source 2, is missing "sharesTips", which a version 10 file\'s sources have.');
  });

  test("a source that isn't an object is left to setRandomizations, in versions 9, 6 and 10", () => {
    const file = asVersion10(JSON.parse(planToText(sharingPlan([false, false, false, false]), SAVED_BY)));
    const notObject =
      'randomizations: Randomization 1: Source 2 must be an object with exactly "labware", "well", "replicates", "filler" and "sharesTips".';
    const version6 = asVersion(asVersion8(file), 6);
    version6.components = version6.components.map(({ name, color }) => ({ name, color }));
    for (const base of [asVersion9(file), version6, file]) {
      for (const value of [null, 5]) {
        const changed = structuredClone(base);
        changed.randomizations[0].sources[1] = value;
        assertRefused(changed, notObject);
      }
    }
    const notList = asVersion9(file);
    notList.randomizations[0].sources = {};
    assertRefused(notList, "randomizations: Randomization 1: A randomization's sources must be a list, but got an object.");
  });

  test("a version 5 file opens, with no randomizations", () => {
    const opened = open(version5File());
    assert.deepEqual(opened.randomizations, []);
    assert.deepEqual(contentsOf(opened), contentsOf(fullPlan()));
  });

  test("a version 5 file with randomizations is refused as having an extra property", () => {
    assertRefused(
      { ...version5File(), randomizations: [] },
      'it has "randomizations", which a plan file doesn\'t have.',
    );
  });

  test("a version 7 file without randomizations is refused as missing it", () => {
    const file = version8File();
    delete file.randomizations;
    assertRefused(file, 'it\'s missing "randomizations".');
  });

  test("a version 7 file whose randomizations is an object gets the wrong-kind message", () => {
    assertRefused({ ...version8File(), randomizations: {} }, '"randomizations" must be a list.');
  });

  test("a randomization naming a stage that isn't one of the file's is refused", () => {
    const file = JSON.parse(planToText(randomizingPlan(), SAVED_BY));
    assertRefused(
      { ...file, randomizations: [{ ...file.randomizations[0], beforeId: "1" }] },
      'randomization 1 names stage "1", which isn\'t one of the file\'s stages.',
    );
    const stages = [{ ...file.randomizations[0].stages[0], stage: "9" }, { ...file.randomizations[0].stages[1], stage: "4" }];
    assertRefused(
      { ...file, randomizations: [{ ...file.randomizations[0], stages }] },
      'randomization 1 names stage "4", which isn\'t one of the file\'s stages.',
    );
  });

  test("randomizations refused by setRandomizations give its message, after the renumbering", () => {
    const file = JSON.parse(planToText(randomizingPlan(), SAVED_BY));
    const [first, second] = file.randomizations;
    assertRefused(
      { ...file, randomizations: [{ ...first, stages: [first.stages[1], first.stages[0]] }, second] },
      "randomizations: Randomization 1: its stages must come one after another, in stage order.",
    );
    assertRefused(
      { ...file, randomizations: [first, { ...second, seed: 0 }] },
      "randomizations: Randomization 2: A randomization's seed must be a whole number from 1 to 999,999, or null, but got 0.",
    );
    // Stage "5" (opening as "5") with its tips, removed, so r2's place is inside a tip group.
    delete file.tipChanges["7"];
    assertRefused(file, /randomizations: Randomization 2: A randomization sits between tip groups/);
  });

  test("randomizations without the form to renumber get setRandomizations' message for it", () => {
    const file = JSON.parse(planToText(randomizingPlan(), SAVED_BY));
    const [first, second] = file.randomizations;
    assertRefused(
      { ...file, randomizations: [first, 5] },
      'randomizations: Randomization 2 must be an object with exactly "id", "name", "beforeId", "sources", "fill", "seed", "volume", "settings", "tipType", "probes" and "stages".',
    );
    assertRefused(
      { ...file, randomizations: [{ ...first, stages: 5 }, second] },
      'randomizations: Randomization 1: its stages must be a list of objects with exactly "labware", "well" and "stage".',
    );
    assertRefused(
      { ...file, randomizations: [first, { ...second, beforeId: 5 }] },
      /randomizations: Randomization 2: There's no stage 5 to add a randomization before\./,
    );
    for (const property of ["beforeId", "stages", "seed"]) {
      const missing = { ...second };
      delete missing[property];
      assertRefused(
        { ...file, randomizations: [first, missing] },
        'randomizations: Randomization 2 must be an object with exactly "id", "name", "beforeId", "sources", "fill", "seed", "volume", "settings", "tipType", "probes" and "stages".',
      );
    }
  });

  test("the randomizations are checked last: bad well labels and bad randomizations report the well labels", () => {
    const file = { ...fullFile(), wellLabels: { [PLATE]: { A1: "" } }, randomizations: [5] };
    assertRefused(file, /well labels: /);
  });

  // --- Version 4 files and well labels ---

  test("a version 4 file opens, with no well labels", () => {
    const opened = open(version4File());
    assert.deepEqual(opened.wellLabels, {});
    assert.deepEqual(contentsOf(opened), contentsOf(fullPlan()));
  });

  test("a version 4 file with wellLabels is refused as having an extra property", () => {
    assertRefused(
      { ...version4File(), wellLabels: {} },
      'it has "wellLabels", which a plan file doesn\'t have.',
    );
  });

  test("a version 7 file without wellLabels is refused as missing it", () => {
    const file = version8File();
    delete file.wellLabels;
    assertRefused(file, 'it\'s missing "wellLabels".');
  });

  test("a version 7 file whose wellLabels is a list gets the wrong-kind message", () => {
    assertRefused({ ...version8File(), wellLabels: [] }, '"wellLabels" must be an object.');
  });

  test("well labels are strict: a label with spaces at its ends, a blank label, a labware with {}, or a well not on the grid is refused with setWellLabels's message, not tidied", () => {
    const cases = [
      [{ [PLATE]: { A1: " Cond 1" } }, `well labels: The label for ${PLATE} A1, " Cond 1", has spaces at the start or end. Remove them.`],
      [{ [PLATE]: { A1: "" } }, `well labels: The label for ${PLATE} A1 is blank. A well without a label is left out of the well labels.`],
      [{ [PLATE]: {} }, `well labels: The well labels for ${PLATE} are empty. A labware without labeled wells is left out of the well labels.`],
      [{ [PLATE]: { Z99: "Cond 1" } }, `well labels: "Z99" isn't a well on ${PLATE}. Its wells are A1 to H12.`],
    ];
    for (const [wellLabels, problem] of cases) {
      assertRefused({ ...fullFile(), wellLabels }, problem);
    }
  });

  test("the well labels are checked last: a bad experiment name and bad well labels report the name", () => {
    const file = { ...fullFile(), experimentName: "Exp 36", wellLabels: { [PLATE]: { A1: "" } } };
    assertRefused(file, /the experiment name: /);
  });

  test("saving an opened version 4 file writes version 16, with no well labels", () => {
    const file = JSON.parse(planToText(open(version4File()), SAVED_BY));
    assert.equal(file.version, 16);
    assert.deepEqual(file.wellLabels, {});
  });

  // --- Version 3 files ---

  test("a version 3 file opens, each stage with sourceMix and destinationMix null", () => {
    const opened = open(version3File());
    for (const stage of opened.stageList.listStages()) {
      assert.equal(stage.settings.sourceMix, null, stage.id);
      assert.equal(stage.settings.destinationMix, null, stage.id);
    }
    assert.deepEqual(contentsOf(opened), contentsOf(fullPlan()));
  });

  test("a version 3 file whose stage has a sourceMix gets the stage-mix message", () => {
    const file = version3File();
    file.stages[1].settings.sourceMix = exampleMix();
    assertRefused(file, 'stage 2\'s settings have "sourceMix", which a version 3 file\'s stages don\'t have.');
  });

  test("a version 3 stage holding both mixes, even null, is refused, naming sourceMix", () => {
    const file = version3File();
    file.stages[0].settings = { ...file.stages[0].settings, destinationMix: null, sourceMix: null };
    assertRefused(file, 'stage 1\'s settings have "sourceMix", which a version 3 file\'s stages don\'t have.');
  });

  test("a version 3 stage with only a destinationMix is refused, naming destinationMix", () => {
    const file = version3File();
    file.stages[2].settings.destinationMix = exampleMix();
    assertRefused(file, 'stage 3\'s settings have "destinationMix", which a version 3 file\'s stages don\'t have.');
  });

  test("a version 3 stage's name is checked before its mixes", () => {
    const file = version3File();
    file.stages[1].name = "";
    file.stages[1].settings.sourceMix = exampleMix();
    assertRefused(file, /stage 2: The stage name is blank\./);
  });

  test("saving an opened version 3 file writes version 12, with the stages' mixes null", () => {
    const file = JSON.parse(planToText(open(version3File()), SAVED_BY));
    assert.equal(file.version, PLAN_FILE_VERSION);
    for (const stage of file.stages) {
      assert.equal(stage.settings.sourceMix, null, stage.id);
      assert.equal(stage.settings.destinationMix, null, stage.id);
    }
  });

  // --- Version 2 files ---

  test("a version 2 file opens: each tip change gets every probe its stages used, and the stages' settings have no probes", () => {
    const opened = open(version2File());
    assert.deepEqual(opened.tipChanges, {
      [START]: { tipType: TIP_TYPES[0], probes: [1, 2, 3, 4] },
      3: { tipType: TIP_TYPES.at(-1), probes: [1] },
    });
    for (const stage of opened.stageList.listStages()) {
      assert.equal(Object.hasOwn(stage.settings, "probes"), false, stage.id);
    }
    assert.deepEqual(contentsOf(opened), contentsOf(fullPlan()));
  });

  test("a version 2 file's tip change gets the probes of its stages only, in stage order", () => {
    // Stage 1 uses [5], stage 2 uses [2, 3], stage 3 (with its own tip change) uses [8, 1].
    const file = version2File();
    file.stages[0].settings.probes = [5];
    file.stages[1].settings.probes = [2, 3];
    file.stages[2].settings.probes = [8, 1];
    const opened = open(file);
    assert.deepEqual(opened.tipChanges[START].probes, [2, 3, 5]);
    assert.deepEqual(opened.tipChanges["3"].probes, [1, 8]);
  });

  test("a version 2 stage without probes is refused as missing them", () => {
    const file = version2File();
    delete file.stages[1].settings.probes;
    assertRefused(file, 'stage 2\'s settings are missing "probes", which a version 2 file\'s stages have.');
  });

  test("a version 2 stage with bad probes is refused with setTipProbes's message", () => {
    const file = version2File();
    file.stages[1].settings.probes = [3, 1, 3];
    assertRefused(file, "stage 2: Probe 3 is listed more than once. List each probe once.");
    file.stages[1].settings.probes = [9];
    assertRefused(file, "stage 2: Probe numbers must be whole numbers from 1 to 8, but got 9.");
  });

  test("a version 2 tip change with probes is refused as not having exactly its properties", () => {
    const file = version2File();
    file.tipChanges.start = { tipType: TIP_TYPES[0], probes: [1] };
    assertRefused(file, 'the tip change at "start" must be an object with exactly "tipType".');
  });

  test("a version 2 file opens with no mixing", () => {
    for (const stage of open(version2File()).stageList.listStages()) {
      assert.equal(stage.settings.sourceMix, null, stage.id);
      assert.equal(stage.settings.destinationMix, null, stage.id);
    }
  });

  test("a version 2 stage's probes are checked before its mixes", () => {
    const file = version2File();
    delete file.stages[1].settings.probes;
    file.stages[1].settings.sourceMix = exampleMix();
    assertRefused(file, 'stage 2\'s settings are missing "probes", which a version 2 file\'s stages have.');
  });

  test("a version 2 stage with a mix gets the stage-mix message, naming version 2", () => {
    const file = version2File();
    file.stages[0].settings.destinationMix = exampleMix();
    assertRefused(file, 'stage 1\'s settings have "destinationMix", which a version 2 file\'s stages don\'t have.');
  });

  test("a version 3 to 6 tip change without probes is refused as not having exactly its properties", () => {
    for (const file of [version3File(), version4File(), version5File(), fullFile()]) {
      file.tipChanges.start = { tipType: TIP_TYPES[0] };
      assertRefused(file, 'the tip change at "start" must be an object with exactly "tipType" and "probes".');
    }
  });

  test("a version 3 to 6 stage with probes is refused by the stage list as an extra setting", () => {
    for (const file of [version3File(), version4File(), version5File(), fullFile()]) {
      file.stages[0].settings.probes = [1, 2];
      assertRefused(file, /stage 1: A stage's settings can only have .+, but also got "probes"\./);
    }
  });

  // --- Version 1 files ---

  test('a version 1 file opens, with an experiment name of "", probes as for version 2, and no mixing', () => {
    const opened = open(version1File());
    assert.equal(opened.experimentName, "");
    for (const stage of opened.stageList.listStages()) {
      assert.equal(stage.settings.sourceMix, null, stage.id);
      assert.equal(stage.settings.destinationMix, null, stage.id);
    }
    const { experimentName, ...rest } = contentsOf(opened);
    const { experimentName: ignored, ...expected } = contentsOf(fullPlan());
    assert.deepEqual(rest, expected);
    assert.deepEqual(opened.tipChanges[START].probes, [1, 2, 3, 4]);
  });

  test("a version 1 stage without probes is refused, naming version 1", () => {
    const file = version1File();
    delete file.stages[0].settings.probes;
    assertRefused(file, 'stage 1\'s settings are missing "probes", which a version 1 file\'s stages have.');
  });

  test("a version 1 stage holding a mix is refused, naming version 1", () => {
    const file = version1File();
    file.stages[0].settings.destinationMix = null;
    assertRefused(
      file,
      'stage 1\'s settings have "destinationMix", which a version 1 file\'s stages don\'t have.',
    );
  });

  test("a version 1 file with experimentName is refused as having an extra property", () => {
    assertRefused(
      { ...version1File(), experimentName: "Exp36" },
      'it has "experimentName", which a plan file doesn\'t have.',
    );
  });

  test("a version 2 file without experimentName is refused as missing it", () => {
    const file = version2File();
    delete file.experimentName;
    assertRefused(file, 'it\'s missing "experimentName".');
  });

  // --- The experiment name ---

  test('a file with "Exp 36", " Exp36" or 5 as its experiment name is refused, not tidied', () => {
    assertRefused(
      { ...fullFile(), experimentName: "Exp 36" },
      /the experiment name: The experiment name can't contain " " \(a space\)\./,
    );
    assertRefused(
      { ...fullFile(), experimentName: " Exp36" },
      /the experiment name: The experiment name can't contain " " \(a space\)\./,
    );
    assertRefused(
      { ...fullFile(), experimentName: 5 },
      'the experiment name: The experiment name must be text, like "Exp36", but got 5.',
    );
  });

  test("the experiment name is checked after the labels: bad labels and a bad name report the labels", () => {
    const file = { ...fullFile(), experimentName: "Exp 36", labwareLabels: { [PLATE]: "" } };
    assertRefused(file, /labels: The label for .+ is blank\./);
  });

  // --- Refusing: the file as a whole ---

  test("text that isn't JSON, or JSON that isn't an object, isn't a plan file", () => {
    for (const text of ["{ not JSON", "[]", "null", "5"]) {
      assert.throws(() => planFromText(text), {
        message: `${CANT_OPEN}it isn't a plan file: its contents aren't the JSON a plan file holds.`,
      });
    }
  });

  test("a file with another format isn't a transfer plan", () => {
    assertRefused({ ...fullFile(), format: "something else" }, "it isn't a transfer plan saved by this tool.");
  });

  test("a version above this one was saved by a newer version of the tools", () => {
    assertRefused(
      { ...fullFile(), version: 17 },
      "it was saved by a newer version of the tools (plan format 17). Open it with that version or a later one.",
    );
  });

  test("any other version isn't one this tool knows", () => {
    for (const [version, shown] of [[0, "0"], ["2", '"2"'], [1.5, "1.5"]]) {
      assertRefused(
        { ...fullFile(), version },
        `its plan format version, ${shown}, isn't one this tool knows.`,
      );
    }
  });

  test("savedBy isn't checked: a file without it, or with 5, opens", () => {
    const withoutSavedBy = fullFile();
    delete withoutSavedBy.savedBy;
    assert.deepEqual(contentsOf(open(withoutSavedBy)), contentsOf(fullPlan()));
    assert.deepEqual(contentsOf(open({ ...fullFile(), savedBy: 5 })), contentsOf(fullPlan()));
  });

  test("missing properties are all listed, in the file's order", () => {
    const file = fullFile();
    delete file.stages;
    assertRefused(file, 'it\'s missing "stages".');
    delete file.components;
    assertRefused(file, 'it\'s missing "components", "stages".');
  });

  test("extra properties are all listed, in the order they appear", () => {
    assertRefused({ ...fullFile(), notes: "x" }, 'it has "notes", which a plan file doesn\'t have.');
    assertRefused(
      { ...fullFile(), notes: "x", author: "y" },
      'it has "notes", "author", which a plan file doesn\'t have.',
    );
  });

  test("a property of the wrong kind is refused", () => {
    assertRefused({ ...fullFile(), stages: {} }, '"stages" must be a list.');
    assertRefused({ ...fullFile(), tipChanges: [] }, '"tipChanges" must be an object.');
  });

  test("checks run in order: a bad version and a missing property report the version", () => {
    const file = { ...fullFile(), version: 0 };
    delete file.stages;
    assertRefused(file, "its plan format version, 0, isn't one this tool knows.");
  });

  // --- Refusing: components ---

  test("a component that isn't an object with exactly a name, a color and constituents is refused", () => {
    for (const component of [
      null,
      { name: "Water" },
      { name: "Water", color: "#76b7b2" },
      { name: "Water", color: "#76b7b2", constituents: [], notes: "" },
    ]) {
      const file = version8File();
      file.components[1] = component;
      assertRefused(
        file,
        'component 2 must be an object with exactly "name", "color" and "constituents".',
      );
    }
  });

  test('a component named " Media" is refused, not trimmed', () => {
    const file = fullFile();
    file.components[0].name = " Media";
    assertRefused(
      file,
      'component 1: The component name " Media" has spaces at the start or end. Remove them.',
    );
  });

  test("a component addComponent refuses gives its message", () => {
    const file = fullFile();
    file.components[1].color = file.components[0].color;
    assertRefused(file, "component 2: Media already has that color. Choose a different one.");
  });

  // --- Refusing: stages ---

  test("a file with no stages is refused", () => {
    assertRefused({ ...fullFile(), stages: [] }, "it has no stages; a plan always has at least one.");
  });

  test("a stage that isn't an object with exactly an ID, a name and settings is refused", () => {
    const file = fullFile();
    delete file.stages[0].settings;
    assertRefused(file, 'stage 1 must be an object with exactly "id", "name" and "settings".');
  });

  test("a stage ID that isn't a name is refused", () => {
    const file = fullFile();
    file.stages[0].id = 1;
    assertRefused(file, "stage 1: The stage ID must be text, but got 1.");
  });

  test('a stage with the ID "start" is refused', () => {
    const file = fullFile();
    file.stages[1].id = "start";
    assertRefused(file, 'stage 2 has the ID "start", which is kept for the tips at the start of the run.');
  });

  test("two stages with one ID are refused", () => {
    const file = fullFile();
    file.stages[2].id = "2";
    assertRefused(file, 'stages 2 and 3 both have the ID "2".');
  });

  test("a stage name or settings the stage list refuses give its message", () => {
    const named = fullFile();
    named.stages[1].name = "";
    assertRefused(named, /stage 2: The stage name is blank\./);
    const set = fullFile();
    set.stages[2].settings.sourceMode = "";
    assertRefused(set, /stage 3: The source mode is blank\./);
    const notAnObject = fullFile();
    notAnObject.stages[2].settings = null;
    assertRefused(notAnObject, /stage 3: A stage's settings must be an object with /);
  });

  test("a version 2 stage's name is checked before its probes", () => {
    const file = version2File();
    file.stages[1].name = "";
    delete file.stages[1].settings.probes;
    assertRefused(file, /stage 2: The stage name is blank\./);
  });

  // --- Refusing: transfers ---

  test("a transfer the operation list refuses gives its message", () => {
    const file = fullFile();
    file.operations[0].volume = -5;
    assertRefused(
      file,
      "transfer 1: The volume must be a number of microliters, 0 or more, like 50, but got -5.",
    );
  });

  test("a transfer that breaks the stage rule gives the operation list's message", () => {
    const file = fullFile();
    // Plate A1 is a destination in stage "1", so it can't be a source there.
    file.operations.splice(2, 0, {
      ...transferTo("1", "B1"),
      source: { labware: PLATE, well: "A1" },
    });
    assertRefused(file, /transfer 3: This transfer's source, /);
  });

  test("a file whose third transfer names labware not on the deck names transfer 3", () => {
    const file = fullFile();
    file.operations[2].destination.labware = "Bench";
    assertRefused(file, /transfer 3: There's no labware "Bench" on the deck\./);
  });

  test("a transfer whose stage isn't in the file is refused", () => {
    const file = fullFile();
    file.operations[2].stage = "9";
    assertRefused(file, 'transfer 3 is in stage "9", which isn\'t one of the file\'s stages.');
  });

  test('a file with transfers in stages "1", "3", "1" is refused, not reordered', () => {
    const file = fullFile();
    file.operations = [transferTo("1", "A1"), transferTo("3", "A2"), transferTo("1", "A3")];
    assertRefused(
      file,
      'stage "1"\'s transfers aren\'t together: transfer 2 is in stage "3", between transfers of stage "1".',
    );
  });

  test("a file whose transfers come in a later stage, then an earlier one, is refused", () => {
    const file = fullFile();
    file.operations = [transferTo("3", "A1"), transferTo("1", "A2")];
    assertRefused(
      file,
      'transfer 2 is in stage "1", which comes before stage "3" in the stages, but after transfers of stage "3".',
    );
  });

  // --- Refusing: starting contents ---

  test("starting contents refused as a whole give contents-tracking's message, before any entry's checks", () => {
    const file = fullFile();
    // Entry 1 also holds a component not in the file, which the entry's own checks would refuse.
    file.startingContents[0].components.Ink = 5;
    file.startingContents.push({ ...file.startingContents[1] });
    assertRefused(file, new RegExp(`starting contents: ${RESERVOIR} 2 is in the starting contents twice`));
  });

  test("a starting-contents well not on the deck gives the deck's message", () => {
    const file = fullFile();
    file.startingContents[1].well = "13";
    assertRefused(file, /starting contents, entry 2: "13" isn't a well on /);
  });

  test("a component in the starting contents that isn't in components is refused", () => {
    const file = fullFile();
    file.startingContents[1].components = { Ink: 5 };
    assertRefused(
      file,
      'starting contents, entry 2, holds "Ink", which isn\'t one of the file\'s components.',
    );
  });

  test("a starting-contents volume of 0 is refused", () => {
    const file = fullFile();
    file.startingContents[1].components.Dye = 0;
    assertRefused(file, 'starting contents, entry 2, has 0 µL of "Dye"; a well lists only what it holds.');
  });

  test("a starting-contents entry holding nothing is refused", () => {
    const file = fullFile();
    file.startingContents[1].components = {};
    assertRefused(file, "starting contents, entry 2, holds nothing; a well that holds nothing is left out.");
  });

  // --- Refusing: tip changes ---

  test("a file without tips at the start is refused", () => {
    const file = fullFile();
    delete file.tipChanges.start;
    assertRefused(file, "it has no tips at the start of the run.");
  });

  test("a tip change before a stage that isn't in the file is refused", () => {
    const file = fullFile();
    file.tipChanges["9"] = { tipType: TIP_TYPES[0], probes: [1] };
    assertRefused(file, 'a tip change is before stage "9", which isn\'t one of the file\'s stages.');
  });

  test("a tip change keyed by the first stage is refused", () => {
    const file = fullFile();
    file.tipChanges["1"] = { tipType: TIP_TYPES[0], probes: [1] };
    assertRefused(
      file,
      'a tip change is before stage "1", the first stage, which always starts with the tips at "start".',
    );
  });

  test("a tip change that isn't an object with exactly a tip type and probes is refused", () => {
    for (const tipChange of [null, { tipType: TIP_TYPES[0], probes: [1], notes: "" }]) {
      const file = fullFile();
      file.tipChanges.start = tipChange;
      assertRefused(file, 'the tip change at "start" must be an object with exactly "tipType" and "probes".');
    }
  });

  test("a tip type not in TIP_TYPES is refused", () => {
    const file = fullFile();
    file.tipChanges["3"].tipType = "BC50";
    const known = TIP_TYPES.map((tipType) => `"${tipType}"`).join(", ");
    assertRefused(file, `the tip change at "3" loads "BC50", which isn't one of ${known}.`);
  });

  test("a tip change's probes setTipProbes refuses give its message, after the tip change's place", () => {
    const file = fullFile();
    file.tipChanges["3"].probes = [9];
    assertRefused(file, 'the tip change at "3": Probe numbers must be whole numbers from 1 to 8, but got 9.');
    file.tipChanges["3"].probes = [];
    assertRefused(
      file,
      'the tip change at "3": The probes must be a list of probe numbers from 1 to 8, like [1, 2, 3, 4], but got a list.',
    );
  });

  test("a tip change's probes are stored smallest first", () => {
    const file = fullFile();
    file.tipChanges["3"].probes = [4, 2];
    assert.deepEqual(open(file).tipChanges["3"].probes, [2, 4]);
  });

  // --- Labels ---

  test("two labware with one label are refused", () => {
    const file = fullFile();
    file.labwareLabels = { [PLATE]: "Drug plate", [OTHER_PLATE]: "Drug plate" };
    assertRefused(
      file,
      `labels: ${PLATE} and ${OTHER_PLATE} would both show as "Drug plate". Give each labware a different label.`,
    );
  });

  test("labels the tool can write open, judged as a whole", () => {
    for (const labels of [
      { [PLATE]: OTHER_PLATE, [OTHER_PLATE]: "D1" },
      { [PLATE]: OTHER_PLATE, [OTHER_PLATE]: PLATE },
    ]) {
      assert.deepEqual(open({ ...fullFile(), labwareLabels: labels }).labwareLabels, labels);
    }
  });

  test("a label with spaces at its ends, a blank one, or its own labware's name is refused, not tidied", () => {
    for (const [label, problem] of [
      [" Assay plate", /labels: The label for .+, " Assay plate", has spaces at the start or end\./],
      ["", /labels: The label for .+ is blank\./],
      [PLATE, /labels: The label for .+ is its own name\./],
    ]) {
      assertRefused({ ...fullFile(), labwareLabels: { [PLATE]: label } }, problem);
    }
  });

  // --- Version 11: transfer tables ---

  // A plan with a transfer table: components Media and Drug A; Media in troughs 1 (3,000 µL) and 2
  // (10,000 µL), Drug A in DEEP A1; PLATE A1 to A3 labeled "Control" and B1 to B3 "A low"; the
  // table's cells with spaces kept; Media drawing from trough 1 then 2, Drug A from DEEP A1; its
  // Media stage on a mode other than the default at the source, with the last tip type on 8 probes.
  // Gives { plan, id }.
  function transferTablePlan() {
    let { plan } = emptyPlan();
    plan = addComponent(plan, "Media", "#4e79a7");
    plan = addComponent(plan, "Drug A", "#e15759");
    plan = addToWells(plan, [trough("1")], "Media", 3000);
    plan = addToWells(plan, [trough("2")], "Media", 10000);
    plan = addToWells(plan, [{ labware: DEEP, well: "A1" }], "Drug A", 1000);
    for (const well of ["A1", "A2", "A3"]) {
      plan = setWellLabel(plan, { labware: PLATE, well }, "Control");
    }
    for (const well of ["B1", "B2", "B3"]) {
      plan = setWellLabel(plan, { labware: PLATE, well }, "A low");
    }
    const table = [[" Dest Well Label ", "Media", "Drug A"], ["Control ", "190", ""], ["A low", " 190", "2"]];
    const sources = { Media: [trough("1"), trough("2")], "Drug A": [{ labware: DEEP, well: "A1" }] };
    const added = addTransferTable(plan, { table, sources }, null);
    plan = added.plan;
    const media = transferTableAt(plan, added.id).stages[0].stage;
    const otherMode = modesFor("source").find((mode) => mode.name !== DEFAULT_PIPETTING_MODE);
    plan = changeStageSettings(plan, media, { ...defaultSettings(), ...modeSettings("source", otherMode.name) });
    plan = setTipType(plan, media, TIP_TYPES.at(-1));
    plan = setTipProbes(plan, media, probesFor(8));
    return { plan, id: added.id };
  }

  test("a plan with a transfer table is saved as version 16, transferTables just before mixingBoxes, and opens as the same plan", () => {
    const { plan, id } = transferTablePlan();
    const text = planToText(plan, SAVED_BY);
    const file = JSON.parse(text);
    assert.equal(file.version, 16);
    assert.deepEqual(Object.keys(file).slice(-2), ["transferTables", "mixingBoxes"]);
    assert.deepEqual(Object.keys(file.transferTables[0]), ["id", "table", "sources", "stages"]);
    const opened = planFromText(text);
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
    const table = transferTableAt(opened, id);
    assert.deepEqual(table.table[0], [" Dest Well Label ", "Media", "Drug A"]);
    assert.deepEqual(table.sources.Media, [trough("1"), trough("2")]);
    assert.equal(isTransferTableOutOfDate(opened, id), false);
  });

  // --- Label-named transfer table columns (plan-file.md, "Version 12", item 24) ---

  // The transfer table plan (transferTablePlan) with DEEP A4 holding Media and Drug A, labeled
  // "Premix", and a second transfer table with a "Premix" column drawing from it into "A low":
  // { plan, id } (the second table's ID).
  function premixTablePlan() {
    let { plan } = transferTablePlan();
    const premix = { labware: DEEP, well: "A4" };
    plan = addToWells(plan, [premix], "Media", 500);
    plan = addToWells(plan, [premix], "Drug A", 50);
    plan = setWellLabel(plan, premix, "Premix");
    const table = [["Label", "Premix"], ["A low", "20"]];
    const added = addTransferTable(plan, { table, sources: { Premix: [premix] } }, null);
    return { plan: added.plan, id: added.id };
  }

  test("a version 11 and a version 12 file with a label-named column open, its transfer table up to date", () => {
    const { plan, id } = premixTablePlan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    assert.equal(file.version, 16);
    assert.deepEqual(Object.keys(file.transferTables[1].sources), ["Premix"]);
    for (const version of [file, asVersion12(file), asVersion11(file)]) {
      const opened = open(version);
      assert.deepEqual(contentsOf(opened), contentsOf(plan));
      assert.deepEqual(transferTableAt(opened, id).table[0], ["Label", "Premix"]);
      assert.deepEqual(transferTableAt(opened, id).stages.map((owned) => owned.component), ["Premix"]);
      assert.equal(isTransferTableOutOfDate(opened, id), false);
    }
  });

  test("a version 12 file saved before label-named columns (component columns only) opens unchanged and up to date", () => {
    const { plan, id } = transferTablePlan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    const opened = open(structuredClone(file));
    assert.deepEqual(JSON.parse(planToText(opened, SAVED_BY)), file);
    assert.deepEqual(transferTableAt(opened, id).sources, transferTableAt(plan, id).sources);
    assert.equal(isTransferTableOutOfDate(opened, id), false);
  });

  test("a transfer table's stages are renumbered when a file opens", () => {
    const { plan, id } = transferTablePlan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    const oldIds = file.stages.map((stage) => stage.id);
    const renamed = new Map(oldIds.map((stageId, index) => [stageId, `s${index + 1}`]));
    file.stages = file.stages.map((stage) => ({ ...stage, id: renamed.get(stage.id) }));
    file.operations = file.operations.map((operation) => ({ ...operation, stage: renamed.get(operation.stage) }));
    file.tipChanges = Object.fromEntries(
      Object.entries(file.tipChanges).map(([key, value]) => [key === START ? START : renamed.get(key), value]),
    );
    file.transferTables[0].stages = file.transferTables[0].stages.map((owned) => ({ ...owned, stage: renamed.get(owned.stage) }));
    const opened = open(file);
    assert.deepEqual(transferTableAt(opened, id).stages, transferTableAt(plan, id).stages);
    assert.equal(tipGroups(opened).find((group) => group.stages.includes(transferTableAt(opened, id).stages[0].stage)).tipType, TIP_TYPES.at(-1));
  });

  test("a plan with a transfer table out of date, saved and opened, is still out of date", () => {
    const { plan, id } = transferTablePlan();
    const relabeled = setWellLabel(plan, { labware: PLATE, well: "A1" }, "");
    assert.equal(isTransferTableOutOfDate(relabeled, id), true);
    assert.equal(isTransferTableOutOfDate(planFromText(planToText(relabeled, SAVED_BY)), id), true);
  });

  test("a version 10 file opens with no transfer tables; one with transferTables, and a version 11 file without it, are refused", () => {
    const opened = open(asVersion10(fullFile()));
    assert.deepEqual(opened.transferTables, []);
    assertRefused({ ...asVersion13(fullFile()), version: 10 }, 'it has "transferTables", which a plan file doesn\'t have.');
    const { transferTables, ...without } = fullFile();
    assertRefused(without, 'it\'s missing "transferTables".');
    assertRefused({ ...fullFile(), transferTables: {} }, '"transferTables" must be a list.');
  });

  test("a version 11 file's transfer tables are refused when they name a stage not in the file, or setTransferTables refuses them", () => {
    const { plan } = transferTablePlan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    const missing = structuredClone(file);
    missing.transferTables[0].stages[0].stage = "9";
    assertRefused(missing, 'transfer table 1 names stage "9", which isn\'t one of the file\'s stages.');
    const [media, drug] = file.transferTables[0].stages.map((owned) => owned.stage);
    const sharing = structuredClone(file);
    delete sharing.tipChanges[drug];
    assertRefused(
      sharing,
      `transfer tables: Transfer table 1: stage "${drug}" shares tips with another stage. Every stage of a transfer table starts on new tips.`,
    );
    const misnamed = structuredClone(file);
    misnamed.stages.find((stage) => stage.id === media).name = "Wash";
    assertRefused(misnamed, `transfer tables: Transfer table 1: stage "${media}" must be named “Media”, after its component.`);
    const notObject = structuredClone(file);
    notObject.transferTables[0] = 5;
    assertRefused(notObject, 'transfer tables: Transfer table 1 must be an object with exactly "id", "table", "sources" and "stages".');
  });

  test("a version 11 file whose transfer table's stage is also a randomization's is refused, naming renumbered IDs", () => {
    let { plan } = transferTablePlan();
    plan = addStageWithNewTips(plan, null).plan;
    const { plan: withR, id: rId } = addRandomization(plan, null, { seed: 3, volume: 10 });
    plan = setRandomization(withR, rId, {
      sources: [{ labware: DEEP, well: "A1", replicates: 1, filler: false, sharesTips: false }],
      fill: [{ labware: PLATE, well: "H1" }],
    });
    plan = runRandomization(plan, rId);
    const file = JSON.parse(planToText(plan, SAVED_BY));
    const owned = file.randomizations[0].stages[0].stage;
    file.transferTables.push({ id: "t2", table: [["L", "Drug A"], ["Control", "1"]], sources: {}, stages: [{ component: "Drug A", stage: owned }] });
    const newId = String(file.stages.findIndex((stage) => stage.id === owned) + 1);
    assertRefused(file, `transfer tables: Stage "${newId}" belongs to transfer table 2 and randomization 1.`);
  });

  test("check 14.1's order: a transfer table's exact properties come before its stages' form", () => {
    const { plan } = transferTablePlan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    const both = structuredClone(file);
    both.transferTables[0].extra = 1;
    both.transferTables[0].stages = 5;
    assertRefused(both, 'transfer tables: Transfer table 1 must be an object with exactly "id", "table", "sources" and "stages".');
    const stagesOnly = structuredClone(file);
    stagesOnly.transferTables[0].stages = 5;
    assertRefused(
      stagesOnly,
      'transfer tables: Transfer table 1: its stages must be a non-empty list of objects with exactly "component" and "stage".',
    );
  });

  // --- Version 12: a randomization's settings on its stages ---

  // A plan with one stage and, after it, a randomization of DEEP A1 and A2 (2 replicates each, on
  // new tips) filling PLATE's B2 to B5, run; then A1's stage set to aspirate with another mode than
  // the default, on the last tip type: { plan, a1, a2 }. Last, so its stages keep their IDs.
  function settingsOnStagesPlan() {
    let { plan } = emptyPlan();
    plan = addComponent(plan, "Drug A", "#4e79a7");
    plan = addComponent(plan, "Drug B", "#e15759");
    plan = addToWells(plan, [{ labware: DEEP, well: "A1" }], "Drug A", 500);
    plan = addToWells(plan, [{ labware: DEEP, well: "A2" }], "Drug B", 500);
    plan = addRandomization(plan, null, { seed: 37, volume: 10 }).plan;
    plan = setRandomization(plan, "r1", {
      sources: ["A1", "A2"].map((well) => ({ labware: DEEP, well, replicates: 2, filler: false, sharesTips: false })),
      fill: ["B2", "B3", "B4", "B5"].map((well) => ({ labware: PLATE, well })),
    });
    plan = runRandomization(plan, "r1");
    const [a1, a2] = plan.randomizations[0].stages.map((owned) => owned.stage);
    plan = changeStageSettings(plan, a1, otherSourceSettings());
    plan = setTipType(plan, a1, TIP_TYPES.at(-1));
    return { plan, a1, a2 };
  }

  // The default settings with the source using the first source mode that isn't the default.
  function otherSourceSettings() {
    const otherMode = modesFor("source").find((mode) => mode.name !== DEFAULT_PIPETTING_MODE);
    return { ...defaultSettings(), ...modeSettings("source", otherMode.name) };
  }

  // The message setRandomization gives for first-run `changes` (settings, tipType and probes) on a
  // new randomization: the message step 4a gives after "randomizations: Randomization N: ".
  function firstRunMessage(changes) {
    const { plan, id } = addRandomization(emptyPlan().plan, null);
    try {
      setRandomization(plan, id, changes);
    } catch (error) {
      return error.message;
    }
    throw new Error(`setRandomization accepted ${JSON.stringify(changes)}`);
  }

  // A parsed version 12 file of settingsOnStagesPlan as a version 11 file whose run randomization
  // holds `values` (any of settings, tipType and probes) over the first stage's; settings given are
  // written in GP_v1's form (toGpV1Settings), as a version 11 file held them.
  function version11With(values) {
    const file = asVersion11(JSON.parse(planToText(settingsOnStagesPlan().plan, SAVED_BY)));
    const older = Object.hasOwn(values, "settings") ? { ...values, settings: toGpV1Settings(values.settings) } : values;
    Object.assign(file.randomizations[0], older);
    return file;
  }

  test("a run randomization is saved as version 16 with null settings, tip type and probes, and opens as the same plan", () => {
    const { plan, a1, a2 } = settingsOnStagesPlan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    assert.equal(file.version, 16);
    const [randomization] = file.randomizations;
    assert.deepEqual([randomization.settings, randomization.tipType, randomization.probes], [null, null, null]);
    const opened = planFromText(planToText(plan, SAVED_BY));
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
    assert.deepEqual(opened.stageList.get(a1).settings, otherSourceSettings());
    assert.equal(tipGroups(opened).find((group) => group.stages.includes(a1)).tipType, TIP_TYPES.at(-1));
    assert.deepEqual(opened.stageList.get(a2).settings, plan.stageList.get(a2).settings);
    assert.equal(isRandomizationOutOfDate(opened, "r1"), false);
    // One that hasn't run is written with its three, and opens with them.
    const notRun = addRandomization(plan, null).plan;
    const notRunFile = JSON.parse(planToText(notRun, SAVED_BY));
    assert.deepEqual(notRunFile.randomizations[1].settings, notRun.randomizations[1].settings);
    assert.deepEqual(planFromText(planToText(notRun, SAVED_BY)).randomizations[1], notRun.randomizations[1]);
  });

  test("a version 11 file's run randomization opens with its settings dropped and its stages' own kept; a mix step's settings are still refused", () => {
    const fast = { ...defaultSettings(), ...modeSettings("source", modesFor("source").at(-1).name) };
    const file = version11With({ settings: fast, tipType: TIP_TYPES[0], probes: [1, 2] });
    file.stages = file.stages.map((stage) => ({ ...stage, settings: toGpV1Settings(defaultSettings()) }));
    const opened = open(file);
    const [randomization] = opened.randomizations;
    assert.deepEqual([randomization.settings, randomization.tipType, randomization.probes], [null, null, null]);
    for (const { stage } of randomization.stages) {
      assert.deepEqual(opened.stageList.get(stage).settings, defaultSettings());
    }
    assert.equal(isRandomizationOutOfDate(opened, "r1"), false);
    const mixStep = {
      sourceMode: null,
      destinationMode: null,
      mixType: DEFAULT_MIX_STEP_TYPE,
      sourceMix: null,
      destinationMix: { ...DEFAULT_MIX },
    };
    assertRefused(
      version11With({ settings: mixStep }),
      `randomizations: Randomization 1: ${firstRunMessage({ settings: mixStep })}`,
    );
    // A version 6 file's run randomization opens the same way.
    const version6 = {
      ...asVersion(JSON.parse(planToText(settingsOnStagesPlan().plan, SAVED_BY)), 6),
    };
    version6.components = version6.components.map(({ name, color }) => ({ name, color }));
    version6.randomizations = version6.randomizations.map((entry) => ({
      ...entry,
      sources: entry.sources.map(({ sharesTips, ...rest }) => rest),
    }));
    const opened6 = open(version6);
    assert.equal(opened6.randomizations[0].settings, null);
    assert.deepEqual(opened6.stageList.get(opened6.randomizations[0].stages[0].stage).settings, otherSourceSettings());
  });

  test("step 4a's checks: each invalid first-run value of a version 11 run randomization is refused with its message", () => {
    const cases = [
      { settings: { ...defaultSettings(), speed: 3 } },
      { tipType: "BC50" },
      { probes: [9] },
    ];
    for (const values of cases) {
      assertRefused(version11With(values), `randomizations: Randomization 1: ${firstRunMessage(values)}`);
    }
    assertRefused(version11With({ probes: [2, 1] }), "randomizations: Randomization 1: its probes must be listed smallest first.");
    // Missing, or not an object: the form message.
    const formMessage =
      'randomizations: Randomization 1 must be an object with exactly "id", "beforeId", "sources", "fill", "seed", "volume", "settings", "tipType", "probes" and "stages".';
    const lacking = version11With({});
    delete lacking.randomizations[0].tipType;
    assertRefused(lacking, formMessage);
    assertRefused({ ...version11With({}), randomizations: [5] }, formMessage);
    // A version 10 file's valid settings are dropped the same way.
    const version10 = asVersion(JSON.parse(planToText(settingsOnStagesPlan().plan, SAVED_BY)), 10);
    assert.notEqual(version10.randomizations[0].settings, null);
    assert.equal(open(version10).randomizations[0].settings, null);
  });

  test("a version 12 file breaking the rule is refused with setRandomizations' message", () => {
    const file = JSON.parse(planToText(settingsOnStagesPlan().plan, SAVED_BY));
    assertRefused(
      { ...file, randomizations: [{ ...file.randomizations[0], settings: defaultSettings() }] },
      'randomizations: Randomization 1 has stages, so its "settings", "tipType" and "probes" must be null: its stages hold them.',
    );
    const notRun = JSON.parse(planToText(addRandomization(settingsOnStagesPlan().plan, null).plan, SAVED_BY));
    notRun.randomizations[1].tipType = null;
    assertRefused(
      notRun,
      `randomizations: Randomization 2 hasn't run, so it needs "settings", "tipType" and "probes" for its first run.`,
    );
  });

  // --- Version 13: randomization names (2026-11-08) ---

  // randomizingPlan with its run randomization, r1, renamed HySoy_dose; r2, not run, keeps the name
  // it was added with, Randomization2.
  function namedPlan() {
    return renameRandomization(randomizingPlan(), "r1", "HySoy_dose");
  }

  // The names of `plan`'s randomizations, in order.
  function namesOf(plan) {
    return plan.randomizations.map((randomization) => randomization.name);
  }

  test("named randomizations, one run and one not, are saved as version 16, each name after its ID, and open as the same plan", () => {
    const plan = namedPlan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    assert.equal(file.version, 16);
    for (const randomization of file.randomizations) {
      assert.deepEqual(Object.keys(randomization).slice(0, 3), ["id", "name", "beforeId"]);
    }
    assert.deepEqual(file.randomizations.map((randomization) => randomization.name), ["HySoy_dose", "Randomization2"]);
    const opened = open(file);
    assert.deepEqual(namesOf(opened), ["HySoy_dose", "Randomization2"]);
    // Its stages open renumbered (as for any plan), so the opened plan is compared with itself
    // saved and opened again, and its randomizations with the saved ones but for stage IDs.
    const saved = planToText(opened, SAVED_BY);
    assert.deepEqual(contentsOf(planFromText(saved)), contentsOf(opened));
    const withoutStages = ({ stages, beforeId, ...rest }) => rest;
    assert.deepEqual(opened.randomizations.map(withoutStages), plan.randomizations.map(withoutStages));
  });

  test("version 12 and version 6 files open with their randomizations named Randomization1, 2, 3 in the file's order", () => {
    let plan = addRandomization(namedPlan(), null).plan;
    plan = renameRandomization(plan, "r2", "Zeta");
    plan = renameRandomization(plan, "r3", "Alpha");
    const file = JSON.parse(planToText(plan, SAVED_BY));
    const version6 = asVersion(asVersion8(file), 6);
    version6.components = version6.components.map(({ name, color }) => ({ name, color }));
    for (const older of [asVersion12(file), version6]) {
      const opened = open(older);
      assert.deepEqual(namesOf(opened), ["Randomization1", "Randomization2", "Randomization3"], `version ${older.version}`);
      assert.deepEqual(Object.keys(opened.randomizations[0]).slice(0, 2), ["id", "name"]);
    }
  });

  test("a version 12 randomization with a name, and a version 13 one without, are refused naming their version's properties", () => {
    const file = JSON.parse(planToText(namedPlan(), SAVED_BY));
    const version12 = asVersion12(file);
    version12.randomizations[0].name = "HySoy_dose";
    assertRefused(
      version12,
      'randomizations: Randomization 1 must be an object with exactly "id", "beforeId", "sources", "fill", "seed", "volume", "settings", "tipType", "probes" and "stages".',
    );
    delete file.randomizations[0].name;
    assertRefused(
      file,
      'randomizations: Randomization 1 must be an object with exactly "id", "name", "beforeId", "sources", "fill", "seed", "volume", "settings", "tipType", "probes" and "stages".',
    );
  });

  test("a version 13 file with a name breaking the rule, or two randomizations named alike, is refused with setRandomizations' messages", () => {
    const file = JSON.parse(planToText(namedPlan(), SAVED_BY));
    const spaced = structuredClone(file);
    spaced.randomizations[1].name = "AA levels";
    assertRefused(
      spaced,
      `randomizations: Randomization 2: A randomization's name can't contain " " (a space). Use only letters, digits, hyphens (-) and underscores (_), e.g. "HySoy_dose".`,
    );
    const alike = structuredClone(file);
    alike.randomizations[1].name = "HySoy_dose";
    assertRefused(alike, 'randomizations: Randomizations 1 and 2 are both named "HySoy_dose".');
  });

  // --- Version 14: mixing boxes (plan-file.md, "Version 14") ---

  // fullPlan() with two mixing boxes added at the end, a stage between them: a "sameContents" box
  // of PLATE A2 (50 µL of Media) and A4 (empty), two mix steps ("4" and "5") on the last tip type on
  // 8 probes; stage "6" on new tips; then a "freshTip" box of PLATE A3, C3 and E3, three mix steps
  // ("7" to "9") on the first tip type on 4 probes. Stage IDs are in stage order, so they keep their
  // IDs when the file is opened. Gives { plan, sameId, freshId }.
  function mixingBoxesPlan() {
    let plan = fullPlan();
    const same = addMixingBox(
      plan,
      { way: "sameContents", wells: ["A2", "A4"].map((well) => ({ labware: PLATE, well })), tipType: TIP_TYPES.at(-1), probes: probesFor(8) },
      null,
    );
    plan = addStageWithNewTips(same.plan, null).plan;
    const fresh = addMixingBox(
      plan,
      { way: "freshTip", wells: ["A3", "C3", "E3"].map((well) => ({ labware: PLATE, well })), tipType: TIP_TYPES[0], probes: probesFor(4) },
      null,
    );
    return { plan: fresh.plan, sameId: same.id, freshId: fresh.id };
  }

  test("a plan with two mixing boxes is saved as version 16, mixingBoxes last, and opens as the same plan, not out of date", () => {
    const { plan, sameId, freshId } = mixingBoxesPlan();
    assert.deepEqual(stageOrder(plan), ["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    const text = planToText(plan, SAVED_BY);
    const file = JSON.parse(text);
    assert.equal(file.version, 16);
    assert.equal(Object.keys(file).at(-1), "mixingBoxes");
    for (const mixingBox of file.mixingBoxes) {
      assert.deepEqual(Object.keys(mixingBox), ["id", "way", "stages"]);
    }
    assert.deepEqual(file.mixingBoxes, [
      { id: sameId, way: "sameContents", stages: ["4", "5"] },
      { id: freshId, way: "freshTip", stages: ["7", "8", "9"] },
    ]);
    const opened = planFromText(text);
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
    assert.deepEqual(mixingBoxDraft(opened, sameId), mixingBoxDraft(plan, sameId));
    assert.deepEqual(mixingBoxDraft(opened, freshId), mixingBoxDraft(plan, freshId));
    assert.equal(isMixingBoxOutOfDate(opened, sameId), false);
    assert.equal(isMixingBoxOutOfDate(opened, freshId), false);
  });

  test("a plan with a mixing box out of date, saved and opened, is still out of date", () => {
    const { plan, sameId } = mixingBoxesPlan();
    // A4 given A2's contents at Start: the two would now share a mix step.
    const changed = addToWells(plan, [{ labware: PLATE, well: "A4" }], "Media", 50);
    assert.equal(isMixingBoxOutOfDate(changed, sameId), true);
    assert.equal(isMixingBoxOutOfDate(planFromText(planToText(changed, SAVED_BY)), sameId), true);
  });

  test("a mixing box saved with another mix opens out of date, and Update gives it the default mix step settings", () => {
    const { plan, sameId } = mixingBoxesPlan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    const share = DEFAULT_MIX.share + 10 <= 100 ? DEFAULT_MIX.share + 10 : DEFAULT_MIX.share - 10;
    for (const stage of file.stages.filter((entry) => ["4", "5"].includes(entry.id))) {
      stage.settings.destinationMix = { ...DEFAULT_MIX, share };
    }
    const opened = open(file);
    assert.equal(isMixingBoxOutOfDate(opened, sameId), true);
    const updated = updateMixingBox(opened, sameId, mixingBoxDraft(opened, sameId));
    for (const stage of updated.mixingBoxes.find((mixingBox) => mixingBox.id === sameId).stages) {
      assert.deepEqual(updated.stageList.get(stage).settings.destinationMix, DEFAULT_MIX);
    }
    assert.equal(isMixingBoxOutOfDate(updated, sameId), false);
  });

  test("a version 13 file opens with no mixing boxes; one with mixingBoxes, and a version 14 file without it, are refused", () => {
    assert.deepEqual(open(asVersion13(fullFile())).mixingBoxes, []);
    assertRefused({ ...fullFile(), version: 13 }, 'it has "mixingBoxes", which a plan file doesn\'t have.');
    const { mixingBoxes, ...without } = fullFile();
    assertRefused(without, 'it\'s missing "mixingBoxes".');
    assertRefused({ ...fullFile(), mixingBoxes: {} }, '"mixingBoxes" must be a list.');
  });

  test("versions 14, 15 and 16 are read", () => {
    assert.doesNotThrow(() => open(asVersion14(fullFile())));
    assert.doesNotThrow(() => open(asVersion15(fullFile())));
    assert.doesNotThrow(() => open(fullFile()));
  });

  test("a version 14 file's mixing boxes are refused when they name a stage not in the file, or setMixingBoxes refuses them", () => {
    const { plan } = mixingBoxesPlan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    const missing = structuredClone(file);
    missing.mixingBoxes[0].stages[0] = "99";
    assertRefused(missing, 'mixing box 1 names stage "99", which isn\'t one of the file\'s stages.');
    const noWells = structuredClone(file);
    noWells.operations = noWells.operations.filter((operation) => operation.stage !== "5");
    assertRefused(noWells, 'mixing boxes: Mixing box 1: stage "5" mixes no wells.');
    const misnamed = structuredClone(file);
    misnamed.stages.find((stage) => stage.id === "4").name = "Mix 2 of 2";
    assertRefused(misnamed, 'mixing boxes: Mixing box 1: stage "4" must be named “Mix 1 of 2”, by its place.');
    const sharing = structuredClone(file);
    delete sharing.tipChanges["5"];
    assertRefused(
      sharing,
      'mixing boxes: Mixing box 1: stage "5" shares tips with another stage. Every mix step of a mixing box starts on new tips.',
    );
    const otherTips = structuredClone(file);
    otherTips.tipChanges["5"] = { tipType: TIP_TYPES[0], probes: probesFor(4) };
    assertRefused(
      otherTips,
      `mixing boxes: Mixing box 1: its mix steps must all load the same tips, but stage "5" loads ${TIP_TYPES[0]} on 4 probes and stage "4" ${TIP_TYPES.at(-1)} on 8.`,
    );
  });

  test("check 15.1's order: an extra property is reported before stages that aren't a list; bad stages alone get the stages message", () => {
    const { plan } = mixingBoxesPlan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    const both = structuredClone(file);
    both.mixingBoxes[0].extra = 1;
    both.mixingBoxes[0].stages = "4";
    assertRefused(both, 'mixing boxes: Mixing box 1 must be an object with exactly "id", "way" and "stages".');
    const stagesOnly = structuredClone(file);
    stagesOnly.mixingBoxes[0].stages = "4";
    assertRefused(stagesOnly, "mixing boxes: Mixing box 1: its stages must be a non-empty list of stage IDs.");
  });

  test("a version 13 file whose mix steps are named Mix 1 of 2 and Mix 2 of 2, each on new tips, opens with no mixing box", () => {
    const { plan } = mixingBoxesPlan();
    const opened = open(asVersion13(JSON.parse(planToText(plan, SAVED_BY))));
    assert.deepEqual(opened.mixingBoxes, []);
    assert.equal(opened.stageList.get("4").name, "Mix 1 of 2");
    assert.ok(isMixStep(opened, "4") && isMixStep(opened, "5"));
  });

  test("every earlier check holds in version 16: a file with shared tips, a transfer table and a mixing box opens; each older check still refuses", () => {
    // sharingPlan with A1 on new tips and A2 sharing them, a transfer table and a mixing box, at the end.
    let plan = sharingPlan([false, true, false, false]);
    plan = setWellLabel(plan, { labware: PLATE, well: "H1" }, "Top");
    const table = addTransferTable(plan, { table: [["Label", "Media"], ["Top", "10"]], sources: { Media: [trough("3")] } }, null);
    plan = table.plan;
    const box = addMixingBox(
      plan,
      { way: "sameContents", wells: ["B2", "B3"].map((well) => ({ labware: PLATE, well })), tipType: TIP_TYPES[0], probes: probesFor(4) },
      null,
    );
    plan = box.plan;
    const file = JSON.parse(planToText(plan, SAVED_BY));
    const opened = open(structuredClone(file));
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
    assert.deepEqual(tipGroupStages(opened), tipGroupStages(plan));
    assert.equal(isRandomizationOutOfDate(opened, "r1"), false);
    assert.equal(isTransferTableOutOfDate(opened, table.id), false);
    assert.equal(isMixingBoxOutOfDate(opened, box.id), false);
    const noShares = structuredClone(file);
    delete noShares.randomizations[0].sources[1].sharesTips;
    assertRefused(noShares, 'randomization 1, source 2, is missing "sharesTips", which a version 16 file\'s sources have.');
    const noName = structuredClone(file);
    delete noName.randomizations[0].name;
    assertRefused(
      noName,
      'randomizations: Randomization 1 must be an object with exactly "id", "name", "beforeId", "sources", "fill", "seed", "volume", "settings", "tipType", "probes" and "stages".',
    );
    const noWellLabels = structuredClone(file);
    delete noWellLabels.wellLabels;
    assertRefused(noWellLabels, 'it\'s missing "wellLabels".');
    const noOsmolality = structuredClone(file);
    delete noOsmolality.components[0].osmolality;
    assertRefused(noOsmolality, 'component 1 must be an object with exactly "name", "color", "constituents" and "osmolality".');
    const noProbes = structuredClone(file);
    delete noProbes.tipChanges.start.probes;
    assertRefused(noProbes, 'the tip change at "start" must be an object with exactly "tipType" and "probes".');
    const tableStage = structuredClone(file);
    tableStage.transferTables[0].stages[0].stage = "99";
    assertRefused(tableStage, 'transfer table 1 names stage "99", which isn\'t one of the file\'s stages.');
  });

  // --- Version 16: stages store choices (2026-12-28, option C, item 36) ---

  // The stage list's five settings, in its order (stage-list.md).
  const FIVE_SETTINGS = ["sourceMode", "destinationMode", "mixType", "sourceMix", "destinationMix"];

  // A destination-only mode with a pair (Non-Contact today), the mode whose source mixes before it,
  // and a type of mix without a mix (a T type), each found in config/ by property.
  const PAIRED_MODE = PIPETTING_MODES.find((mode) => mode.pairedSource !== null && mode.pairedMixingSource !== null);
  const T_TYPE = MIX_STEP_TYPES.find((type) => !type.usesMix);

  // A plan with four stages: "1" mixing its sources in the Slow mode (exampleMix()) and dispensing in
  // Non-Contact, "2" Fast at both ends, "3" a Standard mix step and "4" a T type mix step, each mixing
  // a well.
  function gpV2Plan() {
    let { plan } = emptyPlan();
    plan = changeStageSettings(plan, "1", {
      ...defaultSettings(),
      ...modeSettings("source", "Slow"),
      ...modeSettings("destination", PAIRED_MODE.name),
      sourceMix: exampleMix(),
    });
    plan = addStage(plan, null).plan;
    plan = changeStageSettings(plan, "2", {
      ...defaultSettings(),
      ...modeSettings("source", "Fast"),
      ...modeSettings("destination", "Fast"),
    });
    plan = addMixStep(plan, null).plan;
    plan = addMixStep(plan, null).plan;
    return setMixStepType(plan, "4", T_TYPE.name);
  }

  test("version 16: a Slow-mixing and Non-Contact stage, a Fast stage, a Standard and a T type mix step are saved with the five settings in order, and open as the same plan", () => {
    const plan = gpV2Plan();
    const file = JSON.parse(planToText(plan, SAVED_BY));
    assert.equal(file.version, 16);
    for (const stage of file.stages) {
      assert.deepEqual(Object.keys(stage.settings), FIVE_SETTINGS);
    }
    assert.deepEqual(file.stages[3].settings, {
      sourceMode: null,
      destinationMode: null,
      mixType: T_TYPE.name,
      sourceMix: null,
      destinationMix: null,
    });
    assert.deepEqual(contentsOf(open(file)), contentsOf(plan));
  });

  test("version 16: a version 14 file with GP_v1's names opens with each end the mode it stood for, and saves as version 16", () => {
    const { plan } = (() => {
      // GP_v1 had no T types, so the plan's T step is left out.
      const full = gpV2Plan();
      return { plan: removeStage(full, "4") };
    })();
    const file = asVersion14(JSON.parse(planToText(plan, SAVED_BY)));
    assert.deepEqual(
      file.stages.map(({ settings }) => [settings.sourceTechnique, settings.sourceLiquidType, settings.destinationTechnique, settings.destinationLiquidType]),
      [
        ["OperationMix", "Slow", "NonContact", "Medium"],
        ["Operation", "Fast", "Operation", "Fast"],
        ["MixOnly2", "Medium", "MixOnly2", "Medium"],
      ],
    );
    const opened = open(file);
    // The settings of the opened plan's stage `id`.
    const settingsOf = (id) => opened.stageList.get(id).settings;
    assert.deepEqual([modeOf("source", settingsOf("1")), modeOf("destination", settingsOf("1"))], ["Slow", "Non-Contact"]);
    assert.deepEqual(settingsOf("1").sourceMix, exampleMix());
    assert.deepEqual([modeOf("source", settingsOf("2")), modeOf("destination", settingsOf("2"))], ["Fast", "Fast"]);
    assert.equal(isMixStep(opened, "3"), true);
    const gpV1Type = GP_V1_NAMES.find((pair) => Object.hasOwn(pair, "mixType")).mixType;
    assert.equal(settingsOf("3").mixType, gpV1Type);
    assert.deepEqual(contentsOf(opened), contentsOf(plan));
    assert.equal(planToText(opened, SAVED_BY), planToText(plan, SAVED_BY));
  });

  test("version 16: version 15 files as #161's build wrote them (the pair at the source, T3 with a mix) and as #160's (each mode's own technique, the former Transfer_Above_v1) open with the same modes", () => {
    const plan = gpV2Plan();
    const current = JSON.parse(planToText(plan, SAVED_BY));
    // #161's form: the pair at a Non-Contact stage's source, a T step with a destination mix.
    const as161 = asVersion15(current);
    as161.stages[3].settings.destinationMix = exampleMix();
    assert.equal(as161.stages[0].settings.sourceTechnique, PAIRED_MODE.pairedMixingSource);
    assert.deepEqual(contentsOf(open(as161)), contentsOf(plan));
    // #160's form: each end its own mode's technique, Non-Contact's under its former name.
    const as160 = asVersion15(current);
    const slow = PIPETTING_MODES.find((mode) => mode.name === "Slow");
    const [formerName] = Object.entries(FORMER_TECHNIQUES).find(([, now]) => now === PAIRED_MODE.technique) ?? [];
    as160.stages[0].settings.sourceTechnique = slow.mixingTechnique;
    if (formerName !== undefined) {
      as160.stages[0].settings.destinationTechnique = formerName;
    }
    as160.stages.splice(3, 1);
    const without4 = removeStage(plan, "4");
    assert.deepEqual(contentsOf(open(as160)), contentsOf(without4));
  });

  test("version 16: a stage matching nothing is refused, naming it (version 14 stand-in names, a version 15 speed no mode has, a version 9 randomization)", () => {
    const file14 = asVersion14(fullFile());
    Object.assign(file14.stages[1].settings, { sourceTechnique: "Aspirate_Slow", sourceLiquidType: "Cells" });
    assertRefused(
      file14,
      /stage 2: The source's settings from an older version \(technique "Aspirate_Slow", liquid type "Cells", not mixing\) match no pipetting mode for the source/,
    );
    const file15 = asVersion15(fullFile());
    const largest = Math.max(...modesFor("source").map((mode) => mode.speed));
    file15.stages[0].settings.sourceAspirateSpeed = largest + 1;
    assertRefused(file15, /stage 1: The source's settings from an older version/);
    const version9 = asVersion9(JSON.parse(planToText(randomizingPlan(), SAVED_BY)));
    const notRun = version9.randomizations.findIndex((randomization) => randomization.stages.length === 0);
    Object.assign(version9.randomizations[notRun].settings, { sourceTechnique: "Aspirate_Slow", sourceLiquidType: "Cells" });
    assertRefused(version9, new RegExp(`randomization ${notRun + 1}'s settings: The source's settings from an older version`));
  });

  test("version 16: version 16 settings in the eight of version 15 are refused as missing the new settings; a mode not in config/ with changeStageSettings' message; a version 16 file opens unchanged", () => {
    const eight = fullFile();
    eight.stages[0].settings = asVersion15(fullFile()).stages[0].settings;
    assertRefused(eight, /stage 1: A stage's settings need .+, but are missing "sourceMode", "destinationMode", "mixType"\./);
    const unknown = fullFile();
    unknown.stages[0].settings.sourceMode = "Fastest";
    assertRefused(unknown, /stage 1: "Fastest" isn't a pipetting mode for the source\./);
    assert.deepEqual(contentsOf(open(fullFile())), contentsOf(fullPlan()));
  });

  test("version 16: a version 14 stage holding sourceAspirateSpeed, and a version 9 randomization's settings holding destinationDispenseSpeed, are refused", () => {
    const file = asVersion14(fullFile());
    file.stages[1].settings = { ...file.stages[1].settings, sourceAspirateSpeed: 150 };
    assertRefused(file, 'stage 2\'s settings have "sourceAspirateSpeed", which a version 14 file\'s stages don\'t have.');
    const version9 = asVersion9(JSON.parse(planToText(randomizingPlan(), SAVED_BY)));
    const notRun = version9.randomizations.findIndex((randomization) => randomization.stages.length === 0);
    version9.randomizations[notRun].settings = { ...version9.randomizations[notRun].settings, destinationDispenseSpeed: 150 };
    assertRefused(
      version9,
      `randomization ${notRun + 1}'s settings have "destinationDispenseSpeed", which a version 9 file's randomizations don't have.`,
    );
  });

  test("version 16: a version 13 randomization not yet run, with Operation and Medium at both ends, opens with the Medium mode's settings", () => {
    const plan = randomizingPlan();
    const file = asVersion13(JSON.parse(planToText(plan, SAVED_BY)));
    const notRun = file.randomizations.findIndex((randomization) => randomization.stages.length === 0);
    Object.assign(file.randomizations[notRun].settings, {
      sourceTechnique: "Operation",
      sourceLiquidType: "Medium",
      destinationTechnique: "Operation",
      destinationLiquidType: "Medium",
      sourceMix: null,
      destinationMix: null,
    });
    const opened = open(file);
    assert.deepEqual(opened.randomizations[notRun].settings, {
      ...modeSettings("source", "Medium"),
      ...modeSettings("destination", "Medium"),
      mixType: null,
      sourceMix: null,
      destinationMix: null,
    });
  });

  test("version 16: a version 9 run randomization's settings are translated, checked and dropped; its stages are translated", () => {
    const { plan } = settingsOnStagesPlan();
    const file = asVersion9(JSON.parse(planToText(plan, SAVED_BY)));
    const run = file.randomizations.find((randomization) => randomization.stages.length > 0);
    assert.equal(run.settings.sourceAspirateSpeed, undefined);
    const opened = open(file);
    assert.equal(opened.randomizations[0].settings, null);
    assert.deepEqual(
      stageOrder(opened).map((id) => opened.stageList.get(id).settings),
      stageOrder(plan).map((id) => plan.stageList.get(id).settings),
    );
  });

  test("version 16: the shared-tips plan (version 9) opens with every stage's ends the Medium mode, and saves as version 16", () => {
    const text = readFileSync(new URL("../../../tests/fixtures/shared-tips/randomized-plan-v9.json", import.meta.url), "utf8");
    const opened = planFromText(text);
    for (const id of stageOrder(opened)) {
      const { settings } = opened.stageList.get(id);
      assert.deepEqual([modeOf("source", settings), modeOf("destination", settings)], ["Medium", "Medium"], id);
    }
    assert.equal(JSON.parse(planToText(opened, SAVED_BY)).version, 16);
  });

  test("version 16: translation comes after the older steps: a version 2 Operation and Slow opens as Slow, not mixing; a version 1 OperationMix without a mix is refused with old-settings' message", () => {
    const version2 = version2File();
    version2.stages[0].settings.sourceLiquidType = "Slow";
    assert.equal(version2.stages[0].settings.sourceTechnique, "Operation");
    const { settings } = open(version2).stageList.get("1");
    assert.equal(modeOf("source", settings), "Slow");
    assert.equal(settings.sourceMix, null);
    assert.deepEqual(settings, { ...settings, ...modeSettings("source", "Slow") });
    const version1 = version1File();
    assert.deepEqual([version1.stages[0].settings.sourceTechnique, version1.stages[0].settings.sourceLiquidType], ["Operation", "Medium"]);
    version1.stages[0].settings.sourceTechnique = "OperationMix";
    assertRefused(
      version1,
      /stage 1: The source's settings from an older version \(technique "OperationMix", liquid type "Medium", not mixing\)/,
    );
  });

  test("version 16: a damaged version 5 file keeps its message: a stage without sourceMix is refused as missing it", () => {
    const file = version5File();
    delete file.stages[1].settings.sourceMix;
    assertRefused(file, /stage 2: A stage's settings need .+, but are missing "sourceMix"\./);
  });

  test("version 16: a version 14 stage holding \"__proto__\": {} is refused as an extra setting naming __proto__", () => {
    const file = asVersion14(fullFile());
    const text = JSON.stringify(file).replace('"sourceMix":', '"__proto__":{},"sourceMix":');
    assert.throws(() => planFromText(text), /also got "__proto__"/);
  });
});
