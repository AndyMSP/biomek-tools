// transfer-designer.js — the transfer designer's rules: what a plan is, and every edit that can be
// made to one, each checked so that a plan is always valid.
//
// A plan holds the components (each with its constituents, ADR 0013, and osmolality, ADR 0016), the starting contents, the operation list, the stage list, the stage
// order (a list of stage IDs; ADR 0011), the tip changes, the labware labels, the well labels, the
// randomizations (each owning the stages it made; ADR 0012), the transfer tables (each a pasted
// table of amounts owning one stage per component; ADR 0019), the mixing boxes (each owning the mix
// steps it made from a set of wells and a way to mix; ADR 0025) and the experiment name. A stage is a
// transfer stage or a mix step, which only mixes its wells, each a transfer from the well into
// itself. A plan is never changed after it's made: every edit returns a new plan that shares every
// part the edit didn't change, so the plan history can keep many plans cheaply. The page shows a
// plan and passes on what the user does; every rule about what that means lives here, so it can be
// tested in Node.
// It builds on the shared modules (operation-list, stage-list, contents-tracking, mix-volumes, deck)
// and doesn't repeat what they do.
// Specification: transfer-designer.md.

import { PIPETTING_MODES, DEFAULT_PIPETTING_MODE, FORMER_TECHNIQUES } from "../../../config/pipetting-modes.js";
import { TIP_TYPES, DEFAULT_PROBE_COUNT } from "../../../config/tip-types.js";
import {
  DEFAULT_MIX as CONFIGURED_DEFAULT_MIX,
  MIX_STEP_MODE,
  MIX_STEP_TYPES,
  MIX_STEP_VOLUME,
  MIX_VOLUME_TOLERANCE,
} from "../../../config/mixing.js";
import { describeValue } from "../../shared/error-messages/error-messages.js";
import {
  isObject,
  listNames,
  checkName,
  findMissingProperties,
  findExtraProperties,
} from "../../shared/input-checks/input-checks.js";
import { OperationList } from "../../shared/operation-list/operation-list.js";
import { StageList } from "../../shared/stage-list/stage-list.js";
// NEGLIGIBLE_MICROLITERS, contents tracking's allowance for arithmetic leftovers ("Tiny amounts"),
// is used the same way here: added to a filler well's usable volume before counting its whole
// transfers, so exactly n transfers' worth gives n (section 3, "The filler's shares"), and to the
// largest volume a mixing box's mix step may hold ("About the same volume").
import {
  replay,
  NEGLIGIBLE_MICROLITERS,
} from "../../shared/contents-tracking/contents-tracking.js";
import { mixVolumes } from "../../shared/mix-volumes/mix-volumes.js";
import { labwareNames, gridOf, checkWell, growthAreaOf } from "../../shared/deck/deck.js";
import { START, tipGroups } from "../../shared/tip-groups/tip-groups.js";
import { checkExperimentName, checkNameRule } from "../../shared/file-writer/file-writer.js";
import {
  assignPool,
  findPoolProblems,
  spareWellCount,
  MAX_SEED,
} from "../../shared/random-pool/random-pool.js";
import {
  checkConstituents,
  familyOf,
  unitsOf,
  wellConcentrations,
  isCellFamily,
  seedingDensity,
} from "../../shared/concentrations/concentrations.js";
import { checkOsmolality, wellOsmolality } from "../../shared/osmolality/osmolality.js";
import { CONCENTRATION_UNITS, UNIT_SPELLINGS } from "../../../config/concentration-units.js";

// START and tipGroups live in the tip-groups shared module, which the file writer uses too. They're
// re-exported (passed on under the same names) so the page and plan-file.js can keep importing them
// from here (transfer-designer.md, section 4; tip-groups.md).
export { START, tipGroups };

// The mix an end gets when a tool switches its mixing on, from config/mixing.js, e.g.
// { share: 90, times: 3, speed: 400 }. Re-exported, frozen, so a tool takes all the transfer
// designer's configuration from here and can't change the default by accident
// (transfer-designer.md, "Mixing"). A copy is frozen, leaving the config file's own object as it is.
export const DEFAULT_MIX = Object.freeze({ ...CONFIGURED_DEFAULT_MIX });

// What a new stage is called. Not numbered: a number stopped matching the stage's place once a
// stage was inserted before it (Andy, 2026-10-25).
export const NEW_STAGE_NAME = "New stage";

// What a new mix step is called (transfer-designer.md, "Mix steps").
export const NEW_MIX_STEP_NAME = "New mix step";

// The two kinds of stage addStageOfKind adds: each one's name, whether a stage's settings are of
// that kind, and the settings when there's none of that kind to copy. They're functions declared
// below, which JavaScript makes available before this line runs.
const TRANSFER_STAGE_KIND = {
  name: NEW_STAGE_NAME,
  isOfKind: (settings) => !isMixStepSettings(settings),
  defaults: defaultSettings,
};
const MIX_STEP_KIND = {
  name: NEW_MIX_STEP_NAME,
  isOfKind: isMixStepSettings,
  defaults: defaultMixStepSettings,
};

// The Span-8 has probes 1 to 8, numbered as in Biomek Software. It's a fact about the instrument,
// not a setting that might change, so it lives here rather than in config/.
const PROBE_COUNT = 8;

// The two ends of a stage, as setStageMix takes them.
const ENDS = ["source", "destination"];

// --- Plans ---

// A new plan, and the ID of its one stage: { plan, stageId }. The plan has no components, starting
// contents, transfers, labels, well labels, randomizations, transfer tables or mixing boxes, and no
// experiment name (""); its stage is called NEW_STAGE_NAME
// and has the default settings; and its first tips are the first tip type in config/tip-types.js,
// on the first DEFAULT_PROBE_COUNT probes (Andy, 2026-10-30).
export function emptyPlan() {
  const { stageList, id } = new StageList().add(NEW_STAGE_NAME, defaultSettings());
  const plan = deepFreeze({
    components: [],
    startingContents: [],
    operationList: new OperationList(),
    stageList,
    stageOrder: [id],
    tipChanges: { [START]: { tipType: TIP_TYPES[0], probes: probesFor(DEFAULT_PROBE_COUNT) } },
    labwareLabels: {},
    wellLabels: {},
    randomizations: [],
    transferTables: [],
    mixingBoxes: [],
    experimentName: "",
  });
  return { plan, stageId: id };
}

// Returns the plan with its experiment called `name`, with spaces at its ends removed; "" (or only
// spaces) gives the plan no name. Giving the name it already has returns the plan unchanged.
// Throws if `name` isn't text, or isn't a valid experiment name by the file writer's rule
// (checkExperimentName: letters, digits, hyphens and underscores, 1 to 40 characters), with its
// message, e.g. setExperimentName(plan, "Exp 36") throws 'The experiment name can't contain " "
// (a space). …'. The rule is the file writer's so that a name the page accepts can always be
// written (file-writer.md).
export function setExperimentName(plan, name) {
  if (typeof name !== "string") {
    // checkExperimentName gives the message for a name that isn't text.
    checkExperimentName(name);
  }
  const trimmed = name.trim();
  // Only a blank name skips the check: checkExperimentName refuses a blank name, but here a blank
  // name means "no name", which every new plan starts with.
  if (trimmed !== "") {
    checkExperimentName(trimmed);
  }
  if (trimmed === plan.experimentName) {
    return plan;
  }
  return withParts(plan, { experimentName: trimmed });
}

// A stage's default settings: DEFAULT_PIPETTING_MODE at both ends, and no mixing, e.g.
// { sourceTechnique: "Transfer_Submerged_v1", sourceLiquidType: "Fluids", sourceAspirateSpeed: 150,
//   destinationTechnique: …, destinationLiquidType: …, destinationDispenseSpeed: …,
//   sourceMix: null, destinationMix: null }. A new object each time.
// Probes aren't a stage's: each tip change chooses them (ADR 0007, "Tip changes").
export function defaultSettings() {
  return {
    ...modeSettings("source", DEFAULT_PIPETTING_MODE),
    ...modeSettings("destination", DEFAULT_PIPETTING_MODE),
    sourceMix: null,
    destinationMix: null,
  };
}

// The first `count` probes, e.g. probesFor(4) → [1, 2, 3, 4]. A tip change chooses how many probes
// get tips, not which (Andy, 2026-10-24). Throws unless `count` is a whole number from 1 to 8.
export function probesFor(count) {
  // Number.isInteger is false for anything that isn't a number (such as "4") and for 2.5.
  if (!Number.isInteger(count) || count < 1 || count > PROBE_COUNT) {
    throw new Error(
      `The number of probes must be a whole number from 1 to ${PROBE_COUNT}, but got ${describeValue(count)}.`,
    );
  }
  // Array.from with a length makes a list of that many places; each gets its position plus 1.
  return Array.from({ length: count }, (_, position) => position + 1);
}

// --- Pipetting modes ---

// The pipetting modes usable at `end` ("source" or "destination"), in config/ order,
// e.g. modesFor("source") → the Fast, Medium and Slow modes.
export function modesFor(end) {
  return PIPETTING_MODES.filter((mode) => mode.ends.includes(end));
}

// The settings the mode called `name` gives at `end`: its technique, liquid type and speed, e.g.
// ("source", "Slow") → { sourceTechnique: "Transfer_Submerged_v1", sourceLiquidType: "Fluids",
// sourceAspirateSpeed: 50 }; at the destination the speed is destinationDispenseSpeed. With `mixes`
// true, for an end that mixes, the technique is the mode's mixing one: ("source", "Slow", true) →
// { sourceTechnique: "Transfer_Submerged_Mix_v1", … }. Throws if there's no such mode for that end,
// naming the modes there are, then if `mixes` is true and the mode can't mix.
export function modeSettings(end, name, mixes = false) {
  const modes = modesFor(end);
  const mode = modes.find((candidate) => candidate.name === name);
  if (mode === undefined) {
    throw new Error(
      `${describeValue(name)} isn't a pipetting mode for the ${end}. ` +
        `The modes for the ${end} are ${listNames(modes.map((candidate) => candidate.name))}.`,
    );
  }
  if (mixes && mode.mixingTechnique === null) {
    throw new Error(
      `${mode.name} can't mix, so it can't be used at the ${end} while the ${end} mixes. ` +
        `Turn the ${end}'s mixing off first.`,
    );
  }
  const technique = mixes ? mode.mixingTechnique : mode.technique;
  return {
    [`${end}Technique`]: technique,
    [`${end}LiquidType`]: mode.liquidType,
    [speedSettingAt(end)]: mode.speed,
  };
}

// The name of the speed setting at `end` (stage-list.md): the sources' aspirate speed or the
// destinations' dispense speed, since Transfer From File aspirates with the source's technique and
// dispenses with the destination's. e.g. speedSettingAt("source") → "sourceAspirateSpeed".
function speedSettingAt(end) {
  return end === "source" ? "sourceAspirateSpeed" : "destinationDispenseSpeed";
}

// The name of the mode a stage's `settings` use at `end`, matching either of its techniques (with
// or without mixing), its liquid type and its speed, or null if they aren't one of the modes (for
// example, after the modes in config/ change, or with a speed no mode has),
// e.g. modeOf("source", defaultSettings()) → "Medium".
export function modeOf(end, settings) {
  const mode = modeAt(end, settings);
  return mode === undefined ? null : mode.name;
}

// --- Plans made for GP_v1 (transfer-designer.md, section 3, "Plans made for GP_v1") ---

// The technique and liquid type pairs GP_v1's plans held (config/ from 2026-10-28 to 2026-12-15),
// each with what it stands for: a pipetting mode, with or without mixing ({ mode, mixes }), or a mix
// step's end ({ mixStep: true }). A constant here, not in config/: it records what old files hold,
// which never changes, as plan-file's format constants do. Frozen, so it can't be changed by mistake.
export const GP_V1_NAMES = Object.freeze(
  [
    { technique: "Operation", liquidType: "Slow", standsFor: { mode: "Slow", mixes: false } },
    { technique: "Operation", liquidType: "Medium", standsFor: { mode: "Medium", mixes: false } },
    { technique: "Operation", liquidType: "Fast", standsFor: { mode: "Fast", mixes: false } },
    { technique: "OperationMix", liquidType: "Slow", standsFor: { mode: "Slow", mixes: true } },
    { technique: "OperationMix", liquidType: "Medium", standsFor: { mode: "Medium", mixes: true } },
    { technique: "OperationMix", liquidType: "Fast", standsFor: { mode: "Fast", mixes: true } },
    { technique: "NonContact", liquidType: "Medium", standsFor: { mode: "Non-Contact", mixes: false } },
    { technique: "MixOnly2", liquidType: "Medium", standsFor: { mixStep: true } },
  ].map((pair) => Object.freeze({ ...pair, standsFor: Object.freeze(pair.standsFor) })),
);

// The stage list's eight settings, in its order (stage-list.md, section 3): the order
// fromGpV1Settings puts them in.
const STAGE_SETTING_ORDER = [
  "sourceTechnique",
  "sourceLiquidType",
  "sourceAspirateSpeed",
  "destinationTechnique",
  "destinationLiquidType",
  "destinationDispenseSpeed",
  "sourceMix",
  "destinationMix",
];

// QUICK CHANGE (Andy, 2026-12-16; roadmap, "Technical debt"): `settings` with any technique that
// Biomek has renamed (FORMER_TECHNIQUES) replaced by its new name, at either end; anything else
// (settings that aren't an object, other names) returned as it is. Every property keeps its place.
// e.g. { …, destinationTechnique: "Transfer_Above_v1", … } → { …, destinationTechnique: "Transfer_Above_v2", … }.
export function withCurrentTechniques(settings) {
  if (!isObject(settings)) {
    return settings;
  }
  return Object.fromEntries(
    Object.entries(settings).map(([setting, value]) =>
      TECHNIQUE_SETTINGS.includes(setting) && typeof value === "string" && Object.hasOwn(FORMER_TECHNIQUES, value)
        ? [setting, FORMER_TECHNIQUES[value]]
        : [setting, value],
    ),
  );
}

// The two settings that name a technique, at the source and at the destination.
const TECHNIQUE_SETTINGS = ["sourceTechnique", "destinationTechnique"];

// Settings saved for GP_v1 (six settings, GP_v1's names) translated to the eight-setting form,
// end by end, so an old plan writes the files its modes now stand for (Andy, 2026-12-15). Each end
// whose pair is in GP_V1_NAMES, and whose mode is in config/ and usable there, gets that mode's
// settings (modeSettings), or a mix step's end MIX_STEP_MODE's names and a null speed; any other end
// keeps its names, with a null speed. Every other property is kept, after the eight, in its order,
// and nothing is checked: the stage list's checks, which run next, report what's wrong. Settings
// that aren't an object, or already hold a speed, are returned unchanged. Never throws.
// e.g. { sourceTechnique: "OperationMix", sourceLiquidType: "Slow", destinationTechnique:
// "NonContact", destinationLiquidType: "Medium", sourceMix: {…}, destinationMix: null } → the Slow
// mode's mixing settings at the source, Non-Contact's at the destination, the same mixes.
export function fromGpV1Settings(settings) {
  if (
    !isObject(settings) ||
    Object.hasOwn(settings, "sourceAspirateSpeed") ||
    Object.hasOwn(settings, "destinationDispenseSpeed")
  ) {
    return settings;
  }
  // Entries, not assignment, so a property named "__proto__" (JSON can hold one) stays a property
  // instead of setting the prototype, and the stage list still refuses it as extra.
  const entries = Object.entries(settings).filter(
    ([setting]) => !ENDS.some((end) => setting === `${end}Technique` || setting === `${end}LiquidType`),
  );
  for (const end of ENDS) {
    entries.push(...Object.entries(gpV1EndTranslated(settings, end)));
  }
  return inStageSettingOrder(entries);
}

// One end of GP_v1 `settings` translated (fromGpV1Settings): its technique, liquid type and speed
// settings, e.g. ("destination", {…NonContact, Medium…}) → { destinationTechnique:
// "Transfer_Above_v1", destinationLiquidType: "Fluids", destinationDispenseSpeed: 150 }. An end
// whose pair stands for nothing in config/ keeps its own technique and liquid type (only those it
// holds) with a null speed.
function gpV1EndTranslated(settings, end) {
  const techniqueSetting = `${end}Technique`;
  const liquidTypeSetting = `${end}LiquidType`;
  const standsFor = gpV1StandsFor(settings, end);
  if (standsFor?.mixStep) {
    return {
      [techniqueSetting]: MIX_STEP_MODE.technique,
      [liquidTypeSetting]: MIX_STEP_MODE.liquidType,
      [speedSettingAt(end)]: null,
    };
  }
  const mode = standsFor === undefined ? undefined : modesFor(end).find((m) => m.name === standsFor.mode);
  // A mixing pair whose mode can't mix in config/ counts as no mode, so this never throws.
  if (mode !== undefined && !(standsFor.mixes && mode.mixingTechnique === null)) {
    return modeSettings(end, standsFor.mode, standsFor.mixes);
  }
  const kept = {};
  for (const setting of [techniqueSetting, liquidTypeSetting]) {
    if (Object.hasOwn(settings, setting)) {
      kept[setting] = settings[setting];
    }
  }
  return { ...kept, [speedSettingAt(end)]: null };
}

// What `end` of GP_v1 `settings` stands for (GP_V1_NAMES' standsFor), or undefined if its own
// technique and liquid type aren't both text and a pair in the table.
// e.g. ("source", { sourceTechnique: "Operation", sourceLiquidType: "Fast", … }) → { mode: "Fast",
// mixes: false }.
function gpV1StandsFor(settings, end) {
  const technique = Object.hasOwn(settings, `${end}Technique`) ? settings[`${end}Technique`] : undefined;
  const liquidType = Object.hasOwn(settings, `${end}LiquidType`) ? settings[`${end}LiquidType`] : undefined;
  if (typeof technique !== "string" || typeof liquidType !== "string") {
    return undefined;
  }
  return GP_V1_NAMES.find((pair) => pair.technique === technique && pair.liquidType === liquidType)
    ?.standsFor;
}

// Settings made from `entries` ([name, value] pairs) with the stage list's settings first, in its
// order (those present), then every other property in the order it had, so the stage list lists
// extras in their original order. Built with Object.fromEntries, which defines each property, so a
// "__proto__" entry stays a property. e.g. [["probes", [1]], ["sourceMix", null],
// ["sourceTechnique", "x"]] → { sourceTechnique: "x", sourceMix: null, probes: [1] }.
function inStageSettingOrder(entries) {
  const stageSettings = STAGE_SETTING_ORDER.flatMap((name) =>
    entries.filter(([setting]) => setting === name),
  );
  const others = entries.filter(([setting]) => !STAGE_SETTING_ORDER.includes(setting));
  return Object.fromEntries([...stageSettings, ...others]);
}

// --- Stages ---

// The stage IDs in stage order (docs/glossary.md, "Stage order"), with or without transfers,
// e.g. ["1", "3", "5", "2"]. The plan keeps them as its own list, the one source of truth for the
// order of stages (ADR 0011), so this just returns it.
export function stageOrder(plan) {
  return plan.stageOrder;
}

// Returns { plan, id }: the plan with a new transfer stage, called NEW_STAGE_NAME, just before stage
// `beforeId` (or last, for null), and the new stage's ID. All its settings, mixes included, are
// copied from the nearest transfer stage: the nearest before it in the stage order, or, with none
// before it, the nearest after it; with none at all, it has the default settings (Andy, 2026-10-30:
// a new stage copies the nearest stage of its own kind). With takeTips, a tip change before
// `beforeId` moves onto the new stage, so the new stage is the first to use those tips; without it,
// the new stage uses the tips before that tip change.
// A transfer table's stages each keep tips of their own, and a randomization's never share tips
// with stages outside it, so a new stage can't go inside either, take its first stage's tips, or
// join its last stage's tips (section 3, "Transfer tables" and "It owns its stages"); before one
// that starts the plan, the new stage takes the START tips and its first stage gets a tip change
// loading the tips it had.
// e.g. addStage(plan, "2", { takeTips: true }).
export function addStage(plan, beforeId, { takeTips = false } = {}) {
  checkStageAddBesideOwners(plan, beforeId, takeTips);
  const { plan: added, id } = addStageOfKind(plan, beforeId, takeTips, TRANSFER_STAGE_KIND);
  const kept = withOwnedFirstTipsKept(added, plan, beforeId);
  return { plan: withRandomizationsAfterAdd(kept, beforeId, id), id };
}

// Returns { plan, id }: the plan with a new mix step (docs/glossary.md), called NEW_MIX_STEP_NAME,
// just before stage `beforeId` (or last, for null), and its ID, as addStage does for a transfer
// stage. Its settings are copied from the nearest mix step, before it, else after it, or are the
// default mix step settings if the plan has none (transfer-designer.md, "Mix steps").
// e.g. addMixStep(plan, "3") puts a mix step just before stage 3.
export function addMixStep(plan, beforeId, { takeTips = false } = {}) {
  checkStageAddBesideOwners(plan, beforeId, takeTips);
  const { plan: added, id } = addStageOfKind(plan, beforeId, takeTips, MIX_STEP_KIND);
  const kept = withOwnedFirstTipsKept(added, plan, beforeId);
  return { plan: withRandomizationsAfterAdd(kept, beforeId, id), id };
}

// Returns { plan, id }: the plan with a new transfer stage just before stage `beforeId` (or last, for
// null), as addStage adds it without takeTips, in a tip group of its own, and its ID, as one edit
// (transfer-designer.md, "Tip changes and tip groups"). Throws as addStage does.
// e.g. addStageWithNewTips(plan, "3"): the new stage, just before stage 3, gets a tip change
// loading the tips in use there, and so does stage 3 if it had none, keeping the tips it had.
export function addStageWithNewTips(plan, beforeId) {
  checkStageAddWithNewTipsBesideOwners(plan, beforeId);
  const { plan: added, id } = addStageOfKind(plan, beforeId, false, TRANSFER_STAGE_KIND);
  const withTips = withOwnTipGroup(added, id, beforeId);
  return { plan: withRandomizationsAfterAdd(withTips, beforeId, id), id };
}

// Returns { plan, id }: the same as addStageWithNewTips, for a new mix step (as addMixStep makes it).
// e.g. addMixStepWithNewTips(plan, null) puts a mix step last, on tips of its own.
export function addMixStepWithNewTips(plan, beforeId) {
  checkStageAddWithNewTipsBesideOwners(plan, beforeId);
  const { plan: added, id } = addStageOfKind(plan, beforeId, false, MIX_STEP_KIND);
  const withTips = withOwnTipGroup(added, id, beforeId);
  return { plan: withRandomizationsAfterAdd(withTips, beforeId, id), id };
}

// True if stage `id` is a mix step: its technique and liquid type are MIX_STEP_MODE's at both ends
// (transfer-designer.md, "Mix steps"). False for a transfer stage, or an ID that isn't a stage.
// e.g. isMixStep(plan, "2") → true.
export function isMixStep(plan, id) {
  return plan.stageList.has(id) && isMixStepSettings(plan.stageList.get(id).settings);
}

// QUICK CHANGE (Andy, 2026-12-17): the name of mix step `id`'s type of mix (MIX_STEP_TYPES), e.g.
// "Standard" or "T3". Throws if `id` isn't a mix step.
export function mixStepType(plan, id) {
  checkIsMixStep(plan, id);
  return mixStepTypeWithTechnique(plan.stageList.get(id).settings.sourceTechnique).name;
}

// QUICK CHANGE (Andy, 2026-12-17): the plan with mix step `id` given the type of mix called `name`
// (MIX_STEP_TYPES): its technique at both ends, everything else kept. Gives back the same plan if
// it's that type already. Throws if `id` isn't a mix step, it's a mixing box's (its type changes in
// the box), or `name` isn't a type.
export function setMixStepType(plan, id, name) {
  checkIsMixStep(plan, id);
  if (mixingBoxOwning(plan, id) !== null) {
    throw new Error(`${stageNamed(plan, id)}, is part of a mixing box: change its type of mix in the box.`);
  }
  const technique = checkedMixStepTypeTechnique(name);
  const { settings } = plan.stageList.get(id);
  if (settings.sourceTechnique === technique) {
    return plan;
  }
  return changeStageSettings(plan, id, { ...settings, sourceTechnique: technique, destinationTechnique: technique });
}

// Throws unless stage `id` is a mix step.
function checkIsMixStep(plan, id) {
  if (!isMixStep(plan, id)) {
    throw new Error(`There's no mix step ${describeValue(id)} in the plan.`);
  }
}

// The technique of the mix step type called `name` (MIX_STEP_TYPES). Throws if there's none, e.g.
// 'The type of mix must be one of "Standard", "T1", … but got "T9".'
function checkedMixStepTypeTechnique(name) {
  const type = MIX_STEP_TYPES.find((candidate) => candidate.name === name);
  if (type === undefined) {
    throw new Error(
      `The type of mix must be one of ${listNames(MIX_STEP_TYPES.map((candidate) => candidate.name))}, ` +
        `but got ${describeValue(name)}.`,
    );
  }
  return type.technique;
}

// Returns the plan with mix step `id` mixing each of `wells` (each { labware, well }, on the deck)
// that it doesn't mix yet, as one edit: each becomes a transfer from the well into itself of
// MIX_STEP_VOLUME (transfer-designer.md, "Mix steps"). Wells it mixes already, or listed twice, are
// left out; if that leaves none, the same plan is returned. Throws, in this order, if `id` isn't a
// mix step, `wells` isn't a list, or a well isn't on the deck (the first such well).
// e.g. mixWells(plan, "2", [{ labware: "Plate1", well: "A1" }, { labware: "Plate1", well: "A2" }]).
export function mixWells(plan, id, wells) {
  checkMixStepNotInMixingBox(plan, id);
  if (!Array.isArray(wells)) {
    throw new Error(
      `The wells to mix must be a list of wells, like [{ labware: "Plate1", well: "A1" }], ` +
        `but got ${describeValue(wells)}.`,
    );
  }
  wells.forEach((well) => checkWell(well));
  const mixed = new Set(transfersIn(plan, id).map((transfer) => wellKey(transfer.source)));
  const toMix = [];
  for (const well of wells) {
    const key = wellKey(well);
    if (!mixed.has(key)) {
      mixed.add(key);
      toMix.push(mixedWellTransfer(id, well));
    }
  }
  if (toMix.length === 0) {
    return plan;
  }
  return addTransfers(plan, toMix);
}

// Returns the plan without mix step `id`'s mixed well `well` ({ labware, well }), so it no longer
// mixes that well. Throws, in this order, if `id` isn't a mix step, `well` isn't an object, or the
// mix step doesn't mix `well`, e.g. 'Stage 2, “Mix plate”, doesn't mix Plate1 A2.'
export function unmixWell(plan, id, well) {
  checkMixStepNotInMixingBox(plan, id);
  if (!isObject(well)) {
    throw new Error(
      `The well to stop mixing must be a well, like { labware: "Plate1", well: "A1" }, ` +
        `but got ${describeValue(well)}.`,
    );
  }
  const key = wellKey(well);
  const mixedWell = transfersIn(plan, id).find((transfer) => wellKey(transfer.source) === key);
  if (mixedWell === undefined) {
    throw new Error(`${stageNamed(plan, id)}, doesn't mix ${well.labware} ${well.well}.`);
  }
  return removeTransfer(plan, mixedWell.position);
}

// Returns the plan with stage `id` called `name`. The stage list checks both. A transfer table's
// stage is named after its component, a mixing box's mix step by its place, and a randomization's
// stage after its source, so all three are refused (section 3, "Transfer tables", "Mixing boxes" and
// "It owns its stages").
export function renameStage(plan, id, name) {
  if (plan.stageList.has(id) && transferTableOf(plan, id) !== null) {
    throw new Error(`${stageNamed(plan, id)}, is part of a transfer table: it's named after its component.`);
  }
  if (plan.stageList.has(id) && mixingBoxOwning(plan, id) !== null) {
    throw new Error(`${stageNamed(plan, id)}, is part of a mixing box: it's named by its place in the box.`);
  }
  if (plan.stageList.has(id) && randomizationOf(plan, id) !== null) {
    throw new Error(`${stageNamed(plan, id)}, is part of a randomization: it's named after its source.`);
  }
  return withParts(plan, { stageList: plan.stageList.rename(id, name) });
}

// Returns the plan with stage `id`'s settings replaced by `settings`. The stage list checks both;
// then each end's technique must match its mixing, the source's first (checkMixingMatches), so a
// plan file can't bring in a stage whose technique Biomek would mix with when the plan says not to,
// or the reverse (transfer-designer.md, section 3, "Mixing"); then the mix step rules
// (checkMixStepSettings), so a plan file can't bring in a broken mix step either
// (transfer-designer.md, "Mix steps"). A mixing box's mix step is refused, right after the stage is
// found: it mixes with the standard mix (section 3, "Mixing boxes").
export function changeStageSettings(plan, id, settings) {
  if (plan.stageList.has(id)) {
    checkNotMixingBoxSettings(plan, id);
  }
  return changeStageSettingsOfAnyOwner(plan, id, settings);
}

// changeStageSettings without its refusal for a mixing box's mix step, for the mixing box's own edits
// (section 3, "Mixing boxes"), which give its mix steps the default mix step settings.
function changeStageSettingsOfAnyOwner(plan, id, settings) {
  const stageList = plan.stageList.changeSettings(id, settings);
  for (const end of ENDS) {
    checkMixingMatches(settings, end);
  }
  checkMixStepSettings(plan, id, settings);
  return withParts(plan, { stageList });
}

// Returns the plan with stage `id` mixing at `end` ("source" or "destination") as `mix`, a mix such
// as { share: 90, times: 3, speed: 400 } or null for no mixing, and that end's technique switched to
// its mode's mixing technique or its technique without mixing, keeping the liquid type and the speed
// (modeSettings gives the mode's own, which they are, since the end is that mode), in one edit,
// e.g. setStageMix(plan, "2", "source", { share: 90, times: 3, speed: 400 }). If the end already
// has that mix, the same plan is returned. Throws, in this order, if `id` isn't a stage, `end`
// isn't an end, the end isn't one of the modes, the stage list refuses the mix, or `mix` isn't null
// and the end's mode can't mix.
export function setStageMix(plan, id, end, mix) {
  if (!plan.stageList.has(id)) {
    throw new Error(`There's no stage ${describeValue(id)} in the plan.`);
  }
  checkNotMixingBoxSettings(plan, id);
  if (!ENDS.includes(end)) {
    throw new Error(`The end must be "source" or "destination", but got ${describeValue(end)}.`);
  }
  const { settings } = plan.stageList.get(id);
  const mode = modeAt(end, settings);
  if (mode === undefined) {
    throw new Error(
      `The ${end}'s technique, liquid type and speed aren't one of the pipetting modes, ` +
        "so its mixing can't be switched. Choose a mode for it first.",
    );
  }
  const mixSetting = `${end}Mix`;
  // The stage list checks the mix itself; its result is set aside, since the technique changes too.
  plan.stageList.changeSettings(id, { ...settings, [mixSetting]: mix });
  if (mix !== null && mode.mixingTechnique === null) {
    throw new Error(`${mode.name} can't mix. Choose another mode for the ${end} first.`);
  }
  if (sameMix(settings[mixSetting], mix)) {
    return plan;
  }
  const newSettings = {
    ...settings,
    ...modeSettings(end, mode.name, mix !== null),
    [mixSetting]: mix,
  };
  return withParts(plan, { stageList: plan.stageList.changeSettings(id, newSettings) });
}

// True if stage `id` can be removed: it's a stage, and not the plan's only one.
export function canRemoveStage(plan, id) {
  return plan.stageList.has(id) && plan.stageList.listStages().length > 1;
}

// Returns the plan without stage `id` or its transfers; a tip change before it moves to the next
// stage when that has none, so the rest of its tip group keeps its tips, and otherwise goes. It's
// taken out of the stage order, which keeps the other stages in their order. Throws if canRemoveStage
// is false, or the stage is a transfer table's, a mixing box's or a randomization's, which change only
// through their owner.
export function removeStage(plan, id) {
  if (!plan.stageList.has(id)) {
    // get() throws the stage list's own message for a stage that isn't there.
    plan.stageList.get(id);
  }
  if (transferTableOf(plan, id) !== null) {
    throw new Error(
      `${stageNamed(plan, id)}, is part of a transfer table: clear its column in the table, ` +
        "or remove the whole table.",
    );
  }
  if (mixingBoxOwning(plan, id) !== null) {
    throw new Error(
      `${stageNamed(plan, id)}, is part of a mixing box: change its wells in the mixing box, ` +
        "or remove the whole mixing box.",
    );
  }
  if (randomizationOf(plan, id) !== null) {
    throw new Error(
      `${stageNamed(plan, id)}, is part of a randomization: take its source out of the randomization, ` +
        "or remove the whole randomization.",
    );
  }
  return removeStageOfAnyOwner(plan, id);
}

// removeStage without its refusals for a transfer table's or a randomization's stage, for their own
// edits (section 3, "Transfer tables" and "It owns its stages": they keep every other rule of the
// edit they stand for).
function removeStageOfAnyOwner(plan, id) {
  if (!canRemoveStage(plan, id)) {
    throw new Error("A plan needs at least one stage, so its only stage can't be removed.");
  }
  // Removing from the last transfer back keeps the positions of the ones still to remove.
  let operationList = plan.operationList;
  const positions = positionsInStage(plan, id);
  for (const position of positions.reverse()) {
    operationList = operationList.remove(position);
  }

  const order = plan.stageOrder;
  const nextId = order[order.indexOf(id) + 1] ?? null;
  // Noted before removing: if it's the stage just after a randomization, a transfer table or a
  // mixing box, the stage after it gets the tips it used, so their last stage never shares tips
  // (section 3).
  const keptTips =
    isJustAfterRandomization(plan, id) || isJustAfterTransferTable(plan, id) || isJustAfterMixingBox(plan, id)
      ? tipsInUseAt(plan, id)
      : null;

  const removed = withParts(plan, {
    operationList,
    stageList: plan.stageList.remove(id),
    stageOrder: order.filter((stage) => stage !== id),
    tipChanges: tipChangesAfterRemove(plan.tipChanges, id, nextId),
  });
  return withRandomizationsAfterRemove(withStartTipsFirst(removed), id, nextId, keptTips);
}

// The tip changes after stage `id` is removed, `nextId` being the stage after it (or null): a tip
// change keyed by `id` moves to `nextId` when that stage has none of its own, so the rest of its
// tip group keeps the group's tips (section 3, "Stages"); otherwise it goes with the stage,
// e.g. { start: …, 3: bc1070 } with 3 removed and 4 next → { start: …, 4: bc1070 }.
function tipChangesAfterRemove(tipChanges, id, nextId) {
  if (!Object.hasOwn(tipChanges, id)) {
    return tipChanges;
  }
  const without = withoutKey(tipChanges, id);
  if (nextId === null || Object.hasOwn(tipChanges, nextId)) {
    return without;
  }
  return withKey(without, nextId, tipChanges[id]);
}

// For each stage with transfers, in run order, how many transfers have run when it ends,
// e.g. [{ stage: "1", transfersDone: 4 }, { stage: "2", transfersDone: 8 }].
export function stageEnds(plan) {
  let transfersDone = 0;
  return plan.operationList.groupByStage().map((group) => {
    transfersDone += group.operations.length;
    return { stage: group.stage, transfersDone };
  });
}

// The IDs of the stages with a contents problem of any kind, as contents tracking finds them: a
// transfer that draws into its source's dead volume, one that asks a well for more than it holds,
// or one that fills a well over its capacity (contents-tracking.md), e.g. new Set(["2"]). A problem
// of the starting contents (a well that starts over its capacity, operationIndex null) names no
// stage.
export function stagesWithContentsProblem(plan) {
  const operations = plan.operationList.listOperations();
  const problems = replay(plan.startingContents, plan.operationList).listProblems();
  return new Set(
    problems
      .filter((problem) => problem.operationIndex !== null)
      .map((problem) => operations[problem.operationIndex].stage),
  );
}

// The IDs of the stages with a mix problem: a mix volume under the minimum (MIN_MIX_VOLUME in
// config/mixing.js, 1 µL) in any of their rows, because the well it's worked out from holds too
// little when it's mixed (mix-volumes.md), e.g. new Set(["3"]).
export function stagesWithMixProblem(plan) {
  return new Set(mixVolumes(plan).problems.map((problem) => problem.stage));
}

// --- Transfers ---

// Returns the plan with `transfer` added to its stage, without changing the stage order. If the
// stage already has transfers, it goes after them; if not, it goes just before the next stage in the
// stage order that has transfers, or last. Throws, in this order, if the operation list refuses it
// (its form, then the stage rule), its source or destination well isn't on the deck, its stage
// isn't in the plan, or its stage is a mix step and it isn't a mixed well (a transfer from a well
// into itself of MIX_STEP_VOLUME; transfer-designer.md, "Mix steps").
// A transfer table's stage is refused after the stage is found (section 3, "Transfer tables").
export function addTransfer(plan, transfer) {
  return addTransferChecked(plan, transfer, true);
}

// addTransfer, refusing a transfer table's, a mixing box's or a randomization's stage only if
// `protect` is true: their own edits fill their stages with protect false.
function addTransferChecked(plan, transfer, protect) {
  // add() runs the operation list's checks first, so a badly formed transfer never reaches the
  // later checks. Its result is the new list if the stage already has transfers.
  const addedAfterStage = plan.operationList.add(transfer);
  checkWell(transfer.source);
  checkWell(transfer.destination);
  if (!plan.stageList.has(transfer.stage)) {
    throw new Error(
      `There's no stage ${describeValue(transfer.stage)} in the plan to add this transfer to.`,
    );
  }
  if (protect) {
    checkNotTransferTableAmounts(plan, transfer.stage);
    checkNotMixingBoxWells(plan, transfer.stage);
    checkNotRandomizationTransfers(plan, transfer.stage);
  }
  if (isMixStep(plan, transfer.stage) && !isMixedWell(transfer)) {
    throw new Error(
      `${stageNamed(plan, transfer.stage)}, is a mix step: it only mixes wells. ` +
        "Add this transfer to a transfer stage.",
    );
  }
  if (positionsInStage(plan, transfer.stage).length > 0) {
    return withParts(plan, { operationList: addedAfterStage });
  }
  return withFirstTransfer(plan, transfer);
}

// Returns the plan with each of `transfers` added in turn by addTransfer, as one edit, e.g. one
// source into each of many wells. Throws, adding none, if any can't be added.
export function addTransfers(plan, transfers) {
  // Plans are never changed, so if one throws, the plan given is still as it was.
  return transfers.reduce((planSoFar, transfer) => addTransfer(planSoFar, transfer), plan);
}

// What changeVolume and changeStageVolumes say for a mix step's mixed wells, whose volume is a
// placeholder (transfer-designer.md, "Mix steps").
const MIX_STEP_VOLUME_FIXED =
  "A mix step's wells are mixed with its own settings, so their volume can't be changed.";

// Returns the plan with the transfer at `position` (counting from 0) given `volume`, keeping its
// place and stage, e.g. changeVolume(plan, 3, 25). The operation list checks both. Throws for a
// transfer table's or a randomization's stage, and for a mix step's mixed well, whose volume is a
// placeholder that can't be changed (transfer-designer.md, "Mix steps").
export function changeVolume(plan, position, volume) {
  const operation = plan.operationList.listOperations()[position];
  // A position that isn't one gives undefined here; replace() reports it below.
  if (operation !== undefined) {
    checkNotTransferTableAmounts(plan, operation.stage);
    checkNotMixingBoxWells(plan, operation.stage);
    checkNotRandomizationTransfers(plan, operation.stage);
  }
  if (operation !== undefined && isMixStep(plan, operation.stage)) {
    throw new Error(MIX_STEP_VOLUME_FIXED);
  }
  // replace() checks the position before anything else, so a bad position is reported even though
  // `operation` is then undefined (spreading undefined gives nothing).
  return withParts(plan, {
    operationList: plan.operationList.replace(position, { ...operation, volume }),
  });
}

// Returns the plan with every transfer of stage `id` given `volume`, as one edit, each keeping its
// position, stage, source and destination, e.g. changeStageVolumes(plan, "2", 25). Gives back the
// very same plan if every transfer's volume is `volume` already, compared exactly (===, so 33.3333
// and 33.33 differ), so a caller can tell nothing changed. Throws, in this order, if `id` isn't a
// stage, it's a transfer table's or a randomization's stage, it's a mix step, it has no transfers,
// or the operation list refuses `volume` (transfer-designer.md, section 5).
export function changeStageVolumes(plan, id, volume) {
  checkStageVolumesCanChange(plan, id);
  const positions = positionsInStage(plan, id);
  const operations = plan.operationList.listOperations();
  if (positions.every((position) => operations[position].volume === volume)) {
    return plan;
  }
  // replace() checks the volume, so a refused one throws at the first position, before any plan is
  // made: the plan given is never touched.
  const operationList = positions.reduce(
    (listSoFar, position) => listSoFar.replace(position, { ...operations[position], volume }),
    plan.operationList,
  );
  return withParts(plan, { operationList });
}

// Throws, in changeStageVolumes' order, unless stage `id`'s transfers can all be given one volume:
// 'There's no stage "9" in the plan.' for an ID that isn't a stage; a transfer table's or a
// randomization's stage (their owners' messages); a mix step (changeVolume's message); or a stage
// with no transfers yet.
function checkStageVolumesCanChange(plan, id) {
  if (!plan.stageList.has(id)) {
    throw new Error(`There's no stage ${describeValue(id)} in the plan.`);
  }
  checkNotTransferTableAmounts(plan, id);
  checkNotRandomizationTransfers(plan, id);
  if (isMixStep(plan, id)) {
    throw new Error(MIX_STEP_VOLUME_FIXED);
  }
  if (positionsInStage(plan, id).length === 0) {
    throw new Error(`${stageNamed(plan, id)}, has no transfers yet, so there's no volume to change.`);
  }
}

// Returns the plan without the transfer at `position` (counting from 0). The operation list checks
// the position. The stage order doesn't change, even if it was its stage's last transfer. Throws for
// a transfer of a transfer table's stage, whose amounts change only in its table, or of a
// randomization's stage, whose transfers change only through it.
export function removeTransfer(plan, position) {
  const operation = plan.operationList.listOperations()[position];
  if (operation !== undefined) {
    checkNotTransferTableAmounts(plan, operation.stage);
    checkNotMixingBoxWells(plan, operation.stage);
    checkNotRandomizationTransfers(plan, operation.stage);
  }
  return withParts(plan, { operationList: plan.operationList.remove(position) });
}

// Stage `id`'s transfers, in order, each with its position in the operation list added,
// e.g. [{ type: "transfer", source: …, destination: …, volume: 50, stage: "2", position: 4 }].
// A stage without transfers, or an ID that isn't a stage, gives [].
export function transfersIn(plan, id) {
  const operations = plan.operationList.listOperations();
  return positionsInStage(plan, id).map((position) => ({ ...operations[position], position }));
}

// --- Tip changes ---

// The tip change at `key` (START or a stage ID), e.g. { tipType: "BC230", probes: [1, 2, 3, 4] },
// or null if there's none.
export function tipChangeAt(plan, key) {
  return Object.hasOwn(plan.tipChanges, key) ? plan.tipChanges[key] : null;
}

// True if a tip change can be added before stage `beforeId`: it's a stage, not the first in the
// stage order, and there's no tip change before it yet.
export function canAddTipChange(plan, beforeId) {
  return (
    plan.stageList.has(beforeId) &&
    stageOrder(plan)[0] !== beforeId &&
    !Object.hasOwn(plan.tipChanges, beforeId)
  );
}

// Returns the plan with a tip change before stage `beforeId`, loading the tip type and probes
// already in use there. Throws if canAddTipChange is false, saying why, then if `beforeId` is a
// randomization's stage (its sources say which of its stages share tips).
export function addTipChange(plan, beforeId) {
  if (!plan.stageList.has(beforeId)) {
    throw new Error(`There's no stage ${describeValue(beforeId)} to add new tips before.`);
  }
  if (stageOrder(plan)[0] === beforeId) {
    throw new Error(
      "The first stage always starts with new tips, so there can't be another tip change before it.",
    );
  }
  if (Object.hasOwn(plan.tipChanges, beforeId)) {
    throw new Error(`There are already new tips before stage ${describeValue(beforeId)}.`);
  }
  checkNotRandomizationTips(plan, beforeId);
  return withTipChangeAdded(plan, beforeId);
}

// addTipChange without its checks, for the edits that add tips where a stage needs its own
// (withOwnTipGroup, withRandomizationsAfterRemove), which may be a randomization's first stage.
function withTipChangeAdded(plan, beforeId) {
  const groupInUse = tipGroups(plan).find((group) => group.stages.includes(beforeId));
  const tipChange = { tipType: groupInUse.tipType, probes: groupInUse.probes };
  return withParts(plan, { tipChanges: withKey(plan.tipChanges, beforeId, tipChange) });
}

// Returns the plan with the tip change at `key` loading `tipType`, keeping its probes,
// e.g. setTipType(plan, START, "BC1070"). Throws if there's no tip change at `key`, then if it's a
// mixing box's mix step's (its tips are set in the mixing box), then if `tipType` isn't in TIP_TYPES.
export function setTipType(plan, key, tipType) {
  checkTipChangeAt(plan, key);
  checkNotMixingBoxTips(plan, key);
  if (!TIP_TYPES.includes(tipType)) {
    throw new Error(
      `${describeValue(tipType)} isn't a tip type. Choose one of ${listNames(TIP_TYPES)}.`,
    );
  }
  const tipChange = { ...plan.tipChanges[key], tipType };
  return withParts(plan, { tipChanges: withKey(plan.tipChanges, key, tipChange) });
}

// Returns the plan with the tip change at `key` loading tips on `probes`, stored smallest first,
// keeping its tip type, e.g. setTipProbes(plan, START, [3, 1]) stores [1, 3]. Every stage using
// those tips uses all of them (ADR 0007, "Tip changes"). Throws if there's no tip change at `key`,
// then if it's a mixing box's mix step's, then if `probes` isn't a list of at least one probe number, 1 to 8, each listed once
// (checkProbes).
export function setTipProbes(plan, key, probes) {
  checkTipChangeAt(plan, key);
  checkNotMixingBoxTips(plan, key);
  checkProbes(probes);
  // sort() changes the list it's called on, so it sorts a copy. Without (a, b) => a - b it would
  // sort numbers as text, putting 10 before 2.
  const tipChange = { ...plan.tipChanges[key], probes: [...probes].sort((a, b) => a - b) };
  return withParts(plan, { tipChanges: withKey(plan.tipChanges, key, tipChange) });
}

// Returns the plan without the tip change at `key`, so the stages after it use the tips before it.
// Throws for START, which the run always has, if there's no tip change at `key`, if it's a transfer
// table's, a mixing box's (or keeps the stage after one off its tips) or a randomization's stage's (its sources say which of its stages share tips), or if a
// randomization needs it: the stage just after a randomization's last stage keeps its own tips, so
// the randomization never shares tips (section 3, "Randomizations"), and so does a stage a
// randomization that hasn't run sits before, since it sits between tip groups.
export function removeTipChange(plan, key) {
  if (key === START) {
    throw new Error(
      "The run always starts by loading tips, so the first tips can't be removed.",
    );
  }
  checkTipChangeAt(plan, key);
  checkNoTransferTableNeedsTips(plan, key);
  checkNoMixingBoxNeedsTips(plan, key);
  checkNotRandomizationTips(plan, key);
  checkNoRandomizationNeedsTips(plan, key);
  return withParts(plan, { tipChanges: withoutKey(plan.tipChanges, key) });
}

// How many tips of each tip type the run loads, in TIP_TYPES order, leaving out types it loads
// none of, as a new list each time, e.g. [{ tipType: "BC230", count: 32 }, { tipType: "BC1070",
// count: 8 }]; [] for a plan without transfers. Each tip group with transfers (mixed wells
// included) counts one tip per probe, as the file writer writes a tip change for exactly those
// (file-writer.md, Stages.csv); a group without transfers loads no tips. Randomizations count only
// through their stages' tip changes, and problems are ignored (section 3, "Tip changes and tip
// groups").
export function tipsUsed(plan) {
  const stagesWithTransfers = new Set(
    plan.operationList.listOperations().map((operation) => operation.stage),
  );
  const counts = new Map();
  for (const group of tipGroups(plan)) {
    if (group.stages.some((id) => stagesWithTransfers.has(id))) {
      counts.set(group.tipType, (counts.get(group.tipType) ?? 0) + group.probes.length);
    }
  }
  return TIP_TYPES.filter((tipType) => counts.has(tipType)).map((tipType) => ({
    tipType,
    count: counts.get(tipType),
  }));
}

// --- Components and starting contents ---

// Returns the plan with a new component, last, called `name` (spaces at its ends removed) and drawn
// in `color`, carrying no constituents and with no osmolality (null) yet, e.g.
// addComponent(plan, "Media", "#4e79a7"). Throws,
// in this order, if the name isn't a name or is used, or the color isn't text or is used.
export function addComponent(plan, name, color) {
  const trimmedName = checkNewComponentName(plan, name);
  checkComponentColor(plan, color, null);
  return withParts(plan, {
    components: [...plan.components, { name: trimmedName, color, constituents: [], osmolality: null }],
  });
}

// Returns the plan with component `name` carrying `constituents` (a list of { name, amount, unit };
// concentrations.md), replacing what it carried, names trimmed. Throws, in this order, if there's no
// such component, then as checkConstituents does, then if a constituent's unit is of a different
// family from the one its name already has in another component (transfer-designer.md, section 3,
// "Constituents"): the same name is the same thing across the plan, and families can't be added.
// e.g. setConstituents(plan, "Dye stock", [{ name: "Dye", amount: 10, unit: "mM" }]).
export function setConstituents(plan, name, constituents) {
  checkComponentExists(plan, name);
  const checked = checkConstituents(constituents);
  const others = plan.components.filter((component) => component.name !== name);
  for (const constituent of checked) {
    checkFamilyAgrees(constituent, others);
  }
  return withParts(plan, {
    components: plan.components.map((component) =>
      component.name === name ? { ...component, constituents: checked } : component,
    ),
  });
}

// The concentrations the well `end` ({ labware, well }) carries in `snapshot`, a ContentsSnapshot
// of this plan: a list of { name, family, value } (concentrations.md, wellConcentrations), [] for a
// well carrying nothing. The well is checked by the snapshot's volumeFractionsOf alone: a well it
// has no record of is simply empty.
export function concentrationsOf(plan, snapshot, end) {
  return wellConcentrations(snapshot.volumeFractionsOf(end?.labware, end?.well), plan.components);
}

// Returns the plan with component `name` having `osmolality`: its stock's measured osmolality in
// mOsm/kg, 0 or more, or null for none (transfer-designer.md, section 3, "Osmolality"). Giving the
// value it already has returns the plan unchanged. Throws, in this order, if there's no such
// component, then as checkOsmolality does, e.g. setOsmolality(plan, "Media", 300).
export function setOsmolality(plan, name, osmolality) {
  checkComponentExists(plan, name);
  checkOsmolality(osmolality, name);
  if (plan.components.find((component) => component.name === name).osmolality === osmolality) {
    return plan;
  }
  return withParts(plan, {
    components: plan.components.map((component) =>
      component.name === name ? { ...component, osmolality } : component,
    ),
  });
}

// The osmolality of the well `end` ({ labware, well }) in `snapshot`, a ContentsSnapshot of this
// plan: { value, missing } (osmolality.md, wellOsmolality), e.g. { value: 270, missing: [] }, or
// { value: null, missing: [] } for an empty well. The well is checked by the snapshot's
// volumeFractionsOf alone, as in concentrationsOf.
export function osmolalityOf(plan, snapshot, end) {
  return wellOsmolality(snapshot.volumeFractionsOf(end?.labware, end?.well), plan.components);
}

// The seeding densities of the well `end` ({ labware, well }) in `snapshot`, a ContentsSnapshot of
// this plan: one { name, value } per entry of concentrationsOf in the cells' family, `value` in
// cells/cm² of the well's growth area, in concentrationsOf's order (transfer-designer.md, section
// 3, "Seeding densities"), e.g. [{ name: "Cells", value: 46875 }]. [] when the well's labware has no
// growth area or the well carries no cells. The well's volume is everything it holds, dead volume
// included, since those cells settle too. Throws as concentrationsOf does, then as growthAreaOf does.
export function seedingDensitiesOf(plan, snapshot, end) {
  const concentrations = concentrationsOf(plan, snapshot, end);
  // Looked up even for a well carrying no cells, so whether it throws never depends on the
  // well's contents.
  const growthArea = growthAreaOf(end.labware);
  if (growthArea === null) {
    return [];
  }
  const volume = snapshot.totalVolumeOf(end.labware, end.well);
  return concentrations
    .filter((entry) => isCellFamily(entry.family))
    .map((entry) => ({ name: entry.name, value: seedingDensity(entry.value, volume, growthArea) }));
}

// Returns the plan with component `oldName` called `newName` (spaces at its ends removed), in the
// list, in every well, and in every transfer table (its header cells, sources and stages, and the
// name of its stage; section 3, "Transfer tables"), keeping each well's components in order, as one
// edit. Renaming it to its own name returns the plan unchanged. Throws if there's no such
// component, then as addComponent does for the new name, then if a transfer table has a column of
// each name (it would have two columns of one name).
export function renameComponent(plan, oldName, newName) {
  checkComponentExists(plan, oldName);
  const trimmedName = typeof newName === "string" ? newName.trim() : newName;
  if (trimmedName === oldName) {
    return plan;
  }
  checkNewComponentName(plan, trimmedName);
  checkNoTableColumnsOfBoth(plan, oldName, trimmedName);
  // Rebuilding the object from its entries in order keeps the renamed component in its place.
  const renamed = (components) =>
    Object.fromEntries(
      Object.entries(components).map(([name, volume]) => [
        name === oldName ? trimmedName : name,
        volume,
      ]),
    );
  const renamedPlan = withParts(plan, {
    components: plan.components.map((component) =>
      component.name === oldName ? { ...component, name: trimmedName } : component,
    ),
    startingContents: changeEntriesHolding(plan, oldName, renamed),
  });
  return withTransferTablesRenamed(renamedPlan, oldName, trimmedName);
}

// Returns the plan with component `name` drawn in `color`. Throws if there's no such component,
// then if the color isn't text or another component has it.
export function setComponentColor(plan, name, color) {
  checkComponentExists(plan, name);
  checkComponentColor(plan, color, name);
  return withParts(plan, {
    components: plan.components.map((component) =>
      component.name === name ? { ...component, color } : component,
    ),
  });
}

// Returns the plan without component `name`, in the list or in any well. Transfer tables keep their
// headers and sources (a column's name may still be a well label; section 3, "Transfer tables",
// "Components"): a header that now names nothing, or a chosen well that's no longer a source well,
// makes its table out of date. A well left with nothing is no longer listed in the starting
// contents. Throws if there's no such component.
export function removeComponent(plan, name) {
  checkComponentExists(plan, name);
  const withoutComponent = (components) => withoutKey(components, name);
  const startingContents = changeEntriesHolding(plan, name, withoutComponent).filter(
    (entry) => Object.keys(entry.components).length > 0,
  );
  return withParts(plan, {
    components: plan.components.filter((component) => component.name !== name),
    startingContents,
  });
}

// How many wells hold component `name` at the start, e.g. 12. A name no well holds gives 0.
export function countWellsWith(plan, name) {
  return plan.startingContents.filter((entry) => Object.hasOwn(entry.components, name)).length;
}

// Returns the plan with `volume` µL of component `name` added on top of what each of `wells` holds
// at the start, like pipetting it in: 500 µL of Media plus 1000 µL of Media is 1500 µL. Each well
// is { labware, well }; one listed more than once gets the volume once. Throws, in this order, if
// the component isn't in the plan, the volume isn't a number above 0, or a well isn't on the deck
// (the first such well).
export function addToWells(plan, wells, name, volume) {
  checkComponentExists(plan, name);
  // Number.isFinite is false for anything that isn't a number (such as "10"), and for NaN and
  // Infinity.
  if (!Number.isFinite(volume) || volume <= 0) {
    throw new Error(
      `The volume to add must be a number of microliters above 0, like 100, but got ${describeValue(volume)}.`,
    );
  }
  wells.forEach((well) => checkWell(well));

  // Each well once, keyed by wellKey, in the order given.
  const wellsToFill = new Map(wells.map((well) => [wellKey(well), well]));
  const addVolume = (components) => ({ ...components, [name]: (components[name] ?? 0) + volume });
  const startingContents = plan.startingContents.map((entry) => {
    const key = wellKey(entry);
    if (!wellsToFill.has(key)) {
      return entry;
    }
    wellsToFill.delete(key);
    return { ...entry, components: addVolume(entry.components) };
  });
  // The wells left are empty so far, so they get new entries, at the end.
  for (const well of wellsToFill.values()) {
    startingContents.push({ labware: well.labware, well: well.well, components: { [name]: volume } });
  }
  return withParts(plan, { startingContents });
}

// Returns the plan with `wells` (each { labware, well }) holding nothing at the start. The
// components stay in the plan's list. A well that's already empty is left as it is.
export function emptyWells(plan, wells) {
  const keys = new Set(wells.map(wellKey));
  return withParts(plan, {
    startingContents: plan.startingContents.filter((entry) => !keys.has(wellKey(entry))),
  });
}

// --- Stock tables ---

// A stock table's amount or osmolality, once commas (thousands separators) are removed: digits with
// at most one decimal point, optionally an exponent, no sign, e.g. "4", ".5", "4.", "1.5e6", "1e-7"
// (section 3, "Stock tables"). Unlike a transfer table's amounts, an exponent is allowed: stocks of
// cells are counted in millions per mL.
const STOCK_NUMBER_PATTERN = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

// An osmolality column's header: the word Osmolality in any capitals, alone or followed by
// "(mOsm/kg)", written exactly, with spaces allowed before and inside the brackets, e.g.
// "osmolality (mOsm/kg)". The word is matched case-blind separately (isOsmolalityHeader).
const OSMOLALITY_HEADER_PATTERN = /^([A-Za-z]+)\s*(\(\s*mOsm\/kg\s*\))?$/;

// The stock table read against the plan (section 3, "Stock tables"): { stocks, problems }, each
// stock { row, name, color, constituents, osmolality }, each problem { row, column, message }, in
// reading order. `colors` is the list a new component's color is taken from, in order. Throws if
// `table` isn't in its form, then if `colors` isn't a list of text, e.g. readStockTable(plan,
// [["Name", "Hy-Soy (g/L)"], ["Feed", "4"]], COMPONENT_COLORS) → { stocks: [{ row: 1, name:
// "Feed", color: "#f28e2b", constituents: [{ name: "Hy-Soy", amount: 4, unit: "g/L" }],
// osmolality: null }], problems: [] } on a plan whose one component is drawn in "#4e79a7".
export function readStockTable(plan, table, colors) {
  const { stocks, problems } = readStocks(plan, table, colors);
  return { stocks, problems };
}

// The plan with every stock of readStockTable(plan, table, colors) added as a component, in row
// order, with its color, constituents and osmolality: one new plan, so a tool records it as one
// edit. Throws as readStockTable does, then with its first problem's message, then if the table
// has no stocks, e.g. addStocks(plan, [["Name"], ["Water"]], COMPONENT_COLORS) adds Water.
export function addStocks(plan, table, colors) {
  const { stocks, problems, added } = readStocks(plan, table, colors);
  if (problems.length > 0) {
    throw new Error(problems[0].message);
  }
  if (stocks.length === 0) {
    throw new Error(
      "The stock table has no stocks to add. Give it at least one row under the header.",
    );
  }
  return added;
}

// The plan's components as a stock table, rows of text in the form readStockTable reads (section
// 3, "Stock tables"): a header of "Name", then "Osmolality" if any component has one, then one
// "Name (unit)" column per constituent name in the order first met; then one row per component,
// amounts converted into their column's unit, e.g. [["Name", "Osmolality", "Hy-Soy (g/L)"],
// ["Media", "300", "4"], ["Water", "0", ""]]. A plan without components gives [["Name"]].
export function stockTable(plan) {
  const hasOsmolality = plan.components.some((component) => component.osmolality !== null);
  const columns = constituentColumnsOf(plan.components);
  const header = [
    "Name",
    ...(hasOsmolality ? ["Osmolality"] : []),
    ...columns.map(({ name, unit }) => `${name} (${unit})`),
  ];
  const rows = plan.components.map((component) => [
    component.name,
    ...(hasOsmolality ? [osmolalityText(component.osmolality)] : []),
    ...columns.map((column) => amountInColumn(component, column)),
  ]);
  return [header, ...rows];
}

// --- Stock tables: helpers ---

// readStockTable's work, also giving `added`: the plan with every added stock in it (the plan
// itself when none was added), which addStocks returns.
function readStocks(plan, table, colors) {
  checkTableForm(table, "A stock table");
  checkColors(colors);
  const trimmed = table.map((row) => row.map((cell) => cell.trim()));
  const problems = [];
  const columns = stockColumnsOf(trimmed, problems);
  const stocks = [];
  let added = plan;
  const namesAbove = new Set();
  for (let row = 1; row < trimmed.length; row += 1) {
    const cells = trimmed[row];
    // A fully blank row is ignored, as in a transfer table: stray empty lines are harmless.
    if (cells.every((cell) => cell === "")) {
      continue;
    }
    const stock = readStockRow(plan, cells, row, columns, namesAbove, problems);
    namesAbove.add(stock.name);
    if (stock.tried) {
      added = tryStock(added, stock, colors, problems);
    }
    stocks.push({
      row,
      name: stock.name,
      color: stock.color,
      constituents: stock.constituents,
      osmolality: stock.osmolality,
    });
  }
  return { stocks, problems, added };
}

// Throws unless `colors` is a list of text (section 5), e.g. checkColors(5) throws 'The colors must
// be a list of color texts, like ["#4e79a7"], but got 5.' A list with something other than text in
// it is described by describeValue as "a list".
function checkColors(colors) {
  if (!Array.isArray(colors) || colors.some((color) => typeof color !== "string")) {
    throw new Error(
      `The colors must be a list of color texts, like ["#4e79a7"], but got ${describeValue(colors)}.`,
    );
  }
}

// The columns of a stock table's (trimmed) header that are read, left to right, after column 0:
// { column, kind: "osmolality" } for the osmolality column, and { column, kind: "constituent",
// name, unit } for each constituent column (unit as configured, spellings read). A fully blank
// column is skipped; a header's problems are pushed onto `problems` at its cell, and its column
// isn't read.
function stockColumnsOf(table, problems) {
  const header = table[0];
  const columns = [];
  for (let column = 1; column < header.length; column += 1) {
    const hasText = table.slice(1).some((row) => row[column] !== "");
    if (header[column] === "" && !hasText) {
      continue;
    }
    const { entry, message } = stockColumnOf(header[column], column, columns);
    if (message !== null) {
      problems.push({ row: 0, column, message });
    } else {
      columns.push(entry);
    }
  }
  return columns;
}

// What the (trimmed, not fully blank) header `text` of column `column` makes: { entry, message },
// `entry` the column to read when `message` (its problem) is null. `columns` are the columns read
// to its left, e.g. "Hy-Soy (g/L)" → { entry: { column, kind: "constituent", name: "Hy-Soy", unit:
// "g/L" }, message: null }.
function stockColumnOf(text, column, columns) {
  const problem = (message) => ({ entry: null, message });
  if (text === "") {
    return problem(`Column ${column + 1} has no header. Give it one, like “Hy-Soy (g/L)”.`);
  }
  if (isOsmolalityHeader(text)) {
    return columns.some((entry) => entry.kind === "osmolality")
      ? problem("There are two Osmolality columns. Keep one.")
      : { entry: { column, kind: "osmolality" }, message: null };
  }
  const open = text.lastIndexOf("(");
  if (!text.endsWith(")") || open === -1) {
    return problem(`“${text}” needs its unit in brackets, like “${text} (g/L)”.`);
  }
  const name = text.slice(0, open).trim();
  const written = text.slice(open + 1, -1).trim();
  if (name === "") {
    return problem(`“${text}” needs a constituent's name before its unit, like “Drug A (mM)”.`);
  }
  const unit = configuredUnitOf(written);
  if (unit === null) {
    const known = CONCENTRATION_UNITS.map((entry) => entry.unit).join(", ");
    return problem(`“${written}” in “${text}” isn't a unit the tool knows. Use one of ${known}.`);
  }
  if (columns.some((entry) => entry.kind === "constituent" && entry.name === name)) {
    return problem(`“${name}” has two columns. Give each constituent one column.`);
  }
  return { entry: { column, kind: "constituent", name, unit }, message: null };
}

// True if the (trimmed) header `text` heads an osmolality column, e.g. "OSMOLALITY (mOsm/kg)" →
// true; "Osmolality (mosm/kg)" → false (the unit must be written exactly).
function isOsmolalityHeader(text) {
  const match = OSMOLALITY_HEADER_PATTERN.exec(text);
  return match !== null && match[1].toLowerCase() === "osmolality";
}

// The configured unit that a stock table's header writes as `written`: the unit itself, capitals
// included, or the unit a spelling in UNIT_SPELLINGS names, or null for anything else, e.g. "mM" →
// "mM", "uM" → "µM", "mm" → null.
function configuredUnitOf(written) {
  if (CONCENTRATION_UNITS.some((entry) => entry.unit === written)) {
    return written;
  }
  // Object.hasOwn, so a word like "constructor" isn't found on the object's prototype.
  return Object.hasOwn(UNIT_SPELLINGS, written) ? UNIT_SPELLINGS[written] : null;
}

// One row of a stock table read, before it's tried: { row, name, color: null, constituents, osmolality,
// tried }, `tried` true when its name and cells have no problem. Its problems are pushed onto
// `problems`: its name's first (blank, in the plan, or in `namesAbove`), then its cells', left to
// right. Cells are read even when the name has a problem, so all of a row's problems show at once.
function readStockRow(plan, cells, row, columns, namesAbove, problems) {
  const name = cells[0];
  const before = problems.length;
  const nameProblem = stockNameProblem(plan, name, row, namesAbove);
  if (nameProblem !== null) {
    problems.push({ row, column: 0, message: nameProblem });
  }
  const shownName = name === "" ? `Row ${row + 1}` : name;
  const constituents = [];
  let osmolality = null;
  for (const entry of columns) {
    const text = cells[entry.column];
    const value = stockNumberOf(text);
    if (value === null) {
      const what = entry.kind === "osmolality" ? "osmolality" : entry.name;
      const like = entry.kind === "osmolality" ? 300 : 4;
      problems.push({
        row,
        column: entry.column,
        message: `${shownName}'s ${what} must be a number, like ${like}, but is “${text}”.`,
      });
    } else if (entry.kind === "osmolality") {
      osmolality = value ?? null;
    } else if (value > 0) {
      constituents.push({ name: entry.name, amount: value, unit: entry.unit });
    }
  }
  return { row, name, color: null, constituents, osmolality, tried: problems.length === before };
}

// The problem with a stock's (trimmed) name in row `row`, or null: blank, a component's in the plan
// (a paste never changes an existing component), or a row above's (`namesAbove`).
function stockNameProblem(plan, name, row, namesAbove) {
  if (name === "") {
    return `Row ${row + 1} has no name. Give the stock a name, or take the row out.`;
  }
  if (plan.components.some((component) => component.name === name)) {
    return `“${name}” is already in the plan. Rename the row, or take it out.`;
  }
  if (namesAbove.has(name)) {
    return `“${name}” is in the table twice. Each stock needs its own name.`;
  }
  return null;
}

// The number a stock table's (trimmed) cell `text` holds, once commas are removed: undefined for
// blank, the number, or null if it isn't one, e.g. "1,500,000" → 1500000, "1.5e6" → 1500000, "" →
// undefined, "-4", "4 g" and "1e400" (not finite) → null.
function stockNumberOf(text) {
  const digits = text.replaceAll(",", "");
  if (digits === "") {
    return undefined;
  }
  if (!STOCK_NUMBER_PATTERN.test(digits)) {
    return null;
  }
  const value = Number(digits);
  return Number.isFinite(value) ? value : null;
}

// Tries `stock` on `plan` (which already holds every earlier added stock): takes the first color of
// `colors` that no component has, then adds the component, its constituents and its osmolality.
// Returns the plan with it added, setting stock.color; or, with no color left or if an edit throws,
// pushes a whole-row problem (column null) and returns `plan` unchanged, stock.color staying null.
function tryStock(plan, stock, colors, problems) {
  const taken = new Set(plan.components.map((component) => component.color));
  const color = colors.find((entry) => !taken.has(entry));
  const { row } = stock;
  if (color === undefined) {
    problems.push({
      row,
      column: null,
      message: `There's no free color for ${stock.name}. Two components can't share one, and all ${colors.length} are taken. Take some rows out, or remove a component.`,
    });
    return plan;
  }
  try {
    let added = addComponent(plan, stock.name, color);
    added = setConstituents(added, stock.name, stock.constituents);
    added = setOsmolality(added, stock.name, stock.osmolality);
    stock.color = color;
    return added;
  } catch (error) {
    problems.push({ row, column: null, message: `${stock.name}: ${error.message}` });
    return plan;
  }
}

// The constituent columns a stock table written from `components` has: one { name, unit } per
// constituent name, in the order first met (components in order, each one's constituents in
// order), in the unit that name is first met in.
function constituentColumnsOf(components) {
  const columns = [];
  for (const component of components) {
    for (const { name, unit } of component.constituents) {
      if (!columns.some((column) => column.name === name)) {
        columns.push({ name, unit });
      }
    }
  }
  return columns;
}

// An osmolality as a stock table writes it: the number as text, or "" for none, e.g. 300 → "300".
function osmolalityText(osmolality) {
  return osmolality === null ? "" : String(osmolality);
}

// The amount of `column`'s constituent that `component` carries, as a stock table writes it:
// converted into the column's unit and rounded to 12 significant digits so a conversion's
// floating-point noise doesn't show, or "" if it doesn't carry it, e.g. 0.5 mM in a µM column →
// "500". A name keeps one family across the plan, so the units always convert.
function amountInColumn(component, column) {
  const carried = component.constituents.find((entry) => entry.name === column.name);
  if (carried === undefined) {
    return "";
  }
  const value = (carried.amount * unitFactorOf(carried.unit)) / unitFactorOf(column.unit);
  return String(Number(value.toPrecision(12)));
}

// The factor of the configured unit `unit`: how many of its family's base unit one of it is, e.g.
// "mM" → 0.001.
function unitFactorOf(unit) {
  return CONCENTRATION_UNITS.find((entry) => entry.unit === unit).factor;
}

// --- Copied decks ---

// The `format` a copied deck carries, so a caller can recognize one (section 3, "Copied decks").
export const COPIED_DECK_FORMAT = "biomek-tools copied deck";

// The latest `version` of a copied deck, the one copyDeck writes and the newest pasteDeck reads.
export const COPIED_DECK_VERSION = 1;

// A copied deck's properties, in the order pasteDeck checks its parts.
const COPIED_DECK_PROPERTIES = [
  "format",
  "version",
  "point",
  "components",
  "wells",
  "wellLabels",
  "labwareLabels",
];
const COPIED_DECK_COMPONENT_PROPERTIES = ["name", "color", "constituents", "osmolality"];
const COPIED_DECK_WELL_PROPERTIES = ["labware", "well", "components"];

// The contents problems a deck can't be copied after: draws that took less than asked, so what the
// wells hold isn't what the Biomek would leave. An overfill is copied as tracked.
const DRAW_PROBLEM_KINDS = ["dead-volume", "overdraw"];

// The copied deck at the point `snapshot` (a ContentsSnapshot of this plan) shows, as plain data:
// { format, version, point, components, wells, wellLabels, labwareLabels } (section 3, "Copied
// decks"). `point` is the caller's text naming the point, e.g. "At the end, after all stages".
// Every well holding something, with its components as the snapshot gives them; the plan's
// components any of them holds, in the plan's order; and all the plan's labels. Throws, in this
// order, if `point` isn't non-blank text, then if the snapshot has a draw problem.
export function copyDeck(plan, snapshot, point) {
  if (typeof point !== "string" || point.trim() === "") {
    throw new Error(
      `The point a deck is copied at must be non-blank text, like "At the end, after all stages", but got ${describeValue(point)}.`,
    );
  }
  checkNoDrawProblem(snapshot);
  const wells = snapshot
    .listContents()
    .filter((entry) => Object.keys(entry.components).length > 0);
  const held = new Set(wells.flatMap((entry) => Object.keys(entry.components)));
  const components = plan.components
    .filter((component) => held.has(component.name))
    .map(({ name, color, constituents, osmolality }) => ({
      name,
      color,
      constituents: constituents.map((constituent) => ({ ...constituent })),
      osmolality,
    }));
  return {
    format: COPIED_DECK_FORMAT,
    version: COPIED_DECK_VERSION,
    point,
    components,
    wells,
    // Copies, so the plain data shares nothing with the (frozen) plan.
    wellLabels: Object.fromEntries(
      Object.entries(plan.wellLabels).map(([labware, labels]) => [labware, { ...labels }]),
    ),
    labwareLabels: { ...plan.labwareLabels },
  };
}

// The plan with the copied deck `copied` as its starting contents, and its components and labels
// added, as one new plan (section 3, "Copied decks"). `colors` is the list a new component's color
// is taken from, in order, when its copied color is taken. Throws, pasting none, at the first
// problem: the copy's form, then `colors`, then a start that isn't empty, then the components, the
// wells, the well labels and the labware labels, in the copy's order, e.g.
// pasteDeck(emptyPlan().plan, copyDeck(plan, snapshot, "At Start"), COMPONENT_COLORS).
export function pasteDeck(plan, copied, colors) {
  checkCopiedDeckForm(copied);
  checkColors(colors);
  checkStartEmpty(plan);
  let pasted = withCopiedComponents(plan, copied.components, colors);
  pasted = withCopiedWells(pasted, copied.wells);
  pasted = withCopiedWellLabels(pasted, copied.wellLabels);
  return withCopiedLabwareLabels(pasted, copied.labwareLabels);
}

// --- Copied decks: helpers ---

// Throws unless `snapshot` has no draw problem (DRAW_PROBLEM_KINDS): an overfill alone is fine.
function checkNoDrawProblem(snapshot) {
  const hasDrawProblem = snapshot
    .listProblems()
    .some((problem) => DRAW_PROBLEM_KINDS.includes(problem.kind));
  if (hasDrawProblem) {
    throw new Error(
      "The deck can't be copied at this point: a transfer before it draws more than a well can give, into its dead volume or beyond what it holds. Fix those transfers first, or copy from an earlier point.",
    );
  }
}

// Throws unless `copied` is a copied deck in its form (section 3, "Copied decks", step 1): its
// format, then a newer version, then exactly its properties and a whole-number version from 1,
// then each part's shape in property order. Values are left to the edits that paste them.
function checkCopiedDeckForm(copied) {
  const notCopiedDeck = new Error("This isn't a deck copied from the transfer designer.");
  if (!isObject(copied) || copied.format !== COPIED_DECK_FORMAT) {
    throw notCopiedDeck;
  }
  // Checked before the properties, so a newer copy with new properties gets this message.
  if (Number.isInteger(copied.version) && copied.version > COPIED_DECK_VERSION) {
    throw new Error(
      `This deck was copied by a newer version of the transfer designer (copied deck version ${copied.version}; this one reads up to ${COPIED_DECK_VERSION}). Use the newer version.`,
    );
  }
  if (
    !hasExactly(copied, COPIED_DECK_PROPERTIES) ||
    !Number.isInteger(copied.version) ||
    copied.version < 1
  ) {
    throw notCopiedDeck;
  }
  checkCopiedPoint(copied.point);
  checkCopiedComponents(copied.components);
  checkCopiedWells(copied.wells, copied.components);
  checkCopiedWellLabels(copied.wellLabels);
  checkCopiedLabwareLabels(copied.labwareLabels);
}

// A damaged copied deck's error, e.g. damagedDeck("its point must be …") → Error("This copied deck
// is damaged: its point must be …").
function damagedDeck(problem) {
  return new Error(`This copied deck is damaged: ${problem}`);
}

// Throws unless a copied deck's `point` is non-blank text.
function checkCopiedPoint(point) {
  if (typeof point !== "string" || point.trim() === "") {
    throw damagedDeck(`its point must be non-blank text, but got ${describeValue(point)}.`);
  }
}

// Throws unless a copied deck's `components` is a list of { name, color, constituents, osmolality }
// with no name twice; a bad entry is described itself.
function checkCopiedComponents(components) {
  // The message for a components part, or an entry of it, described as `value`.
  const notComponents = (value) =>
    damagedDeck(
      `its components must be a list of { name, color, constituents, osmolality }, but got ${describeValue(value)}.`,
    );
  if (!Array.isArray(components)) {
    throw notComponents(components);
  }
  const names = new Set();
  for (const component of components) {
    if (!hasExactly(component, COPIED_DECK_COMPONENT_PROPERTIES)) {
      throw notComponents(component);
    }
    if (names.has(component.name)) {
      throw damagedDeck(`its components list “${component.name}” twice.`);
    }
    names.add(component.name);
  }
}

// Throws unless a copied deck's `wells` is a list of { labware, well, components } (components an
// object), then, well by well, no well is listed twice and every component a well holds is among
// the copy's `components`; a bad entry is described itself.
function checkCopiedWells(wells, components) {
  // The message for a wells part, or an entry of it, described as `value`.
  const notWells = (value) =>
    damagedDeck(
      `its wells must be a list of { labware, well, components }, but got ${describeValue(value)}.`,
    );
  if (!Array.isArray(wells)) {
    throw notWells(wells);
  }
  for (const entry of wells) {
    if (!hasExactly(entry, COPIED_DECK_WELL_PROPERTIES) || !isObject(entry.components)) {
      throw notWells(entry);
    }
  }
  const componentNames = new Set(components.map((component) => component.name));
  const listed = new Set();
  for (const entry of wells) {
    const key = wellKey(entry);
    if (listed.has(key)) {
      throw damagedDeck(`it lists ${entry.labware} ${entry.well} twice.`);
    }
    listed.add(key);
    const missing = Object.keys(entry.components).find((name) => !componentNames.has(name));
    if (missing !== undefined) {
      throw damagedDeck(
        `${entry.labware} ${entry.well} holds “${missing}”, which isn't among its components.`,
      );
    }
  }
}

// Throws unless a copied deck's `wellLabels` is an object (not a list) whose values are objects of
// text. The message describes the whole part.
function checkCopiedWellLabels(wellLabels) {
  const isObjectOfText = (value) =>
    isObject(value) && Object.values(value).every((label) => typeof label === "string");
  if (!isObject(wellLabels) || !Object.values(wellLabels).every(isObjectOfText)) {
    throw damagedDeck(
      `its well labels must be an object like { Plate1: { A1: "Cond 1" } }, but got ${describeValue(wellLabels)}.`,
    );
  }
}

// Throws unless a copied deck's `labwareLabels` is an object (not a list) whose values are text.
// The message describes the whole part.
function checkCopiedLabwareLabels(labwareLabels) {
  if (
    !isObject(labwareLabels) ||
    !Object.values(labwareLabels).every((label) => typeof label === "string")
  ) {
    throw damagedDeck(
      `its labware labels must be an object like { Plate1: "Assay plate" }, but got ${describeValue(labwareLabels)}.`,
    );
  }
}

// Throws unless no well holds anything at the plan's start, so a deck is never pasted on top.
// e.g. '… but 3 wells hold something at the start. …', '… but 1 well holds …'.
function checkStartEmpty(plan) {
  const count = plan.startingContents.length;
  if (count > 0) {
    const wells = count === 1 ? "1 well holds" : `${count} wells hold`;
    throw new Error(
      `A deck can be pasted only into an empty start, but ${wells} something at the start. Empty them first.`,
    );
  }
}

// The plan with the copied `components` added in order: one already in the plan must match it
// (same constituents and osmolality) and keeps the plan's color; a new one is added with its copied
// color if no component has it, else the first of `colors` that no component has and no copied
// component carries. Throws on a mismatch, or when no color is left.
function withCopiedComponents(plan, components, colors) {
  const copiedColors = new Set(components.map((component) => component.color));
  let pasted = plan;
  for (const component of components) {
    const existing = pasted.components.find((entry) => entry.name === component.name);
    if (existing !== undefined) {
      checkSameComponent(existing, component);
      continue;
    }
    const taken = new Set(pasted.components.map((entry) => entry.color));
    const color = taken.has(component.color)
      ? colors.find((entry) => !taken.has(entry) && !copiedColors.has(entry))
      : component.color;
    if (color === undefined) {
      throw new Error(
        `There's no free color for ${component.name}: every color is taken. Remove a component first.`,
      );
    }
    pasted = addComponent(pasted, component.name, color);
    pasted = setConstituents(pasted, component.name, component.constituents);
    pasted = setOsmolality(pasted, component.name, component.osmolality);
  }
  return pasted;
}

// Throws unless the copied `component` carries the same constituents (as checkConstituents gives
// them, compared as JSON, in order) and osmolality as the plan's `existing` one of its name.
function checkSameComponent(existing, component) {
  const sameConstituents =
    JSON.stringify(checkConstituents(component.constituents)) ===
    JSON.stringify(existing.constituents);
  if (!sameConstituents || component.osmolality !== existing.osmolality) {
    throw new Error(
      `${component.name} is already in this plan with different contents or osmolality. Rename one of them, or make them match, then paste again.`,
    );
  }
}

// The plan with each copied well's components added to its empty start, in the copy's order, by
// addToWells, so its checks apply.
function withCopiedWells(plan, wells) {
  let pasted = plan;
  for (const entry of wells) {
    const end = { labware: entry.labware, well: entry.well };
    for (const [name, volume] of Object.entries(entry.components)) {
      pasted = addToWells(pasted, [end], name, volume);
    }
  }
  return pasted;
}

// The plan with the copied well labels given to wells without a label of their own (setWellLabel,
// so its checks apply), labware by labware and well by well. A well whose own label is the copy's
// is left alone; one with a different label throws, naming the labware by its label.
function withCopiedWellLabels(plan, wellLabels) {
  let pasted = plan;
  for (const [labware, labels] of Object.entries(wellLabels)) {
    for (const [well, label] of Object.entries(labels)) {
      const end = { labware, well };
      const own = wellLabelOf(pasted, end);
      if (own === null) {
        pasted = setWellLabel(pasted, end, label);
      } else if (own !== label) {
        throw new Error(
          `${labelOf(pasted, labware)} ${well} is already named ${describeValue(own)} here, but ${describeValue(label)} in the copy. Rename one of them, then paste again.`,
        );
      }
    }
  }
  return pasted;
}

// The plan with the copied labware labels given to labware without a label of its own (setLabel, so
// its checks apply), in the copy's order. A labware whose own label is the copy's is left alone;
// one with a different label throws.
function withCopiedLabwareLabels(plan, labwareLabels) {
  let pasted = plan;
  for (const [labware, label] of Object.entries(labwareLabels)) {
    if (!Object.hasOwn(pasted.labwareLabels, labware)) {
      pasted = setLabel(pasted, labware, label);
      continue;
    }
    const own = pasted.labwareLabels[labware];
    if (own !== label) {
      throw new Error(
        `${labware} is labeled ${describeValue(own)} here, but ${describeValue(label)} in the copy. Rename one of them, then paste again.`,
      );
    }
  }
  return pasted;
}

// --- Labware ---

// The names of the labware the plan uses, in its starting contents, in any transfer, or with a
// well label, in the deck's order, e.g. ["Plate", "Res"]. A labware whose wells are only labeled
// counts too (Andy, 2026-11-01), so a tool can bring it out.
export function labwareUsed(plan) {
  const used = new Set(plan.startingContents.map((entry) => entry.labware));
  for (const operation of plan.operationList.listOperations()) {
    used.add(operation.source.labware);
    used.add(operation.destination.labware);
  }
  for (const labware of Object.keys(plan.wellLabels)) {
    used.add(labware);
  }
  return labwareNames().filter((name) => used.has(name));
}

// The label of the labware called `name`, or its name if it has none,
// e.g. labelOf(plan, "Plate") → "Assay plate".
export function labelOf(plan, name) {
  return Object.hasOwn(plan.labwareLabels, name) ? plan.labwareLabels[name] : name;
}

// Returns the plan with the labware called `name` labelled `label`, with spaces at its ends removed.
// A blank label, or the labware's own name, goes back to the name. Giving a labware the label it
// already has returns the plan unchanged. Throws, in this order, if the labware isn't on the deck,
// the label isn't text, or another labware already has that label (counting a labware without a
// label as labelled by its name).
export function setLabel(plan, name, label) {
  // gridOf throws the deck's own message for a labware that isn't on the deck.
  gridOf(name);
  if (typeof label !== "string") {
    throw new Error(`A label must be text, like "Assay plate", but got ${describeValue(label)}.`);
  }
  const trimmed = label.trim();
  // The label the labware will be shown by: its name if the label is blank.
  const newLabel = trimmed === "" ? name : trimmed;
  const other = labwareNames().find(
    (candidate) => candidate !== name && labelOf(plan, candidate) === newLabel,
  );
  if (other !== undefined) {
    throw new Error(
      `${other} already has the label ${describeValue(newLabel)}. Choose a different one.`,
    );
  }
  if (labelOf(plan, name) === newLabel) {
    return plan;
  }
  const labwareLabels =
    newLabel === name
      ? withoutKey(plan.labwareLabels, name)
      : withKey(plan.labwareLabels, name, newLabel);
  return withParts(plan, { labwareLabels });
}

// Returns the plan with its labels replaced by `labels`, an object of labware names and labels,
// e.g. setLabels(plan, { Plate: "Assay plate", Deep: "Drug plate" }); {} removes every label.
// The table is judged as a whole, so swapping two labels works in one step. It's strict, for a table
// already in the plan's own form (such as one read from a plan file): it refuses what setLabel would
// tidy. Throws, in this order, if `labels` isn't an object; then for each entry in turn, if its
// labware isn't on the deck or its label is wrong (checkLabelAsStored); then if two labware would
// show one label.
export function setLabels(plan, labels) {
  if (!isObject(labels)) {
    throw new Error(
      `The labels must be an object of labware names and labels, like { Plate: "Assay plate" }, ` +
        `but got ${describeValue(labels)}.`,
    );
  }
  for (const [name, label] of Object.entries(labels)) {
    // gridOf throws the deck's own message for a labware that isn't on the deck.
    gridOf(name);
    checkLabelAsStored(name, label);
  }
  checkNoSharedLabel(labels);
  // A copy, so freezing the plan doesn't freeze the caller's object.
  return withParts(plan, { labwareLabels: { ...labels } });
}

// --- Well labels ---

// The label of well `end` ({ labware, well }), e.g. "Cond 1", or null if it has none.
// Throws if `end` isn't a well on the deck (deck.checkWell's message).
export function wellLabelOf(plan, end) {
  checkWell(end);
  const labels = plan.wellLabels;
  if (!Object.hasOwn(labels, end.labware) || !Object.hasOwn(labels[end.labware], end.well)) {
    return null;
  }
  return labels[end.labware][end.well];
}

// Returns the plan with well `end` ({ labware, well }) labeled `label`, its spaces at the ends
// removed; a label that's blank after that removes the well's label, and a labware left with no
// labeled wells is left out of wellLabels. Any other text is a label, and labels may repeat.
// Giving the well the label it has, or removing a label it doesn't have, returns the same plan, so
// a caller can tell nothing changed. Throws, in this order, if `end` isn't a well on the deck or
// `label` isn't text.
// e.g. setWellLabel(plan, { labware: "Deep1", well: "A1" }, " Cond 1 ") labels Deep1 A1 "Cond 1".
export function setWellLabel(plan, end, label) {
  checkWell(end);
  if (typeof label !== "string") {
    throw new Error(`A well's label must be text, like "Cond 1", but got ${describeValue(label)}.`);
  }
  const trimmed = label.trim();
  const current = wellLabelOf(plan, end);
  // A blank label stands for "no label", which is null.
  if ((trimmed === "" ? null : trimmed) === current) {
    return plan;
  }
  const { labware, well } = end;
  const labwareWells = plan.wellLabels[labware] ?? {};
  const newWells =
    trimmed === "" ? withoutKey(labwareWells, well) : withKey(labwareWells, well, trimmed);
  const wellLabels =
    Object.keys(newWells).length === 0
      ? withoutKey(plan.wellLabels, labware)
      : withKey(plan.wellLabels, labware, newWells);
  return withParts(plan, { wellLabels });
}

// Returns the plan with its well labels replaced by `labels`, in the form of the plan's wellLabels:
// labware names, each holding well names and labels, e.g. { Deep1: { A1: "Cond 1" } }; {} removes
// every label. It's strict, for a table already in the plan's own form (such as one read from a
// plan file): it refuses what setWellLabel would tidy. Throws, in this order, if `labels` isn't an
// object; then for each labware in turn: it isn't on the deck, its wells aren't an object or are
// empty; then for each of its wells in turn: it isn't on the grid, or its label is wrong
// (checkWellLabelAsStored).
export function setWellLabels(plan, labels) {
  if (!isObject(labels)) {
    throw new Error(
      "The well labels must be an object of labware names, each holding an object of wells and " +
        `labels, like { Deep: { A1: "Cond 1" } }, but got ${describeValue(labels)}.`,
    );
  }
  const copied = {};
  for (const [labware, wells] of Object.entries(labels)) {
    checkLabwareWellLabels(labware, wells);
    // A copy, so freezing the plan doesn't freeze the caller's objects.
    copied[labware] = { ...wells };
  }
  return withParts(plan, { wellLabels: copied });
}

// --- Randomizations ---

// The properties setRandomization can change, in the order it checks them (section 5).
const RANDOMIZATION_CHANGES = ["sources", "fill", "seed", "volume", "settings", "tipType", "probes"];

// Every property of a randomization, as setRandomizations takes them and a plan stores them, in
// order (section 3). The name isn't one of setRandomization's changes: only renameRandomization
// changes it, so copied items, which hold the changes, don't carry it.
const RANDOMIZATION_PROPERTIES = ["id", "name", "beforeId", ...RANDOMIZATION_CHANGES, "stages"];

// The words a randomization's name's messages use: it follows the experiment name's rule
// (checkNameRule, file-writer.md), so its well map's file is named exactly what's typed.
const RANDOMIZATION_NAME_WORDS = Object.freeze({
  subject: "A randomization's name",
  example: "HySoy_dose",
  blank: 'Type a name for the randomization, such as "HySoy_dose".',
});

// A new randomization's name is this and the smallest whole number no randomization has
// (defaultRandomizationName), e.g. "Randomization1".
const DEFAULT_RANDOMIZATION_NAME = "Randomization";

// The properties of a source, and of an entry of a randomization's stages, exactly.
const SOURCE_PROPERTIES = ["labware", "well", "replicates", "filler", "sharesTips"];
const OWNED_STAGE_PROPERTIES = ["labware", "well", "stage"];

// A randomization's values for its first run: what it holds only while it has no stages, null once
// it has (section 3). Exported so plan-file.js checks the same three.
export const FIRST_RUN_PROPERTIES = Object.freeze(["settings", "tipType", "probes"]);

// What a refusal says when an edit would put something inside a randomization's stages, or take its
// first stage's tips (section 5).
const RANDOMIZATION_STAYS_TOGETHER =
  "A randomization's stages stay together: add before its first stage or after its last.";

// The pool's problems (random-pool) that only follow from having no sources or no wells to fill,
// so they aren't listed then (section 3, "Problems").
const FOLLOW_ON_POOL_PROBLEMS = ["replicates-missing", "replicates-invalid", "too-many", "spare-without-filler"];

// Returns { plan, id }: the plan with a new randomization, last in its randomizations, sitting just
// before stage `beforeId` (or last, for null), with no sources, wells to fill or stages, the `seed`
// and `volume` given (each may be null), and, for its first run, the settings of the nearest
// transfer stage and the tips in use just before its place (firstRunStart); and its ID, "r" and one
// more than the largest number in use, e.g. addRandomization(plan, "4", { seed: 37, volume: 50 }) →
// { plan, id: "r1" }. Throws, in this order, if `beforeId` is inside another randomization, isn't a
// stage or null, isn't a place a randomization can sit (section 3), or `seed` or `volume` isn't
// valid.
export function addRandomization(plan, beforeId, { seed = null, volume = null } = {}) {
  checkNotInsideRandomization(plan, beforeId);
  checkRandomizationPlace(plan, beforeId, null);
  checkSeed(seed);
  checkRandomizationVolume(volume);
  const id = nextRandomizationId(plan);
  const randomization = {
    id,
    name: defaultRandomizationName(plan.randomizations),
    beforeId,
    sources: [],
    fill: [],
    seed,
    volume,
    ...firstRunStart(plan, beforeId),
    stages: [],
  };
  return { plan: withParts(plan, { randomizations: [...plan.randomizations, randomization] }), id };
}

// A new randomization's settings and tips for its first run (section 3, "Where a new
// randomization's settings come from"), as { settings, tipType, probes }: the settings of the
// nearest transfer stage to the place before `beforeId` (null: last), as addStage copies them, and
// the tips of the tip group of the stage just before that place (START's at the start of the plan).
function firstRunStart(plan, beforeId) {
  const order = plan.stageOrder;
  const placeIndex = beforeId === null ? order.length : order.indexOf(beforeId);
  const copiedFrom = nearestOfKind(plan, placeIndex, TRANSFER_STAGE_KIND.isOfKind);
  const settings = copiedFrom === undefined ? defaultSettings() : { ...plan.stageList.get(copiedFrom).settings };
  const tips = placeIndex === 0 ? plan.tipChanges[START] : tipsInUseAt(plan, order[placeIndex - 1]);
  return { settings, tipType: tips.tipType, probes: [...tips.probes] };
}

// The randomization with ID `id`, e.g. { id: "r1", beforeId: "4", sources: […], … }, or null.
export function randomizationAt(plan, id) {
  return plan.randomizations.find((randomization) => randomization.id === id) ?? null;
}

// The ID of the randomization that owns stage `stageId`, e.g. "r1", or null if none does.
export function randomizationOf(plan, stageId) {
  const owner = plan.randomizations.find((randomization) =>
    randomization.stages.some((owned) => owned.stage === stageId),
  );
  return owner === undefined ? null : owner.id;
}

// Returns the plan with the randomization's sources, wells to fill, seed, volume, settings, tip
// type and probes replaced by those in `changes` (any of them; the others kept), checked as
// section 3 says, its wells to fill put in deck order and its probes smallest first, e.g.
// setRandomization(plan, "r1", { seed: 38 }). Its stages and where it sits don't change. Settings,
// tip type and probes can be given only while it has no stages (its first run's; section 3). Gives
// back the same plan if nothing changes. Throws, in section 5's order of checks, if there's no such
// randomization or anything is invalid.
export function setRandomization(plan, id, changes) {
  const randomization = checkRandomizationExists(plan, id);
  checkRandomizationChanges(changes);
  const updated = { ...randomization, ...checkedRandomizationValues(changes, randomization) };
  if (sameRandomization(updated, randomization)) {
    return plan;
  }
  return withRandomizationReplaced(plan, updated);
}

// Returns the plan with randomization `id` named `name` (section 3, "Randomizations"), whether or
// not it has run: a name changes no stage, so it never makes a randomization out of date; the same
// plan if it already has exactly that name, e.g. renameRandomization(plan, "r1", "HySoy_dose").
// Throws, in this order, if there's no such randomization, `name` breaks the experiment name's
// rule, or another randomization has it, capitals aside (renaming one to its own name in other
// capitals is allowed).
export function renameRandomization(plan, id, name) {
  const randomization = checkRandomizationExists(plan, id);
  checkRandomizationName(name);
  if (name === randomization.name) {
    return plan;
  }
  const other = plan.randomizations.find(
    (candidate) => candidate.id !== id && sameNameCapitalsAside(candidate.name, name),
  );
  if (other !== undefined) {
    throw new Error(`Another randomization is already named "${other.name}". Choose a different name.`);
  }
  return withRandomizationReplaced(plan, { ...randomization, name });
}

// Returns the plan with randomization `id`, which hasn't run, sitting just before stage `beforeId`
// (or last, for null) instead, e.g. for a caller adding a stage just below it, so it stays above the
// new stage. Throws, in this order, if there's no such randomization, it has stages, `beforeId`
// isn't a stage or null, or it isn't a place a randomization can sit.
export function placeRandomization(plan, id, beforeId) {
  const randomization = checkRandomizationExists(plan, id);
  if (randomization.stages.length > 0) {
    throw new Error("This randomization has run, so it sits where its stages are.");
  }
  checkNotInsideRandomization(plan, beforeId);
  checkRandomizationPlace(plan, beforeId, id);
  if (randomization.beforeId === beforeId) {
    return plan;
  }
  return withRandomizationReplaced(plan, { ...randomization, beforeId });
}

// The randomization's problems, as short messages in section 3's order, e.g.
// ["Drug A needs a number of replicates.", "Type a seed."]; [] if it can run. They're the pool's
// problems (random-pool) in the designer's words, plus its own. Throws if there's no such
// randomization.
export function randomizationProblems(plan, id) {
  const randomization = checkRandomizationExists(plan, id);
  const { sources, fill } = randomization;
  const problems = [];
  if (sources.length === 0) {
    problems.push("Pick at least one source.");
  }
  if (fill.length === 0) {
    problems.push("Pick the wells to fill.");
  }
  if (sources.length > 0 && sources.every((source) => source.filler)) {
    problems.push("Add a source that isn't the filler.");
  }
  // With no sources or no wells to fill, the pool's replicate and well-count problems would only
  // follow from that one, so only its seed problem is listed (section 3, "Problems").
  const poolProblems = findPoolProblems(poolOf(randomization)).filter(
    (problem) => (sources.length > 0 && fill.length > 0) || !FOLLOW_ON_POOL_PROBLEMS.includes(problem.kind),
  );
  for (const problem of poolProblems) {
    const message = poolProblemMessage(plan, randomization, problem);
    if (message !== null) {
      problems.push(message);
    }
  }
  if (randomization.volume === null) {
    problems.push("Set the volume.");
  }
  if (!fillerWellsHoldOneLiquid(randomization, () => contentsBefore(plan, randomization))) {
    problems.push("The filler wells hold different liquids.");
  }
  return problems;
}

// How many of the filler's wells each filler well fills (section 3, "The filler's shares"), as
// [{ index, count }] in sources' order, `index` its place in sources from 0, e.g. three filler
// wells each 750 µL above their dead volume, 100 µL transfers and 18 wells for the filler →
// [{ index: 2, count: 7 }, { index: 3, count: 7 }, { index: 4, count: 4 }]. [] with no filler
// wells; null while the volume or a source's replicates aren't known. Throws if there's no such
// randomization.
export function fillerShares(plan, id) {
  const randomization = checkRandomizationExists(plan, id);
  return sharesOf(randomization, () => contentsBefore(plan, randomization));
}

// True if randomization `id` has run and either has problems now or a run now would give different
// stages (section 3, "Out of date"): a different number of stages, or, for any of them in order, a
// different source well, name, list of transfers (source, destination and volume) or whether it
// starts new tips. Stage IDs
// aren't compared, since a run may make them fresh. The run is a trial on the plan given, which
// never changes. Throws if there's no such randomization.
export function isRandomizationOutOfDate(plan, id) {
  const randomization = checkRandomizationExists(plan, id);
  if (ownedStagesIn(plan, randomization).length === 0) {
    return false;
  }
  if (randomizationProblems(plan, id).length > 0) {
    return true;
  }
  const trial = runRandomization(plan, id);
  return stagesOutline(trial, randomizationAt(trial, id)) !== stagesOutline(plan, randomization);
}

// A source's name (section 3): its well label; otherwise the component it holds most of just before
// the randomization, with " +N" for N others it holds too; otherwise its labware's label and well,
// e.g. "Cond 1", "Drug A +2" or "Deep1 A1". `source` is { labware, well } (other properties are
// ignored). Throws if there's no such randomization, or `source` isn't a well on the deck.
export function sourceName(plan, id, source) {
  const randomization = checkRandomizationExists(plan, id);
  return nameOfSource(plan, () => contentsBefore(plan, randomization), source);
}

// A source's name (sourceName), with what every well holds just before the randomization given by
// `contentsOf`, a function called only when the source has no well label (so a run replays the
// contents once, not once per source), e.g. "Cond 1" or "Drug A +2".
function nameOfSource(plan, contentsOf, source) {
  const label = wellLabelOf(plan, source);
  if (label !== null) {
    return label;
  }
  const components = heldComponents(contentsOf(), source);
  if (components.length === 0) {
    return `${labelOf(plan, source.labware)} ${source.well}`;
  }
  // The first with the most: a later component replaces it only when it holds strictly more.
  let [main] = components[0];
  let mainVolume = components[0][1];
  for (const [name, volume] of components) {
    if (volume > mainVolume) {
      [main, mainVolume] = [name, volume];
    }
  }
  return components.length === 1 ? main : `${main} +${components.length - 1}`;
}

// Returns the plan with randomization `id` run, as one edit (section 3, "Running"): one stage per
// source that gets wells, in source order, named as its source is, moving `volume` from its source to
// each of its wells, with new tips only where a source group starts (sources sharing tips share
// them); stages of sources that no longer get wells removed. Each stage it keeps keeps its settings,
// and each source group its tips; a new stage starts from its neighbor's (steps 3 and 7). Then
// `forAll`'s values (any of sourceMode, sourceMixes, destinationMode, destinationMixes, tipType and
// probes) are set on every stage it owns or every tip change starting one of its source groups
// (step 9), and its own settings, tipType and probes become null (step 10), e.g.
// runRandomization(plan, "r1", { destinationMode: "Fast" }). Throws, in section 5's order,
// `forAll`'s first wrong value's message, then its first problem's message, then step 9's refusals.
export function runRandomization(plan, id, forAll = {}) {
  checkRandomizationExists(plan, id);
  const checkedForAll = checkedSettingsForAll(forAll);
  const problems = randomizationProblems(plan, id);
  if (problems.length > 0) {
    throw new Error(problems[0]);
  }
  checkForAllModesCanMix(checkedForAll);
  const randomization = randomizationAt(plan, id);
  // What its stages were before the run, for the settings and tips of a later run (steps 3 and 7).
  const before = stagesBeforeRun(plan, randomization);
  // Contents just before the randomization, replayed once per run (section 3, step 5).
  const contents = contentsBefore(plan, randomization);
  const runStages = runStagesOf(plan, randomization, contents);
  const kept = keptEntries(plan, randomization, runStages);
  const place = runPlace(plan, randomization);
  const startFor = (runStage) => newStageStart(randomization, before, kept, runStage);
  const added = withNewSourceStages(plan, randomization, runStages, kept, place, startFor);
  let running = withoutUnusedSourceStages(added.plan, id, kept);
  for (const owned of randomizationAt(running, id).stages) {
    const runStage = runStages.find((candidate) => wellKey(candidate.well) === wellKey(owned));
    running = withSourceStageSet(running, randomization, owned, runStage);
  }
  running = withStagesInSourceOrder(running, id);
  const tipsFor = (groups) => sourceGroupTips(randomization, before, added.startedFrom, groups);
  running = withTipsBySourceGroup(running, id, tipsFor);
  running = withRunPlaceNoted(running, id);
  running = withSettingsForAll(running, id, checkedForAll);
  return withRandomizationReplaced(running, {
    ...randomizationAt(running, id),
    settings: null,
    tipType: null,
    probes: null,
  });
}

// Its stages' shared values, for a caller showing a randomization's settings (section 3, "Its
// stages' shared values"): { sourceMode, sourceMixes, destinationMode, destinationMixes, tipType,
// probeCount }. Once it has stages, each is the value every one of its stages (or every tip change
// starting one of its source groups) shares, or null where they differ; a mode is also null when
// any stage's end isn't one of the modes. With no stages, its own settings', tipType and number of
// probes. e.g. stages aspirating Medium, Medium and Slow, each dispensing Fast without mixing, on
// BC230 4 probes → { sourceMode: null, sourceMixes: false, destinationMode: "Fast",
// destinationMixes: false, tipType: "BC230", probeCount: 4 }. Throws if there's no randomization `id`.
export function randomizationStageValues(plan, id) {
  const randomization = checkRandomizationExists(plan, id);
  const owned = ownedStagesIn(plan, randomization);
  if (owned.length === 0) {
    const { settings } = randomization;
    return {
      sourceMode: modeOf("source", settings),
      sourceMixes: settings.sourceMix !== null,
      destinationMode: modeOf("destination", settings),
      destinationMixes: settings.destinationMix !== null,
      tipType: randomization.tipType,
      probeCount: randomization.probes.length,
    };
  }
  const settingsOf = owned.map(({ stage }) => plan.stageList.get(stage).settings);
  const groupTips = owned
    .filter(({ stage }) => isFirstOfTipGroup(plan, stage))
    .map(({ stage }) => tipsInUseAt(plan, stage));
  return {
    sourceMode: sharedValue(settingsOf.map((settings) => modeOf("source", settings))),
    sourceMixes: sharedValue(settingsOf.map((settings) => settings.sourceMix !== null)),
    destinationMode: sharedValue(settingsOf.map((settings) => modeOf("destination", settings))),
    destinationMixes: sharedValue(settingsOf.map((settings) => settings.destinationMix !== null)),
    tipType: sharedValue(groupTips.map((tips) => tips.tipType)),
    probeCount: sharedValue(groupTips.map((tips) => tips.probes.length)),
  };
}

// Returns the plan without randomization `id` and every stage it owns, as one edit. Tip changes its
// runs added elsewhere stay: the tool never takes tips away by itself. Throws if there's no such
// randomization, or its stages are all the plan's stages (a plan needs at least one).
export function removeRandomization(plan, id) {
  const randomization = checkRandomizationExists(plan, id);
  if (!canRemoveRandomization(plan, id)) {
    throw new Error(
      "This randomization's stages are all the plan's stages, and a plan needs at least one. " +
        "Add a stage outside it first.",
    );
  }
  let removed = withParts(plan, {
    randomizations: plan.randomizations.filter((candidate) => candidate.id !== id),
  });
  for (const owned of ownedStagesIn(plan, randomization)) {
    removed = removeStageOfAnyOwner(removed, owned.stage);
  }
  return removed;
}

// True unless randomization `id`'s stages are all the plan's stages; false if there's no such
// randomization.
export function canRemoveRandomization(plan, id) {
  const randomization = randomizationAt(plan, id);
  if (randomization === null) {
    return false;
  }
  return ownedStagesIn(plan, randomization).length < plan.stageOrder.length;
}

// Returns the plan with its randomizations replaced by `randomizations`, each in the form of
// section 3, stages included, for a list already in the plan's own form, such as one read from a
// plan file. Strict: nothing is tidied. Throws, in section 5's order of checks, prefixed
// "Randomization N: " where the message is about one randomization.
export function setRandomizations(plan, randomizations) {
  if (!Array.isArray(randomizations)) {
    throw new Error(`The randomizations must be a list, but got ${describeValue(randomizations)}.`);
  }
  const copied = randomizations.map((randomization, index) =>
    checkedStoredRandomization(plan, randomization, index + 1),
  );
  checkRandomizationIdsUnique(copied);
  checkRandomizationNamesUnique(copied);
  checkStagesOwnedOnce(copied);
  const updated = withParts(plan, { randomizations: copied });
  checkStoredPlaces(updated);
  return updated;
}

// --- Randomizations: sources sharing tips ---

// The source groups of `sources` (section 3, "Sharing tips"): lists of indexes into `sources`, a group
// starting at each source whose sharesTips is false (and at the first source, whatever its
// sharesTips), e.g. sharesTips false, true, true, false, true → [[0, 1, 2], [3, 4]]; [] for no
// sources. `sources` is any list of objects each with a sharesTips of true or false. Throws if it
// isn't one.
export function sourceGroups(sources) {
  checkSourceList(sources);
  return groupsOfSources(sources);
}

// Returns `sources` with source `index` sharing the tips before it (`shares` true: it joins the group
// above) or starting new tips (false: it splits its group there), the first source always false;
// the same list if nothing differs, e.g. setSourceSharesTips(sources, 2, true). Entries whose
// sharesTips doesn't change are the same objects. Throws, in this order, if `sources` isn't a list
// of objects each with sharesTips true or false, there's no source at `index`, `shares` isn't true
// or false, or the first source is set to share.
export function setSourceSharesTips(sources, index, shares) {
  checkSourceList(sources);
  checkSourceIndex(sources, index);
  if (typeof shares !== "boolean") {
    throw new Error(`Whether a source shares tips must be true or false, but got ${describeValue(shares)}.`);
  }
  if (index === 0 && shares) {
    throw new Error(
      "The first source always starts on new tips, so it can't share tips: a randomization never " +
        "shares tips with stages outside it.",
    );
  }
  const values = sources.map((source, place) => (place === index ? shares : source.sharesTips));
  return sourcesArranged(sources, [...sources], values);
}

// Returns `sources` with the source at `from` moved to `place`, a place in the list's source groups
// before the move, by the container rule (section 3, "Sharing tips"): { kind: "between", index }
// gives it new tips of its own, just before group `index`; { kind: "inGroup", index, position } puts
// it in group `index` just before its source at `position`, sharing that group's tips (at the
// group's top it starts the group, and the old first shares). A group it leaves keeps its tips. The
// same list if nothing differs, e.g. with groups [[0, 1], [2, 3]], moveSource(sources, 3,
// { kind: "inGroup", index: 0, position: 1 }) gives sources 0, 3, 1, 2 with 3 and 1 sharing 0's
// tips. Throws, in this order, if the list, `from`, the place's form and range, or its position
// isn't valid.
export function moveSource(sources, from, place) {
  checkSourceList(sources);
  checkSourceIndex(sources, from);
  const groups = groupsOfSources(sources);
  checkSourcePlace(groups, place);
  const moved = sources[from];
  const values = new Map(sources.map((source, index) => [source, index === 0 ? false : source.sharesTips]));
  // Taking it out: a group it starts keeps its tips, handed to the source just after it.
  const next = sources[from + 1];
  if (!values.get(moved) && next !== undefined && values.get(next)) {
    values.set(next, false);
  }
  const remaining = sources.filter((source) => source !== moved);
  const { at, shares, startsGroup } = sourcePlaceInRemaining(sources, groups, remaining, from, place);
  if (startsGroup !== null) {
    values.set(startsGroup, true);
  }
  values.set(moved, shares);
  const order = [...remaining.slice(0, at), moved, ...remaining.slice(at)];
  return sourcesArranged(sources, order, order.map((source) => values.get(source)));
}

// Returns `sources` without those at `indexes` (each once, in any order), each group they leave
// keeping its tips: the first source left of a group whose first was taken out starts it. The first
// source left is always false. The same list if nothing differs, e.g. removeSources(sources, []).
// Throws if the list isn't valid, or `indexes` isn't a list of its indexes, each once.
export function removeSources(sources, indexes) {
  checkSourceList(sources);
  checkSourceIndexes(sources, indexes);
  const removing = new Set(indexes);
  const order = [];
  const values = [];
  let groupStartRemoved = false;
  sources.forEach((source, index) => {
    const startsGroup = index === 0 || !source.sharesTips;
    if (removing.has(index)) {
      groupStartRemoved = groupStartRemoved || startsGroup;
      return;
    }
    order.push(source);
    values.push(startsGroup || groupStartRemoved ? false : source.sharesTips);
    groupStartRemoved = false;
  });
  return sourcesArranged(sources, order, values);
}

// How many sets of new tips a run of randomization `id` now would load (section 3, "Sets of new tips
// a run makes"): the tip groups among the stages a trial run gives it, e.g. A1, A2 and A3 sharing and
// the filler on new tips → 2; null while it has problems. The plan given never changes. Throws if
// there's no such randomization.
export function tipSetsToMake(plan, id) {
  checkRandomizationExists(plan, id);
  if (randomizationProblems(plan, id).length > 0) {
    return null;
  }
  const trial = runRandomization(plan, id);
  return randomizationAt(trial, id).stages.filter((owned) => isFirstOfTipGroup(trial, owned.stage)).length;
}

// --- Transfer tables ---

// Every property of a transfer table, as setTransferTables takes them (section 3, "Transfer
// tables"); a draft's; and an entry of a transfer table's stages.
const TRANSFER_TABLE_PROPERTIES = ["id", "table", "sources", "stages"];
const DRAFT_PROPERTIES = ["table", "sources"];
const TABLE_STAGE_PROPERTIES = ["component", "stage"];

// What a refusal says when an edit would put something inside a transfer table, or take its first
// stage's tips (section 5).
const TRANSFER_TABLE_STAYS_TOGETHER =
  "A transfer table's stages stay together, each on its own tips: add before its first stage or after its last.";

// A table's amount: digits with at most one decimal point, no sign and no exponent, once commas
// (thousands separators) are removed, e.g. "190", "2.5", ".5" and "190." (section 3, "Reading").
const AMOUNT_PATTERN = /^(?:\d+(?:\.\d*)?|\.\d+)$/;

// The table read against the plan (section 3, "Reading the table"): { columns, problems }, each
// column { column, component, isComponent, labelWells, amounts } for a header naming a component or
// a well label (`component` the name, whichever it is; amounts above 0 only, each { row, label,
// wells, volume }, wells in deck order), and each problem { row, column, message }, in reading
// order. Throws if `table` isn't in its form, e.g. readTransferTable(plan, [["Dest Well Label",
// "Media"], ["Control", "190"]]) → { columns: [{ column: 1, component: "Media", isComponent: true,
// labelWells: [], amounts: [{ row: 1, label: "Control", wells: […], volume: 190 }] }], problems: [] }.
export function readTransferTable(plan, table) {
  checkTableForm(table);
  return readCheckedTable(plan, table);
}

// The wells holding only `component` at Start (their starting contents name no other), in deck
// order, each { labware, well }, e.g. [{ labware: "Res1", well: "1" }]; [] if none. A column named
// by a component draws from these, never from a well holding a mix (Andy, 2026-11-05), unless the
// well carries its name as a label (sourceWellsOf). Throws if there's no such component.
export function stockWellsOf(plan, component) {
  checkComponentExists(plan, component);
  return plan.startingContents
    .filter((entry) => {
      const names = Object.keys(entry.components);
      return names.length === 1 && names[0] === component;
    })
    .map(endOf)
    .sort((first, second) => deckOrderIndex(first) - deckOrderIndex(second));
}

// The wells a transfer table column named `name` (trimmed) may draw from (section 3, "A column's
// source wells"; Andy, 2026-11-06): its stock wells if it's a component, then the wells labeled
// `name` not already listed, each in deck order, each { labware, well }; [] if it's neither. What a
// labeled well holds isn't checked: it may hold a mix, or nothing yet. E.g. Media in Res1 1 and
// Res1 2, and Deep1 B1 labeled "Media" → [Res1 1, Res1 2, Deep1 B1]. Throws if `name` isn't text or
// is blank.
export function sourceWellsOf(plan, name) {
  if (typeof name !== "string" || name.trim() === "") {
    throw new Error(`A column's name must be a component or a well label, but got ${describeValue(name)}.`);
  }
  const trimmed = name.trim();
  const stock = hasComponentNamed(plan, trimmed) ? stockWellsOf(plan, trimmed) : [];
  const listed = new Set(stock.map(wellKey));
  const labeled = (wellsByLabelOf(plan).get(trimmed) ?? []).filter((end) => !listed.has(wellKey(end)));
  return [...stock, ...labeled.map(endOf)];
}

// The draft's problems (section 3, "A draft"), each { row, column, message } (row and column null
// for the problems found after reading), in order; [] if it can be added or updated before stage
// `at` (or at the end, for null). Throws if the draft isn't in its form, or `at` isn't a stage or
// null, e.g. transferTableProblems(plan, { table, sources: {} }, null) → [{ row: null, column:
// null, message: "Choose a well for Media to draw from." }].
export function transferTableProblems(plan, draft, at) {
  const checked = checkedDraft(plan, draft);
  checkAt(plan, at);
  return draftProblems(plan, checked);
}

// How the transfers of the column named `name` (a component or a well label) split among its
// source wells (section 3, "A column's transfers"), [{ well, count }] in its sources' order, from
// what each holds just before stage `at` (null: after every stage), e.g. [{ well: Res1 1, count: 5
// }, { well: Res1 2, count: 7 }]. Other problems in the draft don't stop it, and its wells needn't
// be source wells. Throws if the draft or `at` isn't in its form, then if the column has no amount,
// then if it has no wells.
export function sourceSplit(plan, draft, name, at) {
  const checked = checkedDraft(plan, draft);
  checkAt(plan, at);
  const column = readCheckedTable(plan, checked.table).columns.find((candidate) => candidate.component === name);
  const shown = columnNameShown(plan, name);
  if (column === undefined || column.amounts.length === 0) {
    throw new Error(`${shown} has no column with an amount in this table.`);
  }
  if (!Object.hasOwn(checked.sources, name)) {
    throw new Error(`Choose a well for ${shown} to draw from.`);
  }
  const wells = checked.sources[name];
  const drawsFrom = sourceIndexes(columnTransfers(column), wells, contentsBeforeStage(plan, at));
  return wells.map((well, index) => ({
    well: endOf(well),
    count: drawsFrom.filter((drawn) => drawn === index).length,
  }));
}

// The stages adding or updating the draft would give (section 3, "What the stages will be"), one per
// column with an amount, in column order: { component, stage, transfers, settings, tips }, `stage`
// the ID of the stage it keeps or null for a new one. With `id` (a transfer table in the plan),
// `at` is ignored and is that table's first stage; `renamedFrom` maps new component names to old
// ones, so a renamed column keeps its stage (section 3, "Settings and tips"). Throws if there's no
// transfer table `id`, the draft isn't in its form, `at` isn't a stage or null, or the draft has
// problems (the first one's message).
// e.g. transferTableStages(plan, draft, null) → [{ component: "Media", stage: null, … }].
export function transferTableStages(plan, draft, at, { id = null, renamedFrom = {} } = {}) {
  const transferTable = id === null ? null : checkTransferTableExists(plan, id);
  const checked = checkedDraft(plan, draft);
  checkRenamedFrom(renamedFrom);
  if (transferTable === null) {
    checkAt(plan, at);
  }
  const place = transferTable === null ? at : transferTable.stages[0].stage;
  return stagesForDraft(plan, checked, place, transferTable, renamedFrom);
}

// Returns { plan, id }: the plan with a new transfer table made from `draft`, its stages just before
// stage `beforeId` (or last, for null), each on new tips, as one edit (section 3, "Adding"); `id` is
// "t" and one more than the largest number in use. Throws, in section 5's order, if the draft isn't
// in its form, `beforeId` isn't a stage or null, is inside a transfer table, isn't a place a
// transfer table can sit, or the draft has problems (the first one's message).
// e.g. addTransferTable(plan, { table, sources: { Media: [{ labware: "Res1", well: "1" }] } }, null).
export function addTransferTable(plan, draft, beforeId) {
  const checked = checkedDraft(plan, draft);
  checkTransferTablePlace(plan, beforeId);
  const entries = stagesForDraft(plan, checked, beforeId, null, {});
  let adding = plan;
  const stages = [];
  for (const entry of entries) {
    const added = addStageWithNewTips(adding, beforeId);
    adding = withNewTableStageSet(added.plan, added.id, entry);
    stages.push({ component: entry.component, stage: added.id });
  }
  const id = nextTransferTableId(plan.transferTables);
  const transferTable = { id, table: checked.table, sources: checked.sources, stages };
  return { plan: withParts(adding, { transferTables: [...adding.transferTables, transferTable] }), id };
}

// Returns the plan with transfer table `id` remade from `draft`, as one edit (section 3,
// "Updating"): new columns' stages added, cleared columns' stages removed, kept stages given their
// column's transfers (and renamed, if kept through `renamedFrom`), its stages put in column order,
// each on its own tips, and its table and sources set. Gives back the same plan if nothing would
// change. Throws if there's no such transfer table, the draft isn't in its form, or it has problems.
// e.g. updateTransferTable(plan, "t1", draft, { renamedFrom: { DMEM: "Media" } }).
export function updateTransferTable(plan, id, draft, { renamedFrom = {} } = {}) {
  const transferTable = checkTransferTableExists(plan, id);
  const checked = checkedDraft(plan, draft);
  checkRenamedFrom(renamedFrom);
  const first = transferTable.stages[0].stage;
  const entries = stagesForDraft(plan, checked, first, transferTable, renamedFrom);
  const order = plan.stageOrder;
  const place = order[order.indexOf(transferTable.stages.at(-1).stage) + 1] ?? null;
  const sittingAbove = new Set(
    plan.randomizations
      .filter((randomization) => randomization.stages.length === 0 && randomization.beforeId === first)
      .map((randomization) => randomization.id),
  );
  let updating = plan;
  const stageIds = entries.map((entry) => entry.stage);
  entries.forEach((entry, index) => {
    if (entry.stage === null) {
      const added = addStageWithNewTips(updating, place);
      updating = withNewTableStageSet(added.plan, added.id, entry);
      stageIds[index] = added.id;
    }
  });
  for (const owned of transferTable.stages) {
    if (!stageIds.includes(owned.stage)) {
      updating = removeStageOfAnyOwner(updating, owned.stage);
    }
  }
  entries.forEach((entry) => {
    if (entry.stage !== null) {
      updating = withKeptTableStageSet(updating, entry);
    }
  });
  updating = withStagesReordered(updating, stageIds);
  entries.forEach((entry, index) => {
    updating = withOwnTipsAt(updating, stageIds[index], entry.tips);
  });
  updating = withRandomizationsAboveTable(updating, sittingAbove, stageIds);
  const updated = {
    ...transferTable,
    table: checked.table,
    sources: checked.sources,
    stages: entries.map((entry, index) => ({ component: entry.component, stage: stageIds[index] })),
  };
  updating = withParts(updating, {
    transferTables: updating.transferTables.map((candidate) => (candidate.id === id ? updated : candidate)),
  });
  return samePlanContents(plan, updating) ? plan : updating;
}

// The transfer table with ID `id`, e.g. { id: "t1", table: […], sources: {…}, stages: […] }, or null.
export function transferTableAt(plan, id) {
  return plan.transferTables.find((transferTable) => transferTable.id === id) ?? null;
}

// The ID of the transfer table that owns stage `stageId`, e.g. "t1", or null if none does.
export function transferTableOf(plan, stageId) {
  const owner = transferTableOwning(plan, stageId);
  return owner === null ? null : owner.id;
}

// True if transfer table `id`'s draft (its table and sources) has problems now, or would give
// different stages now: a different number, or, for any stage in order, a different component or
// different transfers (each one's source, destination and volume), compared ignoring their order,
// since the Biomek orders a stage's transfers itself. Settings and tips aren't compared: they're
// the user's (section 3, "Out of date"). Throws if there's no such transfer table.
export function isTransferTableOutOfDate(plan, id) {
  const transferTable = checkTransferTableExists(plan, id);
  const draft = { table: transferTable.table, sources: transferTable.sources };
  if (draftProblems(plan, draft).length > 0) {
    return true;
  }
  const entries = stagesForDraft(plan, draft, transferTable.stages[0].stage, transferTable, {});
  const wouldMake = entries.map((entry) => ({
    component: entry.component,
    transfers: transfersAsMultiset(entry.transfers),
  }));
  const made = transferTable.stages.map((owned) => ({
    component: owned.component,
    transfers: transfersAsMultiset(transfersIn(plan, owned.stage)),
  }));
  return JSON.stringify(wouldMake) !== JSON.stringify(made);
}

// Returns the plan without transfer table `id` and every stage it owns, as one edit. Tip changes on
// the stage after it stay; a randomization without stages sitting before its first stage then sits
// before the stage just after it, as removeStage moves it. Throws if there's no such transfer table,
// or its stages are all the plan's stages.
export function removeTransferTable(plan, id) {
  const transferTable = checkTransferTableExists(plan, id);
  if (!canRemoveTransferTable(plan, id)) {
    throw new Error(
      "This transfer table's stages are all the plan's stages, and a plan needs at least one. " +
        "Add a stage outside it first.",
    );
  }
  let removed = withParts(plan, {
    transferTables: plan.transferTables.filter((candidate) => candidate.id !== id),
  });
  for (const owned of transferTable.stages) {
    removed = removeStageOfAnyOwner(removed, owned.stage);
  }
  return removed;
}

// True unless transfer table `id`'s stages are all the plan's stages; false if there's no such
// transfer table.
export function canRemoveTransferTable(plan, id) {
  const transferTable = transferTableAt(plan, id);
  return transferTable !== null && transferTable.stages.length < plan.stageOrder.length;
}

// Returns the plan with its transfer tables replaced by `transferTables`, each in the form of
// section 3, for a list already in the plan's own form, such as one read from a plan file. Strict:
// nothing is tidied. Throws, in section 5's order of checks, prefixed "Transfer table N: " where the
// message is about one transfer table's values.
export function setTransferTables(plan, transferTables) {
  if (!Array.isArray(transferTables)) {
    throw new Error(`The transfer tables must be a list, but got ${describeValue(transferTables)}.`);
  }
  const copied = transferTables.map((transferTable, index) =>
    checkedStoredTransferTable(plan, transferTable, index + 1),
  );
  checkTransferTableIdsUnique(copied);
  checkTableStagesOwnedOnce(plan, copied);
  checkNoRandomizationInsideTable(plan, copied);
  return withParts(plan, { transferTables: copied });
}

// --- Transfer tables: helpers ---

// Throws unless `table` is a non-empty list of rows, each a non-empty list of the same number of
// cells, each text, naming the value, or the first row or cell that's wrong (section 5), e.g.
// 'A transfer table must be a list of rows, each a list of the same number of cells, each text, but
// row 3 has 4 cells and row 1 has 5.' `kind` names the table at the start of the message: a stock
// table has the same form (section 3, "Stock tables"), e.g. checkTableForm(5, "A stock table").
function checkTableForm(table, kind = "A transfer table") {
  const start = `${kind} must be a list of rows, each a list of the same number of cells, each text, but `;
  // [] is shown as itself, since describeValue calls any list "a list".
  const shown = (value) => (Array.isArray(value) && value.length === 0 ? "[]" : describeValue(value));
  if (!Array.isArray(table) || table.length === 0) {
    throw new Error(`${start}got ${shown(table)}.`);
  }
  table.forEach((row, index) => {
    if (!Array.isArray(row) || row.length === 0) {
      throw new Error(`${start}row ${index + 1} is ${shown(row)}.`);
    }
    const width = table[0].length;
    if (row.length !== width) {
      throw new Error(
        `${start}row ${index + 1} has ${row.length} ${row.length === 1 ? "cell" : "cells"} and row 1 has ${width}.`,
      );
    }
    // findIndex, not find: a hole in the list would read as "none found".
    const badCell = row.findIndex((cell) => typeof cell !== "string");
    if (badCell !== -1) {
      throw new Error(`${start}row ${index + 1}, cell ${badCell + 1} is ${describeValue(row[badCell])}.`);
    }
  });
}

// readTransferTable for a table already in its form.
function readCheckedTable(plan, table) {
  const problems = [];
  const wellsByLabel = wellsByLabelOf(plan);
  const columns = amountColumnsOf(plan, table, wellsByLabel, problems);
  const labelsAbove = new Set();
  for (let row = 1; row < table.length; row += 1) {
    const cells = table[row];
    // A fully blank row fills nothing and is no problem (stray empty lines are harmless).
    if (cells.every((cell) => cell.trim() === "")) {
      continue;
    }
    const label = cells[0].trim();
    const labelProblem = rowLabelProblem(label, row, labelsAbove, wellsByLabel);
    if (label !== "") {
      labelsAbove.add(label);
    }
    if (labelProblem !== null) {
      problems.push({ row, column: 0, message: labelProblem });
      continue;
    }
    for (const entry of columns) {
      const text = cells[entry.column].trim();
      const volume = amountOf(text);
      if (volume === null) {
        problems.push({
          row,
          column: entry.column,
          message: `${label}, ${entry.component}: “${text}” isn't an amount in µL.`,
        });
      } else if (volume > 0) {
        entry.amounts.push({ row, label, wells: wellsByLabel.get(label).map(endOf), volume });
      }
    }
  }
  return { columns, problems };
}

// The amount columns of `table`'s header, left to right, each { column, component, isComponent,
// labelWells, amounts: [] } for a header naming a component or a well label (or both; Andy,
// 2026-11-06), matched exactly, not named by a column to its left: `component` is the name,
// `isComponent` whether it's a component, `labelWells` the wells with it as their label, in deck
// order (from `wellsByLabel`, wellsByLabelOf). The header's problems are pushed onto `problems`, in
// order.
function amountColumnsOf(plan, table, wellsByLabel, problems) {
  const names = new Set(plan.components.map((component) => component.name));
  const columns = [];
  const header = table[0];
  for (let column = 1; column < header.length; column += 1) {
    const name = header[column].trim();
    let message = null;
    if (name === "") {
      const hasAmount = table.slice(1).some((row) => row[column].trim() !== "");
      message = hasAmount ? `Column ${column + 1} has amounts but no component or label.` : null;
    } else if (!names.has(name) && !wellsByLabel.has(name)) {
      message = `“${name}” isn't a component or a well label in the plan.`;
    } else if (columns.some((entry) => entry.component === name)) {
      message = `“${name}” is in more than one column. Each component or label gets one column.`;
    } else {
      columns.push({
        column,
        component: name,
        isComponent: names.has(name),
        labelWells: (wellsByLabel.get(name) ?? []).map(endOf),
        amounts: [],
      });
    }
    if (message !== null) {
      problems.push({ row: 0, column, message });
    }
  }
  return columns;
}

// The problem with row `row`'s label (trimmed), or null: blank, a row above's (`labelsAbove`), or a
// label no well has (`wellsByLabel`, from wellsByLabelOf).
function rowLabelProblem(label, row, labelsAbove, wellsByLabel) {
  if (label === "") {
    return `Row ${row + 1} has no well label.`;
  }
  if (labelsAbove.has(label)) {
    return `“${label}” is in more than one row.`;
  }
  if (!wellsByLabel.has(label)) {
    return `No well is labeled “${label}”.`;
  }
  return null;
}

// The µL a cell's trimmed `text` adds: 0 for blank, the number for an amount (commas removed
// first), or null if it isn't one, e.g. "1,500" → 1500, "" → 0, "5 µL" → null.
function amountOf(text) {
  const digits = text.replaceAll(",", "");
  if (digits === "") {
    return 0;
  }
  return AMOUNT_PATTERN.test(digits) ? Number(digits) : null;
}

// Each well label in the plan, mapped to its wells in deck order, e.g. Map { "Control" → [Plate1 A1,
// Plate1 A2] }.
function wellsByLabelOf(plan) {
  const byLabel = new Map();
  for (const [labware, wells] of Object.entries(plan.wellLabels)) {
    for (const [well, label] of Object.entries(wells)) {
      const labeled = byLabel.get(label) ?? [];
      labeled.push({ labware, well });
      byLabel.set(label, labeled);
    }
  }
  for (const wells of byLabel.values()) {
    wells.sort((first, second) => deckOrderIndex(first) - deckOrderIndex(second));
  }
  return byLabel;
}

// A copy of `draft`, checked (section 5's order): an object with exactly table and sources, then the
// table's form, then the sources' form (checkedTableSources).
function checkedDraft(plan, draft) {
  if (!hasExactly(draft, DRAFT_PROPERTIES)) {
    throw new Error(
      `A transfer table's draft must be an object with exactly "table" and "sources", but got ${describeValue(draft)}.`,
    );
  }
  checkTableForm(draft.table);
  return {
    table: draft.table.map((row) => [...row]),
    sources: checkedTableSources(plan, draft.sources),
  };
}

// A copy of a transfer table's `sources`, checked: an object; then each key in order: not blank,
// its list, its wells each on the deck, none twice. Each well is copied as { labware, well }. A key
// is a column's name, a component's or a well label's (Andy, 2026-11-06), so it isn't checked
// against the plan: one naming nothing is kept, unused, and its column reads as a problem.
function checkedTableSources(plan, sources) {
  // The form message, naming the value that's wrong.
  const formError = (value) =>
    new Error(
      "A transfer table's sources must be an object of names (a component or a well label), each with a " +
        `list of wells, like { Media: [{ labware: "Res1", well: "1" }] }, but got ${describeValue(value)}.`,
    );
  if (!isObject(sources)) {
    throw formError(sources);
  }
  const copied = {};
  for (const [component, wells] of Object.entries(sources)) {
    if (component.trim() === "") {
      throw formError(component);
    }
    if (!Array.isArray(wells)) {
      throw formError(wells);
    }
    if (wells.length === 0) {
      throw new Error(`${component}'s source wells are empty. List at least one, or leave ${component} out.`);
    }
    wells.forEach((end, index) => withPrefix(`${component}'s source well ${index + 1}: `, () => checkWell(end)));
    checkNoWellTwice(wells, (where) => `${where} is one of ${component}'s source wells twice. List each once.`);
    copied[component] = wells.map(endOf);
  }
  return copied;
}

// Throws unless `at` is a stage of the plan or null: 'There's no stage "9" in the plan.'
function checkAt(plan, at) {
  if (at !== null && !plan.stageList.has(at)) {
    throw new Error(`There's no stage ${describeValue(at)} in the plan.`);
  }
}

// Throws unless `renamedFrom` is an object (of new component names and old ones). Not in section 5:
// a caller builds it, as it builds a draft's sources.
function checkRenamedFrom(renamedFrom) {
  if (!isObject(renamedFrom)) {
    throw new Error(
      "renamedFrom must be an object of new component names and old ones, like { DMEM: \"Media\" }, " +
        `but got ${describeValue(renamedFrom)}.`,
    );
  }
}

// The problems of a checked draft (transferTableProblems, after its form and `at`).
function draftProblems(plan, draft) {
  const { columns, problems } = readCheckedTable(plan, draft.table);
  if (problems.length > 0) {
    return problems;
  }
  const making = columns.filter((column) => column.amounts.length > 0);
  if (making.length === 0) {
    return [draftProblem("The table adds nothing: every amount is blank or 0.")];
  }
  const filled = new Set(making.flatMap((column) => column.amounts.flatMap((amount) => amount.wells.map(wellKey))));
  return making
    .map((column) => ({ column: column.column, message: columnSourceProblem(plan, draft, column, filled) }))
    .filter((problem) => problem.message !== null)
    .map((problem) => draftProblem(problem.message, problem.column));
}

// A draft's problem found after reading the table: { row: null, column, message }, `column` the
// index of the column whose sources it's about, or null (section 3, "A draft").
function draftProblem(message, column = null) {
  return { row: null, column, message };
}

// The first problem with the sources of `column` (a column of readTransferTable) in `draft`, or
// null: no source well, no wells chosen, a well that isn't a source well (sourceWellsOf), or a well
// the table fills (`filled`, wellKeys), the last two naming the first such well in its list.
function columnSourceProblem(plan, draft, column, filled) {
  const name = column.component;
  const shown = columnNameShown(plan, name);
  const allowed = new Set(sourceWellsOf(plan, name).map(wellKey));
  if (allowed.size === 0) {
    // Only a component can have no source wells (a label always has its wells), so the name is a
    // component's, shown unquoted as components are.
    return `No well holds only ${name} at Start. Fill one with ${name} at Start first, or label the well to draw from “${name}”.`;
  }
  if (!Object.hasOwn(draft.sources, name)) {
    return `Choose a well for ${shown} to draw from.`;
  }
  const wells = draft.sources[name];
  const notSource = wells.find((end) => !allowed.has(wellKey(end)));
  if (notSource !== undefined) {
    return notSourceMessage(column, wellText(notSource));
  }
  const alsoFilled = wells.find((end) => filled.has(wellKey(end)));
  if (alsoFilled !== undefined) {
    return `${wellText(alsoFilled)} is both a source of ${shown} and a well the table fills. Choose another well.`;
  }
  return null;
}

// Why `column` (a column of readTransferTable) can't draw from the well named `where`, worded for
// what its name is: a component only, a well label only, or both (section 3, "A draft"), e.g.
// 'Res1 1 isn't labeled “Premix”, so “Premix” can't draw from it.'
function notSourceMessage(column, where) {
  const name = column.component;
  if (!column.isComponent) {
    return `${where} isn't labeled “${name}”, so “${name}” can't draw from it.`;
  }
  if (column.labelWells.length === 0) {
    return `${where} doesn't hold only ${name} at Start, so ${name} can't draw from it.`;
  }
  return `${where} doesn't hold only ${name} at Start and isn't labeled “${name}”, so ${name} can't draw from it.`;
}

// A column's name as messages show it (section 3, "Naming a column in messages"): a component's
// as it is, any other in curly quotes, as labels are, e.g. "Media", "“Premix”".
function columnNameShown(plan, name) {
  return hasComponentNamed(plan, name) ? name : `“${name}”`;
}

// True if the plan has a component called `name` (exactly), e.g. hasComponentNamed(plan, "Media")
// → true. Never throws.
export function hasComponentNamed(plan, name) {
  return plan.components.some((component) => component.name === name);
}

// A column's transfers, without their sources: one per amount and well, rows in table order and
// each row's wells in deck order, e.g. [{ destination: Plate1 A1, volume: 190 }, …].
function columnTransfers(column) {
  return column.amounts.flatMap((amount) =>
    amount.wells.map((destination) => ({ destination, volume: amount.volume })),
  );
}

// For each of `transfers` in order, the index in `wells` of the well it draws from (section 3, "A
// column's transfers"): each well gives whole transfers until the next would draw more than it has
// left above its dead volume (from `contents`, a ContentsSnapshot), then the next takes over, never
// going back; the last takes the rest. NEGLIGIBLE_MICROLITERS allows for arithmetic leftovers.
function sourceIndexes(transfers, wells, contents) {
  const left = wells.map((end) => contents.usableVolumeOf(end.labware, end.well));
  let current = 0;
  return transfers.map((transfer) => {
    while (current < wells.length - 1 && transfer.volume > left[current] + NEGLIGIBLE_MICROLITERS) {
      current += 1;
    }
    left[current] -= transfer.volume;
    return current;
  });
}

// The stages a checked draft gives, its stages going before stage `at` (transferTableStages), for
// `transferTable` (null for a new one). Throws the first problem's message if it has any.
function stagesForDraft(plan, draft, at, transferTable, renamedFrom) {
  const problems = draftProblems(plan, draft);
  if (problems.length > 0) {
    throw new Error(problems[0].message);
  }
  const making = readCheckedTable(plan, draft.table).columns.filter((column) => column.amounts.length > 0);
  const contents = contentsBeforeStage(plan, at);
  const kept = keptTableStages(making, transferTable === null ? [] : transferTable.stages, renamedFrom);
  const entries = [];
  making.forEach((column, index) => {
    const stage = kept[index];
    const wells = draft.sources[column.component];
    const destinations = columnTransfers(column);
    const drawsFrom = sourceIndexes(destinations, wells, contents);
    const transfers = destinations.map((transfer, place) => ({
      source: endOf(wells[drawsFrom[place]]),
      destination: endOf(transfer.destination),
      volume: transfer.volume,
    }));
    const { settings, tips } = settingsAndTipsFor(plan, stage, entries.at(-1), at);
    entries.push({ component: column.component, stage, transfers, settings: { ...settings }, tips: copiedTips(tips) });
  });
  return entries;
}

// The stage each of `making` (columns with an amount) keeps from `owned` (a transfer table's
// stages), or null: its component's stage; else, through `renamedFrom`, the stage of the component
// it was renamed from, if no other column keeps it (section 3, "Settings and tips").
function keptTableStages(making, owned, renamedFrom) {
  const byComponent = new Map(owned.map((entry) => [entry.component, entry.stage]));
  const used = new Set();
  const kept = making.map((column) => {
    const stage = byComponent.get(column.component) ?? null;
    if (stage !== null) {
      used.add(stage);
    }
    return stage;
  });
  making.forEach((column, index) => {
    if (kept[index] !== null || !Object.hasOwn(renamedFrom, column.component)) {
      return;
    }
    const stage = byComponent.get(renamedFrom[column.component]);
    if (stage !== undefined && !used.has(stage)) {
      kept[index] = stage;
      used.add(stage);
    }
  });
  return kept;
}

// The settings and tips a column's stage gets: a kept `stage`'s own; else the column before's
// (`previous`, an entry of stagesForDraft); else those of the nearest transfer stage before `at` and
// its tip group's tips; else the default settings and the START tips.
function settingsAndTipsFor(plan, stage, previous, at) {
  if (stage !== null) {
    return { settings: plan.stageList.get(stage).settings, tips: tipsInUseAt(plan, stage) };
  }
  if (previous !== undefined) {
    return previous;
  }
  const order = plan.stageOrder;
  const placeIndex = at === null ? order.length : order.indexOf(at);
  const before = order.slice(0, placeIndex).findLast((id) => !isMixStep(plan, id));
  if (before === undefined) {
    return { settings: defaultSettings(), tips: plan.tipChanges[START] };
  }
  return { settings: plan.stageList.get(before).settings, tips: tipsInUseAt(plan, before) };
}

// A copy of `tips`, { tipType, probes }, sharing nothing with it.
function copiedTips(tips) {
  return { tipType: tips.tipType, probes: [...tips.probes] };
}

// Transfers as a multiset of (source, destination, volume), for comparing two stages' transfers
// whatever their order: each as text, sorted, e.g. ['[{"labware":"Res1",…},…,190]', …].
function transfersAsMultiset(transfers) {
  return transfers
    .map(({ source, destination, volume }) => JSON.stringify([endOf(source), endOf(destination), volume]))
    .sort();
}

// Returns the plan with new stage `id`, just added on tips of its own, set as `entry` (an entry of
// stagesForDraft) says: named after its component, given its settings, its tip change loading its
// tips (the START one if it's the plan's first stage), and its transfers.
function withNewTableStageSet(plan, id, entry) {
  let setting = withParts(plan, { stageList: plan.stageList.rename(id, entry.component) });
  setting = changeStageSettings(setting, id, entry.settings);
  setting = withOwnTipsAt(setting, id, entry.tips);
  return withStageTransfers(setting, id, entry.transfers);
}

// Returns the plan with a transfer table's kept stage (`entry.stage`) given `entry`'s transfers,
// unless it holds the same transfers in another order (they're kept, so an update that changes
// nothing gives the same plan), and renamed after `entry`'s component if it was kept through
// renamedFrom. Its settings and tips stay.
function withKeptTableStageSet(plan, entry) {
  let setting = plan;
  if (plan.stageList.get(entry.stage).name !== entry.component) {
    setting = withParts(setting, { stageList: setting.stageList.rename(entry.stage, entry.component) });
  }
  const held = transfersAsMultiset(transfersIn(setting, entry.stage));
  if (JSON.stringify(held) === JSON.stringify(transfersAsMultiset(entry.transfers))) {
    return setting;
  }
  return withStageTransfers(setting, entry.stage, entry.transfers);
}

// Returns the plan with stage `id`'s transfers replaced by `transfers` (each { source, destination,
// volume }), in order, checked as addTransfer checks them but without its refusal for a transfer
// table's stage.
function withStageTransfers(plan, id, transfers) {
  let operationList = plan.operationList;
  for (const position of positionsInStage(plan, id).reverse()) {
    operationList = operationList.remove(position);
  }
  let filling = withParts(plan, { operationList });
  for (const { source, destination, volume } of transfers) {
    filling = addTransferChecked(
      filling,
      { type: "transfer", source: endOf(source), destination: endOf(destination), volume, stage: id },
      false,
    );
  }
  return filling;
}

// Returns the plan with stage `id` starting a tip group of its own loading `tips`: the START tips
// if it's the plan's first stage (and no tip change keyed by it), otherwise its own tip change. The
// same plan if that's how it is already.
function withOwnTipsAt(plan, id, tips) {
  const loaded = copiedTips(tips);
  const tipChanges =
    plan.stageOrder[0] === id
      ? withKey(withoutKey(plan.tipChanges, id), START, loaded)
      : withKey(plan.tipChanges, id, loaded);
  return withParts(plan, { tipChanges: sameOrNew(plan.tipChanges, tipChanges) });
}

// Returns the plan with `ids`, stages that are consecutive in the stage order in some order, put in
// the order given, starting where the first of them now is; every other stage keeps its place. A
// randomization whose beforeId was their old first (one without stages sitting above them, or one
// that has run just above them) now has the new first (section 3, "Where randomizations sit
// afterwards"). The operation list follows the new stage order. The same plan if they're in that
// order already.
function withStagesReordered(plan, ids) {
  const order = plan.stageOrder;
  const wanted = new Set(ids);
  const current = order.filter((stage) => wanted.has(stage));
  if (JSON.stringify(current) === JSON.stringify(ids)) {
    return plan;
  }
  const start = order.indexOf(current[0]);
  const stageOrder = [...order.slice(0, start), ...ids, ...order.slice(start + current.length)];
  const randomizations = plan.randomizations.map((candidate) =>
    candidate.beforeId === current[0] ? { ...candidate, beforeId: ids[0] } : candidate,
  );
  return withOperationsInStageOrder(withParts(plan, { stageOrder, randomizations: sameOrNew(plan.randomizations, randomizations) }));
}

// Returns the plan with each randomization without stages that sat before the transfer table's
// first stage before an update (`sittingAbove`, their IDs), or now sits before one of its stages
// (`stageIds`, in order), sitting before its first stage (section 3, "Updating", step 7).
function withRandomizationsAboveTable(plan, sittingAbove, stageIds) {
  const randomizations = plan.randomizations.map((randomization) =>
    randomization.stages.length === 0 &&
    (sittingAbove.has(randomization.id) || stageIds.includes(randomization.beforeId)) &&
    randomization.beforeId !== stageIds[0]
      ? { ...randomization, beforeId: stageIds[0] }
      : randomization,
  );
  return withParts(plan, { randomizations: sameOrNew(plan.randomizations, randomizations) });
}

// True if `updated` holds the same stage order, tip changes, transfers, stages, randomizations and
// transfer tables as `plan` (compared as plain data), so an edit changed nothing.
function samePlanContents(plan, updated) {
  // A plan's changeable parts as text; tip changes by key in sorted order.
  const contents = (candidate) =>
    JSON.stringify([
      candidate.stageOrder,
      Object.keys(candidate.tipChanges).sort().map((key) => [key, candidate.tipChanges[key]]),
      candidate.operationList.listOperations(),
      candidate.stageList.listStages(),
      candidate.randomizations,
      candidate.transferTables,
      candidate.mixingBoxes,
    ]);
  return contents(plan) === contents(updated);
}

// The next transfer table's ID among `transferTables`: "t" and one more than the largest number in
// use, e.g. with "t1" and "t3" → "t4"; "t1" with none.
function nextTransferTableId(transferTables) {
  const numbers = transferTables.map((transferTable) => Number(transferTable.id.slice(1)));
  return `t${Math.max(0, ...numbers) + 1}`;
}

// Returns transfer table `id`, or throws 'There's no transfer table "t9" in the plan.'
function checkTransferTableExists(plan, id) {
  const transferTable = transferTableAt(plan, id);
  if (transferTable === null) {
    throw new Error(`There's no transfer table ${describeValue(id)} in the plan.`);
  }
  return transferTable;
}

// The transfer table owning stage `stageId`, or null.
function transferTableOwning(plan, stageId) {
  return (
    plan.transferTables.find((transferTable) =>
      transferTable.stages.some((owned) => owned.stage === stageId),
    ) ?? null
  );
}

// True if stage `id` is just after a transfer table's last stage in the stage order.
function isJustAfterTransferTable(plan, id) {
  const order = plan.stageOrder;
  return plan.transferTables.some(
    (transferTable) => order[order.indexOf(transferTable.stages.at(-1).stage) + 1] === id,
  );
}

// Throws if stage `stageId` is a transfer table's: its transfers change only through its table.
function checkNotTransferTableAmounts(plan, stageId) {
  if (transferTableOf(plan, stageId) !== null) {
    throw new Error(
      `${stageNamed(plan, stageId)}, is part of a transfer table: change its amounts in the table.`,
    );
  }
}

// Throws if `beforeId` is one of a transfer table's stages other than its first: something added
// there would go inside it.
function checkNotInsideTransferTable(plan, beforeId) {
  const owner = beforeId === null ? null : transferTableOwning(plan, beforeId);
  if (owner !== null && owner.stages[0].stage !== beforeId) {
    throw new Error(TRANSFER_TABLE_STAYS_TOGETHER);
  }
}

// Throws, in section 5's order, if addStage or addMixStep can't add a stage before `beforeId` (with
// or without `takeTips`) beside a transfer table: `beforeId` isn't a stage or null; it's inside a
// transfer table; with takeTips, it's a transfer table's first stage (the new stage would take its
// tips); or the new stage would join a transfer table's last tip group: without takeTips before the
// stage just after it, or at the end (null) when its last stage is the plan's last, which takes no
// tips either way.
function checkStageAddBesideTransferTables(plan, beforeId, takeTips) {
  checkStageAddWithNewTipsBesideTransferTables(plan, beforeId);
  if (takeTips && beforeId !== null && transferTableOf(plan, beforeId) !== null) {
    throw new Error(TRANSFER_TABLE_STAYS_TOGETHER);
  }
  const joinsTableTips =
    beforeId === null
      ? plan.stageOrder.length > 0 && transferTableOf(plan, plan.stageOrder.at(-1)) !== null
      : !takeTips && isJustAfterTransferTable(plan, beforeId);
  if (joinsTableTips) {
    throw new Error(
      "A stage added here would share the transfer table's tips. Add it with new tips, from the " +
        "seam between tip groups.",
    );
  }
}

// Throws if `beforeId` isn't a stage or null, then if it's inside a transfer table (for the edits
// that add a stage on new tips, which may go just before or after one).
function checkStageAddWithNewTipsBesideTransferTables(plan, beforeId) {
  checkStageToAddBefore(plan, beforeId);
  checkNotInsideTransferTable(plan, beforeId);
}

// Throws, in section 5's order, if addStage or addMixStep can't add a stage before `beforeId` (with
// or without `takeTips`) beside a transfer table (checkStageAddBesideTransferTables), then beside a
// mixing box (checkStageAddBesideMixingBoxes), then beside a randomization
// (checkStageAddBesideRandomizations).
function checkStageAddBesideOwners(plan, beforeId, takeTips) {
  checkStageAddBesideTransferTables(plan, beforeId, takeTips);
  checkStageAddBesideMixingBoxes(plan, beforeId, takeTips);
  checkStageAddBesideRandomizations(plan, beforeId, takeTips);
}

// Throws if `beforeId` isn't a stage or null, then if it's inside a transfer table, a mixing box or
// a randomization (for the edits that add a stage on new tips, which may go just before or after
// any of them).
function checkStageAddWithNewTipsBesideOwners(plan, beforeId) {
  checkStageAddWithNewTipsBesideTransferTables(plan, beforeId);
  checkNotInsideMixingBox(plan, beforeId);
  checkNotInsideRandomization(plan, beforeId);
}

// Throws if addStage or addMixStep can't add a stage before `beforeId` beside a randomization that
// has run (section 3, "It owns its stages"): `beforeId` is inside it; with takeTips, it's its first
// stage (the new stage would take its first source group's tips); or the new stage would join its
// last tip group: without takeTips before the stage just after it, or at the end (null) when its
// last stage is the plan's last. `beforeId` is a stage or null (checked already).
function checkStageAddBesideRandomizations(plan, beforeId, takeTips) {
  checkNotInsideRandomization(plan, beforeId);
  if (takeTips && beforeId !== null && randomizationOf(plan, beforeId) !== null) {
    throw new Error(RANDOMIZATION_STAYS_TOGETHER);
  }
  const joinsRandomizationTips =
    beforeId === null
      ? plan.stageOrder.length > 0 && randomizationOf(plan, plan.stageOrder.at(-1)) !== null
      : !takeTips && isJustAfterRandomization(plan, beforeId);
  if (joinsRandomizationTips) {
    throw new Error(
      "A stage added here would share the randomization's tips. Add it with new tips, from the " +
        "seam between tip groups.",
    );
  }
}

// Throws if `beforeId` is one of a randomization's stages other than its first: something added
// there would go inside it.
function checkNotInsideRandomization(plan, beforeId) {
  const ownerId = beforeId === null ? null : randomizationOf(plan, beforeId);
  if (ownerId !== null && randomizationAt(plan, ownerId).stages[0].stage !== beforeId) {
    throw new Error(RANDOMIZATION_STAYS_TOGETHER);
  }
}

// Throws if stage `stageId` is a randomization's: its transfers change only through it.
function checkNotRandomizationTransfers(plan, stageId) {
  if (randomizationOf(plan, stageId) !== null) {
    throw new Error(
      `${stageNamed(plan, stageId)}, is part of a randomization: change its sources and wells in the randomization.`,
    );
  }
}

// Throws if stage `stageId` is a randomization's, for adding or removing a tip change before it:
// which of its stages share tips is set by its sources.
function checkNotRandomizationTips(plan, stageId) {
  if (randomizationOf(plan, stageId) !== null) {
    throw new Error(
      `${stageNamed(plan, stageId)}, is part of a randomization: which of its stages share tips is set by its sources.`,
    );
  }
}

// Throws unless `beforeId` is a stage or null, as every edit adding a stage checks it: 'There's no
// stage "9" to add a stage before.'
function checkStageToAddBefore(plan, beforeId) {
  if (beforeId !== null && !plan.stageList.has(beforeId)) {
    throw new Error(`There's no stage ${describeValue(beforeId)} to add a stage before.`);
  }
}

// Returns `added` (`plan` with a stage added without takeTips before `beforeId`) with a tip change
// on `beforeId` loading the START tips of `plan`, if `beforeId` was the plan's first stage and a
// transfer table's or a randomization's: the new stage takes the START tips, and the owner's first
// stage keeps its own.
function withOwnedFirstTipsKept(added, plan, beforeId) {
  const wasFirstOfOwner =
    beforeId !== null && plan.stageOrder[0] === beforeId && ownerOf(plan, beforeId) !== null;
  if (!wasFirstOfOwner || added.stageOrder[0] === beforeId || Object.hasOwn(added.tipChanges, beforeId)) {
    return added;
  }
  return withParts(added, { tipChanges: withKey(added.tipChanges, beforeId, copiedTips(plan.tipChanges[START])) });
}

// Throws if the tip change at `key` belongs to a transfer table (one of its stages'), or keeps the
// stage just after one off its tips (section 5).
function checkNoTransferTableNeedsTips(plan, key) {
  if (transferTableOf(plan, key) !== null) {
    throw new Error("Every stage of a transfer table starts on new tips, so these can't be removed.");
  }
  if (isJustAfterTransferTable(plan, key)) {
    throw new Error(
      `This tip change keeps ${stageNamedInText(plan, key)}, off the transfer table's tips. ` +
        "A transfer table never shares tips with other stages.",
    );
  }
}

// Throws, in section 5's order, unless a transfer table can be added before `beforeId`: a stage or
// null; not inside a transfer table or a randomization; then the first stage of a tip group (a
// randomization's or transfer table's first stage is allowed: the new one goes above it).
function checkTransferTablePlace(plan, beforeId) {
  if (beforeId === null) {
    return;
  }
  if (!plan.stageList.has(beforeId)) {
    throw new Error(`There's no stage ${describeValue(beforeId)} to add a transfer table before.`);
  }
  checkNotInsideTransferTable(plan, beforeId);
  checkNotInsideRandomization(plan, beforeId);
  checkNotInsideMixingBox(plan, beforeId);
  if (!isFirstOfTipGroup(plan, beforeId)) {
    throw new Error(
      `A transfer table sits between tip groups, so it can't go before ${stageNamedInText(plan, beforeId)}.`,
    );
  }
}

// Returns the plan with component `oldName` renamed `newName` in every transfer table: each header
// cell whose trimmed text is the old name, its sources' key (in its place), its stages' entry, and
// that stage's name (section 3, "Transfer tables", "Components"). The same plan if no transfer table
// names it.
function withTransferTablesRenamed(plan, oldName, newName) {
  let stageList = plan.stageList;
  let changed = false;
  const transferTables = plan.transferTables.map((transferTable) => {
    const named =
      columnOfComponent(transferTable.table, oldName) !== -1 ||
      Object.hasOwn(transferTable.sources, oldName) ||
      transferTable.stages.some((owned) => owned.component === oldName);
    if (!named) {
      return transferTable;
    }
    changed = true;
    const [header, ...rows] = transferTable.table;
    const renamedHeader = header.map((cell, column) => (headerNames(cell, column, oldName) ? newName : cell));
    const sources = sourcesRenamed(transferTable, oldName, newName);
    const stages = transferTable.stages.map((owned) => {
      if (owned.component !== oldName) {
        return owned;
      }
      stageList = stageList.rename(owned.stage, newName);
      return { ...owned, component: newName };
    });
    return { ...transferTable, table: [renamedHeader, ...rows], sources, stages };
  });
  return changed ? withParts(plan, { stageList, transferTables }) : plan;
}

// `transferTable`'s sources with key `oldName` renamed `newName`, in its place (section 3,
// "Components"). A key of the new name already there gives way to the renamed one if its column
// isn't in the table (an unused key); if its column is, it's kept and the old key, unused since
// the table has no column of the old name (renameComponent refuses both), is dropped.
function sourcesRenamed(transferTable, oldName, newName) {
  const { sources, table } = transferTable;
  if (!Object.hasOwn(sources, oldName)) {
    return sources;
  }
  if (Object.hasOwn(sources, newName) && columnOfComponent(table, newName) !== -1) {
    return withoutKey(sources, oldName);
  }
  return Object.fromEntries(
    Object.entries(sources)
      .filter(([name]) => name !== newName)
      .map(([name, wells]) => [name === oldName ? newName : name, wells]),
  );
}

// Throws if a transfer table has a column named `oldName` and another named `newName` (the first
// such in the plan's order), since renaming the component would give it two columns of one name:
// 'A transfer table already has a column “Premix”. Choose another name, or change that column
// first.'
function checkNoTableColumnsOfBoth(plan, oldName, newName) {
  const both = plan.transferTables.some(
    (transferTable) =>
      columnOfComponent(transferTable.table, oldName) !== -1 && columnOfComponent(transferTable.table, newName) !== -1,
  );
  if (both) {
    throw new Error(
      `A transfer table already has a column “${newName}”. Choose another name, or change that column first.`,
    );
  }
}

// True if header cell `cell`, in column `column` of a transfer table, names `component`: a
// component column (not the label column) whose text, trimmed, is the name, e.g.
// headerNames(" Media ", 1, "Media") → true.
function headerNames(cell, column, component) {
  return column > 0 && cell.trim() === component;
}

// The index of the first column of `table` whose header names `component` (headerNames), or -1,
// e.g. columnOfComponent([["Label", "Media"], …], "Media") → 1.
function columnOfComponent(table, component) {
  return table[0].findIndex((cell, column) => headerNames(cell, column, component));
}

// A copy of `transferTable` as a plan stores it, checked strictly (setTransferTables' order),
// `number` being its place in the list from 1.
function checkedStoredTransferTable(plan, transferTable, number) {
  if (!hasExactly(transferTable, TRANSFER_TABLE_PROPERTIES)) {
    throw new Error(
      `Transfer table ${number} must be an object with exactly ${listNamesWithAnd(TRANSFER_TABLE_PROPERTIES)}.`,
    );
  }
  const { id } = transferTable;
  if (typeof id !== "string" || !/^t[1-9][0-9]*$/.test(id)) {
    throw new Error(
      `Transfer table ${number}'s ID must be "t" and a whole number, like "t1", but got ${describeValue(id)}.`,
    );
  }
  return withPrefix(`Transfer table ${number}: `, () => {
    checkTableForm(transferTable.table);
    const table = transferTable.table.map((row) => [...row]);
    const sources = checkedTableSources(plan, transferTable.sources);
    const stages = checkedTableStages(plan, table, transferTable.stages, true);
    return { id, table, sources, stages };
  });
}

// A copy of a transfer table's `stages`, checked against its `table` (section 5's order): their
// form; with `inPlace`, each stage in the plan and none twice; each component a column's header,
// none twice; each stage named after its component; in its columns' order; with `inPlace`,
// consecutive in stage order and each the only stage of its tip group; none a mix step. A paste
// checks its stages without `inPlace`, before they're placed.
function checkedTableStages(plan, table, stages, inPlace) {
  // True if `owned` is an entry of a transfer table's stages: exactly { component, stage }.
  const isEntry = (owned) => hasExactly(owned, TABLE_STAGE_PROPERTIES);
  if (!Array.isArray(stages) || stages.length === 0 || !stages.every(isEntry)) {
    throw new Error(
      `its stages must be a non-empty list of objects with exactly ${listNamesWithAnd(TABLE_STAGE_PROPERTIES)}.`,
    );
  }
  if (inPlace) {
    checkTableStagesInPlan(plan, stages);
  }
  // The index of the column whose header names `component`, or -1.
  const columnOf = (component) => columnOfComponent(table, component);
  const components = new Set();
  for (const { component } of stages) {
    if (columnOf(component) === -1) {
      throw new Error(`its stage for ${component} has no column in its table.`);
    }
    if (components.has(component)) {
      throw new Error(`${component} has two stages.`);
    }
    components.add(component);
  }
  for (const { component, stage } of stages) {
    if (plan.stageList.get(stage).name !== component) {
      throw new Error(`stage ${describeValue(stage)} must be named “${component}”, after its component.`);
    }
  }
  const columns = stages.map((owned) => columnOf(owned.component));
  if (columns.some((column, index) => index > 0 && column < columns[index - 1])) {
    throw new Error("its stages must be in the order of its columns.");
  }
  if (inPlace) {
    checkTableStagesPlaced(plan, stages);
  }
  const mixStep = stages.find((owned) => isMixStep(plan, owned.stage));
  if (mixStep !== undefined) {
    throw new Error(`stage ${describeValue(mixStep.stage)} is a mix step.`);
  }
  return stages.map(({ component, stage }) => ({ component, stage }));
}

// Throws if a stored transfer table's stage isn't in the plan, or is listed twice.
function checkTableStagesInPlan(plan, stages) {
  const seen = new Set();
  for (const { stage } of stages) {
    if (!plan.stageList.has(stage)) {
      throw new Error(`its stage ${describeValue(stage)} isn't in the plan.`);
    }
    if (seen.has(stage)) {
      throw new Error(`stage ${describeValue(stage)} is listed twice.`);
    }
    seen.add(stage);
  }
}

// Throws unless a stored transfer table's stages are consecutive in stage order, and each is the
// only stage of its tip group: each starts one (its first, then each after it), and so does the
// stage just after its last (otherwise its last shares tips).
function checkTableStagesPlaced(plan, stages) {
  const order = plan.stageOrder;
  const places = stages.map((owned) => order.indexOf(owned.stage));
  if (places.some((place, index) => index > 0 && place !== places[index - 1] + 1)) {
    throw new Error("its stages must come one after another, in stage order.");
  }
  const after = order[places.at(-1) + 1];
  const sharing =
    stages.find((owned) => !isFirstOfTipGroup(plan, owned.stage)) ??
    (after !== undefined && !isFirstOfTipGroup(plan, after) ? stages.at(-1) : undefined);
  if (sharing !== undefined) {
    throw new Error(
      `stage ${describeValue(sharing.stage)} shares tips with another stage. ` +
        "Every stage of a transfer table starts on new tips.",
    );
  }
}

// Throws if two transfer tables share an ID: 'Transfer tables 1 and 3 both have the ID "t2".'
function checkTransferTableIdsUnique(transferTables) {
  const firstById = new Map();
  transferTables.forEach(({ id }, index) => {
    if (firstById.has(id)) {
      throw new Error(
        `Transfer tables ${firstById.get(id) + 1} and ${index + 1} both have the ID ${describeValue(id)}.`,
      );
    }
    firstById.set(id, index);
  });
}

// Throws if a stage is owned by two transfer tables, then if one is owned by a transfer table and
// one of the plan's randomizations, e.g. 'Stage "5" belongs to transfer table 2 and randomization 1.'
function checkTableStagesOwnedOnce(plan, transferTables) {
  const ownerByStage = new Map();
  transferTables.forEach((transferTable, index) => {
    for (const { stage } of transferTable.stages) {
      if (ownerByStage.has(stage)) {
        throw new Error(
          `Stage ${describeValue(stage)} belongs to two transfer tables, ${ownerByStage.get(stage) + 1} and ${index + 1}.`,
        );
      }
      ownerByStage.set(stage, index);
    }
  });
  plan.randomizations.forEach((randomization, index) => {
    for (const { stage } of randomization.stages) {
      if (ownerByStage.has(stage)) {
        throw new Error(
          `Stage ${describeValue(stage)} belongs to transfer table ${ownerByStage.get(stage) + 1} and randomization ${index + 1}.`,
        );
      }
    }
  });
}

// Throws if a randomization without stages sits before one of a transfer table's stages other than
// its first, e.g. 'Randomization 2 sits before stage "5", inside transfer table 1. …'
function checkNoRandomizationInsideTable(plan, transferTables) {
  plan.randomizations.forEach((randomization, index) => {
    if (randomization.stages.length > 0 || randomization.beforeId === null) {
      return;
    }
    const tableIndex = transferTables.findIndex((transferTable) =>
      transferTable.stages.slice(1).some((owned) => owned.stage === randomization.beforeId),
    );
    if (tableIndex !== -1) {
      throw new Error(
        `Randomization ${index + 1} sits before stage ${describeValue(randomization.beforeId)}, inside ` +
          `transfer table ${tableIndex + 1}. A randomization sits between tip groups.`,
      );
    }
  });
}

// What every well holds just before stage `at` (null: after every stage), as a ContentsSnapshot.
function contentsBeforeStage(plan, at) {
  return contentsBeforePlace(plan, at === null ? plan.stageOrder.length : plan.stageOrder.indexOf(at));
}

// --- Mixing boxes ---

// The ways to mix (docs/glossary.md, "Way to mix"), in the order a tool offers them
// (transfer-designer.md, section 3, "Mixing boxes"). Each is code, a grouping rule in GROUPING_RULES
// below, so it's a constant here rather than in config/.
export const MIXING_WAYS = Object.freeze(["freshTip", "sameContents"]);

// How far two wells' shares of a component may differ and still be the same contents (section 3,
// "Same contents"): the same allowance as contents tracking's for arithmetic leftovers, used by the
// filler wells' one-liquid rule too, through holdSameContents.
export const SAME_SHARE_ALLOWANCE = 0.000001;

// Every property of a mixing box, as setMixingBoxes takes them, and of a mixing box's draft.
const MIXING_BOX_PROPERTIES = ["id", "way", "stages"];
const MIXING_DRAFT_PROPERTIES = ["way", "wells", "tipType", "probes"];
// QUICK CHANGE (2026-12-17): a draft may also hold `type`, a mix step type's name (MIX_STEP_TYPES);
// without it, "Standard".
const MIXING_DRAFT_PROPERTIES_WITH_TYPE = [...MIXING_DRAFT_PROPERTIES, "type"];

// What a refusal says when an edit would put something inside a mixing box, or take its first mix
// step's tips (section 5).
const MIXING_BOX_STAYS_TOGETHER =
  "A mixing box's mix steps stay together, each on its own tips: add before its first mix step or after its last.";

// The grouping rule of each way to mix, keyed by the way's name (section 3, "Its groups"): each takes
// the wells in probe order, what every well holds just before the mixing box (a ContentsSnapshot)
// and how many probes get tips, and gives the groups, each a list of wells in probe order. A new way
// is a new entry here and in MIXING_WAYS, and nothing else changes. The functions are declared
// below, which JavaScript makes available before this line runs.
const GROUPING_RULES = {
  freshTip: freshTipGroups,
  sameContents: sameContentsGroups,
};

// True if a labware's `grid` (a WellGrid) has one row, so its wells count as reservoir troughs for
// the fresh-tip refusal: each column holds one well, so every probe of a mix step may enter that well
// together (section 3, "Its groups"; Andy, 2026-11-11, decision C), e.g. GRID_1X12_NUMBERED → true,
// GRID_96 → false.
export function isTroughGrid(grid) {
  return grid.rows === 1;
}

// True if two wells' shares of each component (each an object of names and shares, from contents
// tracking's volumeFractionsOf) are the same contents: the same components, none more, each share
// within SAME_SHARE_ALLOWANCE of the other's (section 3, "Same contents"), e.g. { Media: 0.9,
// "Drug A": 0.1 } and { "Drug A": 0.1, Media: 0.9 } → true; { Media: 1 } and { Media: 0.99, DMSO:
// 0.01 } → false. Two wells holding nothing ({} and {}) hold the same contents.
export function holdSameContents(a, b) {
  const names = Object.keys(a);
  return (
    names.length === Object.keys(b).length &&
    names.every((name) => Object.hasOwn(b, name) && Math.abs(a[name] - b[name]) <= SAME_SHARE_ALLOWANCE)
  );
}

// Which wells share a mix step, for a mixing box made from `draft` ({ way, wells, tipType, probes })
// with its mix steps before stage `at` (null: at the end): [{ wells, components }] in order, each
// group's wells in probe order and `components` the names its first well holds just before the box,
// in the plan's components order, or null when the group's wells don't all hold the same contents
// (section 3, "Its groups"); [] for no wells. Throws if the draft isn't in its form, or `at` isn't a
// stage or null. A fresh-tip draft holding reservoir troughs isn't refused here, so a caller can
// show its groups.
// e.g. mixingGroups(plan, { way: "sameContents", wells: [Plate1 A1, Plate1 B1], tipType: "BC230",
// probes: [1, 2, 3, 4] }, null) → [{ wells: [Plate1 A1, Plate1 B1], components: ["Media"] }].
export function mixingGroups(plan, draft, at) {
  const checked = checkedMixingDraft(draft);
  checkAt(plan, at);
  return groupsForDraft(plan, checked, at);
}

// Returns { plan, id }: the plan with a new mixing box made from `draft`, one mix step per group
// (mixingGroups), each on new tips loading the draft's tips, named "Mix 1 of N" and so on, with the
// default mix step settings, all just before stage `beforeId` (or last, for null), as one edit
// (section 3, "Adding"); `id` is "m" and one more than the largest number in use. Throws, in section
// 5's order, if the draft isn't in its form, `beforeId` isn't a place a mixing box can sit, the draft
// has no wells, or it's a "freshTip" draft holding a reservoir trough.
// e.g. addMixingBox(plan, { way: "freshTip", wells, tipType: "BC230", probes: [1, 2, 3, 4] }, "3").
export function addMixingBox(plan, draft, beforeId) {
  const checked = checkedMixingDraft(draft);
  checkMixingBoxPlace(plan, beforeId);
  checkMixingDraftCanMake(checked);
  const groups = groupsForDraft(plan, checked, beforeId);
  const { plan: added, stages } = withMixStepsAdded(plan, groups, checked, beforeId);
  const id = nextMixingBoxId(plan.mixingBoxes);
  const mixingBox = { id, way: checked.way, stages };
  return { plan: withParts(added, { mixingBoxes: [...added.mixingBoxes, mixingBox] }), id };
}

// Returns the plan with mixing box `id` remade from `draft`, in its place, as one edit (section 3,
// "Updating"): new mix steps added just after its old ones, the old ones removed, randomizations that
// sat before its first mix step sitting before the new first, and its way and stages set. Gives back
// the same plan if nothing would change: the same way and tips, the same groups as its mix steps, and
// every mix step with the default mix step settings. Throws, in section 5's order, if there's no such
// mixing box, the draft isn't in its form, it has no wells, or it's a "freshTip" draft holding a
// reservoir trough (even the box's own), e.g. updateMixingBox(plan, "m1", mixingBoxDraft(plan, "m1")).
export function updateMixingBox(plan, id, draft) {
  const mixingBox = checkMixingBoxExists(plan, id);
  const checked = checkedMixingDraft(draft);
  checkMixingDraftCanMake(checked);
  const first = mixingBox.stages[0];
  const groups = groupsForDraft(plan, checked, first);
  const current = mixingBoxDraft(plan, id);
  if (mixingBoxMatches(plan, mixingBox, groups) && sameDraftTips(checked, current) && checked.way === mixingBox.way && checked.type === current.type) {
    return plan;
  }
  const order = plan.stageOrder;
  const place = order[order.indexOf(mixingBox.stages.at(-1)) + 1] ?? null;
  const sittingAbove = new Set(
    plan.randomizations.filter((randomization) => randomization.beforeId === first).map((randomization) => randomization.id),
  );
  const { plan: added, stages } = withMixStepsAdded(plan, groups, checked, place);
  let updating = added;
  for (const old of mixingBox.stages) {
    updating = removeStageOfAnyOwner(updating, old);
  }
  updating = withParts(updating, {
    randomizations: updating.randomizations.map((randomization) =>
      sittingAbove.has(randomization.id) && randomization.beforeId !== stages[0]
        ? { ...randomization, beforeId: stages[0] }
        : randomization,
    ),
    mixingBoxes: updating.mixingBoxes.map((candidate) =>
      candidate.id === id ? { ...candidate, way: checked.way, stages } : candidate,
    ),
  });
  return updating;
}

// Returns the plan without mixing box `id` and every mix step it owns, as one edit. Tip changes on
// the stage after it stay; a randomization without stages sitting before its first mix step then
// sits before the stage just after it, as removeStage moves it. Throws if there's no such mixing box,
// or its mix steps are all the plan's stages.
export function removeMixingBox(plan, id) {
  const mixingBox = checkMixingBoxExists(plan, id);
  if (!canRemoveMixingBox(plan, id)) {
    throw new Error(
      "This mixing box's mix steps are all the plan's stages, and a plan needs at least one. " +
        "Add a stage outside it first.",
    );
  }
  let removed = withParts(plan, {
    mixingBoxes: plan.mixingBoxes.filter((candidate) => candidate.id !== id),
  });
  for (const stage of mixingBox.stages) {
    removed = removeStageOfAnyOwner(removed, stage);
  }
  return removed;
}

// True unless mixing box `id`'s mix steps are all the plan's stages. Throws if there's no such
// mixing box.
export function canRemoveMixingBox(plan, id) {
  const mixingBox = checkMixingBoxExists(plan, id);
  return mixingBox.stages.length < plan.stageOrder.length;
}

// The mixing box with ID `id`, e.g. { id: "m1", way: "freshTip", stages: ["7", "8"] }, or null.
export function mixingBoxAt(plan, id) {
  return plan.mixingBoxes.find((mixingBox) => mixingBox.id === id) ?? null;
}

// The ID of the mixing box owning stage `stageId`, e.g. "m1", or null if none does (or it isn't a
// stage).
export function mixingBoxOf(plan, stageId) {
  const owner = mixingBoxOwning(plan, stageId);
  return owner === null ? null : owner.id;
}

// Mixing box `id`'s draft, { way, wells, tipType, probes }, read from its mix steps (section 3, "Its
// draft"): its way; every mixed well of its mix steps, in probe order; and the tip type and probes
// its first mix step's tip change loads (START's when that's the plan's first stage), as new lists.
// Throws if there's no such mixing box.
export function mixingBoxDraft(plan, id) {
  const mixingBox = checkMixingBoxExists(plan, id);
  const wells = sortedInProbeOrder(mixingBox.stages.flatMap((stage) => mixedWellsOf(plan, stage)));
  const tips = tipsInUseAt(plan, mixingBox.stages[0]);
  const type = mixStepTypeWithTechnique(plan.stageList.get(mixingBox.stages[0]).settings.sourceTechnique);
  return { way: mixingBox.way, wells, tipType: tips.tipType, probes: [...tips.probes], type: type.name };
}

// The components a mixing box's mix step `stageId` mixes: the names its wells hold just before the
// box, in the plan's components order ([] for nothing), when every one of its wells holds the same
// contents as its first, or null when they differ, e.g. ["Media", "Drug A"]. Throws if `stageId`
// isn't a stage, then if no mixing box owns it.
export function mixedContentsOf(plan, stageId) {
  if (!plan.stageList.has(stageId)) {
    throw new Error(`There's no stage ${describeValue(stageId)} in the plan.`);
  }
  const mixingBox = mixingBoxOwning(plan, stageId);
  if (mixingBox === null) {
    throw new Error(`${stageNamed(plan, stageId)}, isn't part of a mixing box.`);
  }
  const contents = contentsBeforeStage(plan, mixingBox.stages[0]);
  return componentsOfGroup(plan, mixedWellsOf(plan, stageId), contents);
}

// True if mixing box `id` is out of date (section 3, "Out of date"): it's a "freshTip" box holding a
// reservoir trough; or its groups now (mixingGroups with its own draft) differ from its mix steps (a
// different number, or different wells, compared as sets, for any mix step in order); or a mix step
// doesn't have the default mix step settings as they now are. Throws if there's no such mixing box.
export function isMixingBoxOutOfDate(plan, id) {
  const mixingBox = checkMixingBoxExists(plan, id);
  const draft = mixingBoxDraft(plan, id);
  if (firstTroughOf(draft) !== null) {
    return true;
  }
  const groups = groupsForDraft(plan, draft, mixingBox.stages[0]);
  return !mixingBoxMatches(plan, mixingBox, groups);
}

// Returns the plan with its mixing boxes replaced by `mixingBoxes`, each in the form of section 3,
// for a list already in the plan's own form, such as one read from a plan file. Strict: nothing is
// tidied, and settings aren't checked beyond each stage being a mix step, so a box whose mix steps
// mix otherwise is accepted (and out of date). Throws, in section 5's order of checks, prefixed
// "Mixing box N: " where the message is about one mixing box's values.
export function setMixingBoxes(plan, mixingBoxes) {
  if (!Array.isArray(mixingBoxes)) {
    throw new Error(`The mixing boxes must be a list, but got ${describeValue(mixingBoxes)}.`);
  }
  const copied = mixingBoxes.map((mixingBox, index) => checkedStoredMixingBox(plan, mixingBox, index + 1));
  checkMixingBoxIdsUnique(copied);
  checkMixingBoxStagesOwnedOnce(copied);
  checkNoRandomizationInsideMixingBox(plan, copied);
  return withParts(plan, { mixingBoxes: copied });
}

// --- Mixing boxes: helpers ---

// A copy of `draft`, checked (section 5's order): an object with exactly way, wells, tipType and
// probes; then the way; then the wells (a list, each on the deck, none twice); then the tip type;
// then the probes. Its wells are copied as { labware, well }, in the order given; its probes
// smallest first.
function checkedMixingDraft(draft) {
  if (!hasExactly(draft, MIXING_DRAFT_PROPERTIES) && !hasExactly(draft, MIXING_DRAFT_PROPERTIES_WITH_TYPE)) {
    throw new Error(
      `A mixing box's draft must be an object with exactly ${listNamesWithAnd(MIXING_DRAFT_PROPERTIES)}, ` +
        `but got ${describeValue(draft)}.`,
    );
  }
  checkMixingWay(draft.way);
  const { wells } = draft;
  if (!Array.isArray(wells)) {
    throw new Error(
      `The wells to mix must be a list of wells, like [{ labware: "Plate1", well: "A1" }], ` +
        `but got ${describeValue(wells)}.`,
    );
  }
  wells.forEach((end, index) => withPrefix(`Well to mix ${index + 1}: `, () => checkWell(end)));
  checkNoWellTwice(wells, (where) => `${where} is a well to mix twice. List each once.`);
  checkTipType(draft.tipType);
  checkProbes(draft.probes);
  const type = Object.hasOwn(draft, "type") ? draft.type : MIX_STEP_TYPES[0].name;
  checkedMixStepTypeTechnique(type);
  return {
    way: draft.way,
    wells: wells.map(endOf),
    tipType: draft.tipType,
    probes: [...draft.probes].sort((a, b) => a - b),
    type,
  };
}

// Throws unless `way` is one of MIXING_WAYS, e.g. 'The way to mix must be one of "freshTip",
// "sameContents", but got "byRow".'
function checkMixingWay(way) {
  if (!MIXING_WAYS.includes(way)) {
    throw new Error(`The way to mix must be one of ${listNames(MIXING_WAYS)}, but got ${describeValue(way)}.`);
  }
}

// Throws if a checked draft can't make a mixing box: it has no wells; then it's a "freshTip" draft
// holding a reservoir trough (Andy, 2026-11-11, decision C), naming the first in probe order.
function checkMixingDraftCanMake(draft) {
  if (draft.wells.length === 0) {
    throw new Error("Pick at least one well to mix.");
  }
  const trough = firstTroughOf(draft);
  if (trough !== null) {
    throw new Error(
      `A fresh tip for every well can't mix reservoir troughs until that's checked in simulation: ${wellText(trough)}. ` +
        "Use one tip for wells with the same contents, or leave the troughs out.",
    );
  }
}

// The first well of a "freshTip" draft, in probe order, that's a reservoir trough (isTroughGrid), or
// null: null always for any other way.
function firstTroughOf(draft) {
  if (draft.way !== "freshTip") {
    return null;
  }
  return sortedInProbeOrder(draft.wells).find((end) => isTroughGrid(gridOf(end.labware))) ?? null;
}

// Throws, in section 5's order, unless a mixing box can be added before `beforeId`: a stage or null;
// not inside a randomization, a transfer table or another mixing box; then the first stage of a tip
// group (the first stage of one of those boxes is allowed: the new one goes above it).
function checkMixingBoxPlace(plan, beforeId) {
  if (beforeId === null) {
    return;
  }
  if (!plan.stageList.has(beforeId)) {
    throw new Error(`There's no stage ${describeValue(beforeId)} to add a mixing box before.`);
  }
  checkNotInsideRandomization(plan, beforeId);
  checkNotInsideTransferTable(plan, beforeId);
  checkNotInsideMixingBox(plan, beforeId);
  if (!isFirstOfTipGroup(plan, beforeId)) {
    throw new Error(
      `A mixing box sits between tip groups, so it can't go before ${stageNamedInText(plan, beforeId)}.`,
    );
  }
}

// The groups of a checked draft whose mix steps go before stage `at` (null: at the end): its wells
// in probe order, grouped by its way's rule from what they hold just before `at`, each as
// { wells, components } (mixingGroups).
function groupsForDraft(plan, draft, at) {
  const contents = contentsBeforeStage(plan, at);
  const wells = sortedInProbeOrder(draft.wells);
  const groups = GROUPING_RULES[draft.way](wells, contents, draft.probes.length);
  return groups.map((group) => ({ wells: group, components: componentsOfGroup(plan, group, contents) }));
}

// "freshTip"'s rule (section 3, "Its groups"): `wells`, in probe order, in batches, each of wells of
// one column of one labware, each in the row directly below the batch's last well, at most
// `probeCount` of them, all holding about the same volume (`contents`, a ContentsSnapshot, just
// before the box). A well starts a new batch when any of these fails, e.g. on 4 probes A1 to H1 →
// [A1 to D1], [E1 to H1]; A1, C1 and E1 → three batches of one.
function freshTipGroups(wells, contents, probeCount) {
  const batches = [];
  let last = null;
  for (const end of wells) {
    const { row, column } = gridOf(end.labware).wellPosition(end.well);
    const volume = contents.totalVolumeOf(end.labware, end.well);
    const joins =
      last !== null &&
      last.labware === end.labware &&
      last.column === column &&
      row === last.row + 1 &&
      batches.at(-1).length < probeCount &&
      holdAboutSameVolume([...last.volumes, volume]);
    if (joins) {
      batches.at(-1).push(end);
      last = { ...last, row, volumes: [...last.volumes, volume] };
    } else {
      batches.push([end]);
      last = { labware: end.labware, column, row, volumes: [volume] };
    }
  }
  return batches;
}

// "sameContents"'s rule (section 3, "Its groups"): each of `wells`, in probe order, joins the first
// group whose first well holds the same contents as it (holdSameContents) and that, with it, holds
// about the same volume, from `contents` (a ContentsSnapshot, just before the box); otherwise it
// starts a new group, last. Greedy in probe order on purpose, so the groups are easy to predict from
// the deck. `probeCount` doesn't limit a group: one tip mixes several wells with the same contents.
function sameContentsGroups(wells, contents) {
  const groups = [];
  for (const end of wells) {
    const shares = contents.volumeFractionsOf(end.labware, end.well);
    const volume = contents.totalVolumeOf(end.labware, end.well);
    const group = groups.find(
      (candidate) => holdSameContents(candidate.shares, shares) && holdAboutSameVolume([...candidate.volumes, volume]),
    );
    if (group === undefined) {
      groups.push({ shares, volumes: [volume], wells: [end] });
    } else {
      group.volumes.push(volume);
      group.wells.push(end);
    }
  }
  return groups.map((group) => group.wells);
}

// True if a set of well `volumes` (µL) holds about the same volume (section 3, "About the same
// volume"; Andy, 2026-11-11, decision A): its largest is at most its smallest times
// 1 + MIX_VOLUME_TOLERANCE / 100, plus NEGLIGIBLE_MICROLITERS for arithmetic leftovers. Judged on the
// whole set, so it can't drift by small steps, e.g. with a tolerance of 10, [100, 109] → true,
// [100, 106, 112] → false.
function holdAboutSameVolume(volumes) {
  const smallest = Math.min(...volumes);
  const largest = Math.max(...volumes);
  return largest <= smallest * (1 + MIX_VOLUME_TOLERANCE / 100) + NEGLIGIBLE_MICROLITERS;
}

// The names of the components the first of `wells` holds in `contents` (a ContentsSnapshot), in the
// plan's components order ([] for nothing), when every one of `wells` holds the same contents as it
// (holdSameContents), else null, e.g. ["Media", "Drug A"].
function componentsOfGroup(plan, wells, contents) {
  const shares = wells.map((end) => contents.volumeFractionsOf(end.labware, end.well));
  if (!shares.every((held) => holdSameContents(held, shares[0]))) {
    return null;
  }
  return plan.components.map((component) => component.name).filter((name) => Object.hasOwn(shares[0], name));
}

// A well's place in probe order (docs/glossary.md, "Probe order"), as one number: its labware's
// place in the deck, then its place going down each column of the labware's grid, one column after
// another, e.g. on the first labware, A1 → 0, B1 → 1, A2 → 8. No grid has 10,000 wells, so the
// labware's place always counts first.
function probeOrderIndex({ labware, well }) {
  const grid = gridOf(labware);
  const { row, column } = grid.wellPosition(well);
  return labwareNames().indexOf(labware) * 10000 + (column - 1) * grid.rows + (row - 1);
}

// `ends` (wells on the deck) sorted in probe order, as a new list of { labware, well }.
function sortedInProbeOrder(ends) {
  return [...ends].sort((first, second) => probeOrderIndex(first) - probeOrderIndex(second)).map(endOf);
}

// The wells mix step `stageId` mixes, in its transfers' order, each { labware, well }.
function mixedWellsOf(plan, stageId) {
  return transfersIn(plan, stageId).map((transfer) => endOf(transfer.source));
}

// Returns { plan, stages }: the plan with one new mix step for each of `groups` (from
// groupsForDraft), in order, each added just before stage `beforeId` (null: last) on new tips of its
// own, so the stage below keeps its tips; each given the default mix step settings, its name by its
// place ("Mix 1 of 3"), the draft's tip type and probes (the START tips if it's the plan's first
// stage) and its group's wells; and `stages`, the new mix steps' IDs in order. The mixing box isn't
// recorded here: its own edits do that.
function withMixStepsAdded(plan, groups, draft, beforeId) {
  let adding = plan;
  const stages = [];
  groups.forEach((group, index) => {
    const added = addMixStepWithNewTips(adding, beforeId);
    const { id } = added;
    adding = withParts(added.plan, {
      stageList: added.plan.stageList.rename(id, `Mix ${index + 1} of ${groups.length}`),
    });
    adding = changeStageSettingsOfAnyOwner(adding, id, defaultMixStepSettings(checkedMixStepTypeTechnique(draft.type ?? MIX_STEP_TYPES[0].name)));
    adding = withOwnTipsAt(adding, id, { tipType: draft.tipType, probes: draft.probes });
    for (const end of group.wells) {
      adding = addTransferChecked(adding, mixedWellTransfer(id, end), false);
    }
    stages.push(id);
  });
  return { plan: adding, stages };
}

// True if mixing box `mixingBox`'s mix steps match `groups` (from groupsForDraft): as many, each with
// the same wells as its group (compared as sets, since the Biomek orders a stage's rows itself), and
// every one with the default mix step settings as they now are (section 3, "Out of date").
function mixingBoxMatches(plan, mixingBox, groups) {
  // A list of wells as a set, as sorted text, e.g. '["[\"Plate1\",\"A1\"]"]'.
  const asSet = (ends) => JSON.stringify(ends.map(wellKey).sort());
  return (
    groups.length === mixingBox.stages.length &&
    mixingBox.stages.every(
      (stage, index) =>
        asSet(mixedWellsOf(plan, stage)) === asSet(groups[index].wells) &&
        hasDefaultMixStepSettings(plan.stageList.get(stage).settings),
    )
  );
}

// True if a stage's `settings` are the default mix step settings, as config/mixing.js now gives them,
// for the mix step type its technique is (quick change 2026-12-17; Standard's if it's none).
function hasDefaultMixStepSettings(settings) {
  const type = mixStepTypeWithTechnique(settings.sourceTechnique) ?? MIX_STEP_TYPES[0];
  const defaults = defaultMixStepSettings(type.technique);
  return Object.keys(defaults).every((name) =>
    name.endsWith("Mix") ? sameMix(settings[name], defaults[name]) : settings[name] === defaults[name],
  );
}

// True if two drafts load the same tips: the same tip type and probes.
function sameDraftTips(first, second) {
  return first.tipType === second.tipType && JSON.stringify(first.probes) === JSON.stringify(second.probes);
}

// The next mixing box's ID among `mixingBoxes`: "m" and one more than the largest number in use,
// e.g. with "m1" and "m3" → "m4"; "m1" with none.
function nextMixingBoxId(mixingBoxes) {
  const numbers = mixingBoxes.map((mixingBox) => Number(mixingBox.id.slice(1)));
  return `m${Math.max(0, ...numbers) + 1}`;
}

// Returns mixing box `id`, or throws 'There's no mixing box "m9" in the plan.'
function checkMixingBoxExists(plan, id) {
  const mixingBox = mixingBoxAt(plan, id);
  if (mixingBox === null) {
    throw new Error(`There's no mixing box ${describeValue(id)} in the plan.`);
  }
  return mixingBox;
}

// The mixing box owning stage `stageId`, or null.
function mixingBoxOwning(plan, stageId) {
  return plan.mixingBoxes.find((mixingBox) => mixingBox.stages.includes(stageId)) ?? null;
}

// True if stage `id` is just after a mixing box's last mix step in the stage order.
function isJustAfterMixingBox(plan, id) {
  const order = plan.stageOrder;
  return plan.mixingBoxes.some((mixingBox) => {
    const last = order.indexOf(mixingBox.stages.at(-1));
    return last !== -1 && order[last + 1] === id;
  });
}

// The mixing box owning the stage the tip change at `key` is before (the plan's first stage for
// START), or null.
function mixingBoxOfTips(plan, key) {
  const stage = key === START ? plan.stageOrder[0] : key;
  return plan.stageList.has(stage) ? mixingBoxOwning(plan, stage) : null;
}

// Throws if stage `stageId` is a mixing box's: its wells change only in the mixing box.
function checkNotMixingBoxWells(plan, stageId) {
  if (mixingBoxOwning(plan, stageId) !== null) {
    throw new Error(`${stageNamed(plan, stageId)}, is part of a mixing box: change its wells in the mixing box.`);
  }
}

// Throws if stage `stageId` is a mixing box's: its settings and tips are set in the mixing box.
function checkNotMixingBoxSettings(plan, stageId) {
  if (mixingBoxOwning(plan, stageId) !== null) {
    throw new Error(
      `${stageNamed(plan, stageId)}, is part of a mixing box: its tips are set in the mixing box, ` +
        "and it mixes with the standard mix.",
    );
  }
}

// Throws if the tip change at `key` (START or a stage ID) is a mixing box's mix step's: its tips are
// set in the mixing box.
function checkNotMixingBoxTips(plan, key) {
  const stage = key === START ? plan.stageOrder[0] : key;
  if (mixingBoxOfTips(plan, key) !== null) {
    checkNotMixingBoxSettings(plan, stage);
  }
}

// Throws if `beforeId` is one of a mixing box's mix steps other than its first: something added there
// would go inside it.
function checkNotInsideMixingBox(plan, beforeId) {
  const owner = beforeId === null ? null : mixingBoxOwning(plan, beforeId);
  if (owner !== null && owner.stages[0] !== beforeId) {
    throw new Error(MIXING_BOX_STAYS_TOGETHER);
  }
}

// Throws if addStage or addMixStep can't add a stage before `beforeId` (with or without `takeTips`)
// beside a mixing box: inside it; with takeTips, before its first mix step (the new stage would take
// its tips); or joining its last mix step's tips: without takeTips before the stage just after it,
// or at the end (null) when its last mix step is the plan's last. `beforeId` is a stage or null
// (checked already).
function checkStageAddBesideMixingBoxes(plan, beforeId, takeTips) {
  checkNotInsideMixingBox(plan, beforeId);
  if (takeTips && beforeId !== null && mixingBoxOwning(plan, beforeId) !== null) {
    throw new Error(MIXING_BOX_STAYS_TOGETHER);
  }
  const joinsBoxTips =
    beforeId === null
      ? plan.stageOrder.length > 0 && mixingBoxOwning(plan, plan.stageOrder.at(-1)) !== null
      : !takeTips && isJustAfterMixingBox(plan, beforeId);
  if (joinsBoxTips) {
    throw new Error(
      "A stage added here would share the mixing box's tips. Add it with new tips, from the seam " +
        "between tip groups.",
    );
  }
}

// Throws if the tip change at `key` belongs to a mixing box (one of its mix steps'), or keeps the
// stage just after one off its tips (section 5).
function checkNoMixingBoxNeedsTips(plan, key) {
  if (mixingBoxOwning(plan, key) !== null) {
    throw new Error("Every mix step of a mixing box starts on new tips, so these can't be removed.");
  }
  if (isJustAfterMixingBox(plan, key)) {
    throw new Error(
      `This tip change keeps ${stageNamedInText(plan, key)}, off the mixing box's tips. ` +
        "A mixing box never shares tips with other stages.",
    );
  }
}

// A copy of `mixingBox` as a plan stores it, checked strictly (setMixingBoxes' order), `number` being
// its place in the list from 1.
function checkedStoredMixingBox(plan, mixingBox, number) {
  if (!hasExactly(mixingBox, MIXING_BOX_PROPERTIES)) {
    throw new Error(`Mixing box ${number} must be an object with exactly ${listNamesWithAnd(MIXING_BOX_PROPERTIES)}.`);
  }
  const { id } = mixingBox;
  if (typeof id !== "string" || !/^m[1-9][0-9]*$/.test(id)) {
    throw new Error(`Mixing box ${number}'s ID must be "m" and a whole number, like "m1", but got ${describeValue(id)}.`);
  }
  return withPrefix(`Mixing box ${number}: `, () => {
    checkMixingWay(mixingBox.way);
    const { stages } = mixingBox;
    if (!Array.isArray(stages) || stages.length === 0 || !stages.every((stage) => typeof stage === "string")) {
      throw new Error("its stages must be a non-empty list of stage IDs.");
    }
    checkMixingBoxStagesInPlan(plan, stages);
    checkMixingBoxStages(plan, stages, null);
    return { id, way: mixingBox.way, stages: [...stages] };
  });
}

// Throws if a stored mixing box's stage isn't in the plan, or is listed twice.
function checkMixingBoxStagesInPlan(plan, stages) {
  const seen = new Set();
  for (const stage of stages) {
    if (!plan.stageList.has(stage)) {
      throw new Error(`its stage ${describeValue(stage)} isn't in the plan.`);
    }
    if (seen.has(stage)) {
      throw new Error(`stage ${describeValue(stage)} is listed twice.`);
    }
    seen.add(stage);
  }
}

// Throws unless a mixing box's `stages` (IDs in the plan, each once) are as its mix steps must be, in
// section 5's order: each a mix step, mixing at least one well, named by its place ("Mix 2 of 3");
// with `tips` null (a box in place), consecutive in stage order and each the only stage of its tip
// group; every one loading the first's tips (their tip groups', or, for a paste, `tips`, each
// { tipType, probes } in order); no well mixed by two of them. A paste checks its stages before
// they're placed, so it gives their copied tips.
function checkMixingBoxStages(plan, stages, tips) {
  for (const stage of stages) {
    if (!isMixStep(plan, stage)) {
      throw new Error(`stage ${describeValue(stage)} isn't a mix step.`);
    }
    if (transfersIn(plan, stage).length === 0) {
      throw new Error(`stage ${describeValue(stage)} mixes no wells.`);
    }
  }
  stages.forEach((stage, index) => {
    const name = `Mix ${index + 1} of ${stages.length}`;
    if (plan.stageList.get(stage).name !== name) {
      throw new Error(`stage ${describeValue(stage)} must be named “${name}”, by its place.`);
    }
  });
  if (tips === null) {
    checkMixingBoxStagesPlaced(plan, stages);
  }
  checkSameTips(
    stages.map((stage, index) => ({ stage, tips: tips === null ? tipsInUseAt(plan, stage) : tips[index] })),
  );
  checkNoWellInTwoMixSteps(plan, stages);
}

// Throws unless a stored mixing box's stages are consecutive in stage order and each is the only
// stage of its tip group: each starts one (its first, then each after it), and so does the stage
// just after its last.
function checkMixingBoxStagesPlaced(plan, stages) {
  const order = plan.stageOrder;
  const places = stages.map((stage) => order.indexOf(stage));
  if (places.some((place, index) => index > 0 && place !== places[index - 1] + 1)) {
    throw new Error("its stages must come one after another, in stage order.");
  }
  const after = order[places.at(-1) + 1];
  const sharing =
    stages.find((stage) => !isFirstOfTipGroup(plan, stage)) ??
    (after !== undefined && !isFirstOfTipGroup(plan, after) ? stages.at(-1) : undefined);
  if (sharing !== undefined) {
    throw new Error(
      `stage ${describeValue(sharing)} shares tips with another stage. ` +
        "Every mix step of a mixing box starts on new tips.",
    );
  }
}

// Throws unless every entry of `entries` ({ stage, tips }) loads the first one's tips, naming the
// first that doesn't, e.g. 'its mix steps must all load the same tips, but stage "6" loads BC1070
// on 8 probes and stage "5" BC230 on 4.'
function checkSameTips(entries) {
  const [first] = entries;
  const differing = entries.find(
    (entry) =>
      entry.tips.tipType !== first.tips.tipType || JSON.stringify(entry.tips.probes) !== JSON.stringify(first.tips.probes),
  );
  if (differing !== undefined) {
    throw new Error(
      `its mix steps must all load the same tips, but stage ${describeValue(differing.stage)} loads ` +
        `${differing.tips.tipType} on ${countOf(differing.tips.probes.length, "probe")} and stage ` +
        `${describeValue(first.stage)} ${first.tips.tipType} on ${first.tips.probes.length}.`,
    );
  }
}

// Throws if a well is mixed by two of a mixing box's `stages`, e.g. 'Plate1 A1 is mixed by two of its
// mix steps.'
function checkNoWellInTwoMixSteps(plan, stages) {
  const seen = new Set();
  for (const stage of stages) {
    for (const end of mixedWellsOf(plan, stage)) {
      if (seen.has(wellKey(end))) {
        throw new Error(`${wellText(end)} is mixed by two of its mix steps.`);
      }
      seen.add(wellKey(end));
    }
  }
}

// A count and its noun, "1 probe" or "8 probes".
function countOf(count, noun) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

// Throws if two mixing boxes share an ID: 'Mixing boxes 1 and 3 both have the ID "m2".'
function checkMixingBoxIdsUnique(mixingBoxes) {
  const firstById = new Map();
  mixingBoxes.forEach(({ id }, index) => {
    if (firstById.has(id)) {
      throw new Error(`Mixing boxes ${firstById.get(id) + 1} and ${index + 1} both have the ID ${describeValue(id)}.`);
    }
    firstById.set(id, index);
  });
}

// Throws if a stage is owned by two mixing boxes, e.g. 'Stage "5" belongs to two mixing boxes, 1 and
// 2.' (A randomization's or transfer table's stage is never a mix step, which their own checks
// refuse, so a stage owned by one of them and a mixing box is refused by the mix step check.)
function checkMixingBoxStagesOwnedOnce(mixingBoxes) {
  const ownerByStage = new Map();
  mixingBoxes.forEach((mixingBox, index) => {
    for (const stage of mixingBox.stages) {
      if (ownerByStage.has(stage)) {
        throw new Error(
          `Stage ${describeValue(stage)} belongs to two mixing boxes, ${ownerByStage.get(stage) + 1} and ${index + 1}.`,
        );
      }
      ownerByStage.set(stage, index);
    }
  });
}

// Throws if a randomization without stages sits before one of a mixing box's mix steps other than
// its first, e.g. 'Randomization 2 sits before stage "5", inside mixing box 1. …'
function checkNoRandomizationInsideMixingBox(plan, mixingBoxes) {
  plan.randomizations.forEach((randomization, index) => {
    if (randomization.stages.length > 0 || randomization.beforeId === null) {
      return;
    }
    const boxIndex = mixingBoxes.findIndex((mixingBox) => mixingBox.stages.slice(1).includes(randomization.beforeId));
    if (boxIndex !== -1) {
      throw new Error(
        `Randomization ${index + 1} sits before stage ${describeValue(randomization.beforeId)}, inside ` +
          `mixing box ${boxIndex + 1}. A randomization sits between tip groups.`,
      );
    }
  });
}

// --- Moving and copying ---

// What copied items say they are, and the version of their form this module writes and reads
// (transfer-designer.md, "Moving and copying"). Exported, so a tool can recognize copied items on
// the system clipboard by the same text.
export const COPIED_ITEMS_FORMAT = "biomek-tools copied items";
export const COPIED_ITEMS_VERSION = 7;

// The versions of copied items this module reads: version 1 (before several filler wells), version
// 2 (before sources sharing tips; section 3, "Copied items version 2"), version 3 (before transfer
// tables, "Copied items version 3"), version 4 (before a randomization's settings lived on its
// stages, "Copied items version 4"), version 5 (before mixing boxes, "Copied items version 5"),
// version 6 (before GP_v2's names and speeds, "Copied items version 6") and the one it writes
// ("Copied items version 7").
const COPIED_ITEMS_VERSIONS_READ = [1, 2, 3, 4, 5, 6, COPIED_ITEMS_VERSION];

// The first version of copied items whose settings have GP_v2's names and the two speeds (section 3,
// "Copied items version 7"); older copies' settings are translated with fromGpV1Settings.
const FIRST_COPIED_VERSION_WITH_SPEEDS = 7;

// The first version of copied items that may hold mixing boxes.
const FIRST_COPIED_VERSION_WITH_MIXING_BOXES = 6;

// The first version of copied items whose randomizations with stages hold null settings, tipType
// and probes (section 3, "Copied items version 5").
const FIRST_COPIED_VERSION_WITH_STAGE_SETTINGS = 5;

// The first version of copied items that may hold transfer tables.
const FIRST_COPIED_VERSION_WITH_TRANSFER_TABLES = 4;

// The first version of copied items whose randomizations' sources hold sharesTips, and whose owned
// stages' tips may be null (sharing the tips of the stage before).
const FIRST_COPIED_VERSION_SHARING_TIPS = 3;

// The kinds of item (docs/glossary.md, "Item"), as items name them.
const ITEM_KINDS = ["stage", "tipGroup", "randomization", "transferTable", "mixingBox"];

// The properties of each part of copied items, exactly (section 3, "Moving and copying").
const COPIED_ITEMS_PROPERTIES = ["format", "version", "items"];
const COPIED_STAGE_ITEM_PROPERTIES = ["kind", "stage", "tips", "group"];
const COPIED_TIP_GROUP_PROPERTIES = ["kind", "tips", "stages"];
const COPIED_RANDOMIZATION_PROPERTIES = ["kind", "randomization", "stages"];
const COPIED_STAGE_PROPERTIES = ["name", "settings", "transfers"];
const COPIED_TRANSFER_PROPERTIES = ["source", "destination", "volume"];
const COPIED_TIPS_PROPERTIES = ["tipType", "probes"];
const COPIED_OWNED_STAGE_PROPERTIES = ["labware", "well", "stage", "tips"];
const COPIED_TRANSFER_TABLE_PROPERTIES = ["kind", "transferTable", "stages"];
const COPIED_TABLE_STAGE_PROPERTIES = ["component", "stage", "tips"];
const COPIED_MIXING_BOX_PROPERTIES = ["kind", "mixingBox", "stages"];
const COPIED_MIXING_BOX_VALUES = ["way"];
const COPIED_MIX_STEP_PROPERTIES = ["stage", "tips"];

// The column's boxes, in order, between Start and End (section 3, "Moving and copying"): each an
// ordinary tip group, { kind: "tipGroup", key, tipType, probes, stages }, a randomization,
// { kind: "randomization", id, tipGroups }, with its stages' tip groups (in stage order, each holding
// one or more of its stages, as its sources share tips; [] while it has none), or a transfer table,
// { kind: "transferTable", id, tipGroups }, each of its tip groups holding one of its stages. A
// mixing box, { kind: "mixingBox", id, tipGroups }, likewise, each holding one of its mix steps. A
// randomization without stages sits just before the box whose first
// stage is its beforeId (last for null), several at one place in the order of `randomizations`.
// e.g. [{ kind: "tipGroup", key: "start", tipType: "BC230", probes: [1, 2, 3, 4], stages: ["1", "2"] },
// { kind: "randomization", id: "r1", tipGroups: [{ key: "5", … }] }].
export function columnBoxes(plan) {
  const groups = tipGroups(plan);
  // The boxes of the randomizations without stages sitting just before stage `beforeId`.
  const notRunAt = (beforeId) =>
    plan.randomizations
      .filter((randomization) => randomization.stages.length === 0 && randomization.beforeId === beforeId)
      .map((randomization) => ({ kind: "randomization", id: randomization.id, tipGroups: [] }));
  const boxes = [];
  let index = 0;
  while (index < groups.length) {
    const first = groups[index].stages[0];
    boxes.push(...notRunAt(first));
    const owner = ownerOf(plan, first);
    if (owner === null) {
      const { key, tipType, probes, stages } = groups[index];
      boxes.push({ kind: "tipGroup", key, tipType, probes, stages });
      index += 1;
      continue;
    }
    const owned = new Set(owner.stages.map((entry) => entry.stage));
    const its = [];
    while (index < groups.length && owned.has(groups[index].stages[0])) {
      its.push(groups[index]);
      index += 1;
    }
    boxes.push({ kind: owner.kind, id: owner.id, tipGroups: its });
  }
  boxes.push(...notRunAt(null));
  return boxes;
}

// What owns stage `stageId`: { kind: "randomization", "transferTable" or "mixingBox", id, stages }
// (its owned stages, each as { stage }), or null for an ordinary stage.
function ownerOf(plan, stageId) {
  const randomization = randomizationOf(plan, stageId);
  if (randomization !== null) {
    return { kind: "randomization", id: randomization, stages: randomizationAt(plan, randomization).stages };
  }
  const transferTable = transferTableOwning(plan, stageId);
  if (transferTable !== null) {
    return { kind: "transferTable", id: transferTable.id, stages: transferTable.stages };
  }
  const mixingBox = mixingBoxOwning(plan, stageId);
  return mixingBox === null
    ? null
    : { kind: "mixingBox", id: mixingBox.id, stages: mixingBox.stages.map((stage) => ({ stage })) };
}

// Returns { plan, placed }: the plan with `items` (each { kind, id }) moved to `place`, as one edit,
// following the container rule (section 3, "Moving and copying"). Every stage keeps its ID, name,
// settings and transfers; only stageOrder, tipChanges, the operation list's order and the
// randomizations change (and the order of the transfer tables and mixing boxes). `placed` is the moved items, in column order. If nothing would change, the
// same plan is given back, with `placed` the items. Throws, in section 5's order of checks, e.g.
// moveItems(plan, [{ kind: "stage", id: "3" }], { kind: "inTipGroup", index: 0, position: 1 }).
export function moveItems(plan, items, place) {
  const boxes = columnBoxes(plan);
  const entries = checkedItems(plan, items, "move", boxes);
  checkPlace(boxes, place, entries.some(isContainerEntry), (id) =>
    entries.every((entry) => entry.kind === "stage" && transferTableOf(plan, entry.id) === id),
  );
  checkNoOwnedStageAlone(plan, entries, place);
  if (place.kind === "inTransferTable") {
    return moveInsideTransferTable(plan, entries, boxes[place.index], place.position);
  }
  const layout = layoutOf(plan, boxes);
  const movedStages = new Set(entries.filter((entry) => entry.kind === "stage").map((entry) => entry.id));
  const movedBoxes = new Set(entries.filter(isContainerEntry).map((entry) => entry.boxIndex));
  const pieces = entries.map((entry) =>
    entry.kind === "stage"
      ? { kind: "stage", id: entry.id, tips: layout[entry.boxIndex].tips, runKey: `box ${entry.boxIndex}` }
      : { kind: "box", box: layout[entry.boxIndex] },
  );
  const anchor = anchorOf(layout, place, movedStages, movedBoxes);
  const remaining = layoutWithout(layout, movedStages, movedBoxes, place);
  const moved = planFromLayout(
    plan,
    withPiecesPlaced(remaining, pieces, place, anchor),
    plan.randomizations,
    plan.transferTables,
    plan.mixingBoxes,
  );
  const placed = entries.map(({ kind, id }) => ({ kind, id }));
  if (sameArrangement(plan, moved)) {
    return { plan, placed };
  }
  return { plan: withOperationsInStageOrder(moved), placed };
}

// The copied items for `items` (each { kind, id }, of this plan), in column order, as plain data
// that survives JSON (section 3, "Moving and copying"), e.g. copyOf(plan, [{ kind: "stage", id:
// "2" }]) → { format: "biomek-tools copied items", version: 3, items: [{ kind: "stage", stage: {
// name, settings, transfers }, tips: { tipType, probes }, group: 1 }] }. A stage entry's `group`
// numbers the tip group it came from, from 1 in column order, so a paste keeps stages from
// different tip groups apart. Doesn't change the plan. Throws, as moveItems does, if `items` isn't
// a list of items of this plan.
export function copyOf(plan, items) {
  const boxes = columnBoxes(plan);
  const entries = checkedItems(plan, items, "copy", boxes);
  const groupNumbers = new Map();
  const copied = entries.map((entry) => {
    const item = copiedItem(plan, boxes, entry);
    if (entry.kind === "stage") {
      const groupKey = tipGroupKeyOf(plan, entry.id);
      if (!groupNumbers.has(groupKey)) {
        groupNumbers.set(groupKey, groupNumbers.size + 1);
      }
      item.group = groupNumbers.get(groupKey);
    }
    return item;
  });
  // Through JSON, so nothing in the result is shared with the (frozen) plan.
  return JSON.parse(
    JSON.stringify({ format: COPIED_ITEMS_FORMAT, version: COPIED_ITEMS_VERSION, items: copied }),
  );
}

// Returns { plan, placed }: the plan with copies of `items` at `place`, as one edit; the same as
// pasteItems(plan, copyOf(plan, items), place). Throws as copyOf, then pasteItems, do.
export function copyItems(plan, items, place) {
  return pasteItems(plan, copyOf(plan, items), place);
}

// Returns { plan, placed }: the plan with `copied` (copied items, from copyOf, perhaps of another
// plan, perhaps through the system clipboard) at `place`, as one edit, following the container rule:
// each stage a new stage, each randomization, transfer table and mixing box a new one (section 3,
// "Moving and copying").
// `placed` is the pasted things, as items of the new plan, in column order. Everything is checked,
// as opening a plan file is, and refused with "Can't paste: " and the reason.
export function pasteItems(plan, copied, place) {
  const copiedItems = checkCopiedForm(copied);
  let working = plan;
  const pieces = [];
  const created = [];
  const createdTables = [];
  const createdBoxes = [];
  copiedItems.forEach((item, index) => {
    checkCopiedItemForm(item, index + 1, copied.version);
    const result = withPrefix(`Can't paste: item ${index + 1}: `, () =>
      pastedPiece(
        working,
        itemAsVersion7(itemAsVersion3(item, copied.version), copied.version),
        {
          randomizations: [...plan.randomizations, ...created],
          transferTables: [...plan.transferTables, ...createdTables],
          mixingBoxes: [...plan.mixingBoxes, ...createdBoxes],
        },
        copied.version,
      ),
    );
    working = result.plan;
    pieces.push(result.piece);
    if (result.randomization !== undefined) {
      created.push(result.randomization);
    }
    if (result.transferTable !== undefined) {
      createdTables.push(result.transferTable);
    }
    if (result.mixingBox !== undefined) {
      createdBoxes.push(result.mixingBox);
    }
  });
  const boxes = columnBoxes(plan);
  // Nothing pasted is a stage of a transfer table already in the plan, so a place inside one is
  // refused. (Nor is one of a mixing box: nothing is ever put inside one.)
  checkPlace(boxes, place, pieces.some((piece) => piece.kind === "box"), () => false);
  const layout = layoutOf(plan, boxes);
  const anchor = anchorOf(layout, place, new Set(), new Set());
  const everyBox = layout.map((box, boxIndex) => ({ boxIndex, box }));
  const arranged = withPiecesPlaced(everyBox, pieces, place, anchor);
  const pasted = planFromLayout(
    working,
    arranged,
    [...plan.randomizations, ...created],
    [...plan.transferTables, ...createdTables],
    [...plan.mixingBoxes, ...createdBoxes],
  );
  return { plan: withOperationsInStageOrder(pasted), placed: pieces.map(placedItemOf) };
}

// --- Deleting ---

// How deleteItems removes each kind of owner (a container with stages of its own), by its kind:
// as its own Remove does.
const OWNER_REMOVERS = Object.freeze({
  randomization: (plan, id) => removeRandomization(plan, id),
  transferTable: (plan, id) => removeTransferTable(plan, id),
  mixingBox: (plan, id) => removeMixingBox(plan, id),
});

// Returns { plan, removed, deleted }: the plan without `items` (stages, tip groups, randomizations,
// transfer tables and mixing boxes, in any mix, each { kind, id }), as one edit (section 3,
// "Deleting"); `removed`, how many stages were taken out; `deleted`, the items deleted, in column
// order, a stage of a listed container left out and an item listed twice once. Randomizations,
// transfer tables and mixing boxes go first, in column order, each as its own Remove removes it,
// then the stages left, in column order, each as removeStage removes it, so a tip group whose first
// stage goes keeps its tips. Throws, in section 5's order: the list and each item (as moveItems),
// then a randomization's, transfer table's or mixing box's stage without its owner, then every
// stage of the plan, e.g. deleteItems(plan, [{ kind: "tipGroup", id: "3" }]).
export function deleteItems(plan, items) {
  const entries = checkedItemsToDelete(plan, items);
  let deleting = plan;
  // Randomizations, transfer tables and mixing boxes first, together, in column order (entries are in it).
  for (const entry of entries.filter((candidate) => OWNER_REMOVERS[candidate.kind] !== undefined)) {
    deleting = OWNER_REMOVERS[entry.kind](deleting, entry.id);
  }
  for (const id of ordinaryStagesOf(plan, entries)) {
    deleting = removeStage(deleting, id);
  }
  return {
    plan: deleting,
    removed: plan.stageOrder.length - deleting.stageOrder.length,
    deleted: entries.map(({ kind, id }) => ({ kind, id })),
  };
}

// The items in `items`, checked for deleting from `plan` and in column order, as checkedItems gives
// them. Throws as checkedItems does (with "delete"), then if a randomization's, transfer table's or
// mixing box's stage is listed without its owner (the first in column order), then if they're every stage of the
// plan, which needs at least one.
function checkedItemsToDelete(plan, items) {
  const boxes = columnBoxes(plan);
  const entries = checkedItems(plan, items, "delete", boxes);
  // A stage of a listed owner was left out by checkedItems, so any stage with an owner is alone.
  const ownedAlone = entries.find((entry) => entry.kind === "stage" && ownerOf(plan, entry.id) !== null);
  if (ownedAlone !== undefined) {
    throw new Error(ownedStageDeleteMessage(plan, ownedAlone.id));
  }
  const stageCount = entries.reduce((count, entry) => count + stagesOfEntry(plan, boxes, entry).length, 0);
  if (stageCount === plan.stageOrder.length) {
    throw new Error(
      "That's every stage in the plan, and a plan needs at least one. Leave one stage, or add a new one first.",
    );
  }
  return entries;
}

// The message refusing to delete stage `id`, a randomization's, transfer table's or mixing box's,
// without its owner, e.g. "Stage 5, “Drug A”, belongs to a randomization: delete the whole
// randomization, or change it in its card."
function ownedStageDeleteMessage(plan, id) {
  const kind = ownerOf(plan, id).kind;
  if (kind === "randomization") {
    return `${stageNamed(plan, id)}, belongs to a randomization: delete the whole randomization, or change it in its card.`;
  }
  if (kind === "mixingBox") {
    return `${stageNamed(plan, id)}, belongs to a mixing box: delete the whole mixing box, or change it in its wizard.`;
  }
  return `${stageNamed(plan, id)}, belongs to a transfer table: delete the whole transfer table, or change it in its wizard.`;
}

// The IDs of the stages a checked entry (from checkedItems) holds, in stage order: a stage's own;
// every stage of a tip group, randomization, transfer table or mixing box box (none for a
// randomization that hasn't run).
function stagesOfEntry(plan, boxes, entry) {
  if (entry.kind === "stage") {
    return [entry.id];
  }
  const box = boxes[entry.boxIndex];
  return box.kind === "tipGroup" ? [...box.stages] : box.tipGroups.flatMap((group) => group.stages);
}

// The IDs of the ordinary stages the checked `entries` delete (listed stages, and every stage of a
// listed tip group), in column order.
function ordinaryStagesOf(plan, entries) {
  const boxes = columnBoxes(plan);
  return entries
    .filter((entry) => entry.kind === "stage" || entry.kind === "tipGroup")
    .flatMap((entry) => stagesOfEntry(plan, boxes, entry));
}

// --- Moving and copying: helpers ---

// The items in `items`, checked and in column order, each as { kind, id, boxIndex, order }: its
// box's index in `boxes` and its place for sorting. A stage inside a listed tip group or randomization
// is left out, and an item listed twice counts once. Throws, in section 5's order: the list, then each
// item in turn (its form, that it's in the plan, a tip group's ID starting one). `verb` is "move" or
// "copy" or "delete", for the message about the list.
function checkedItems(plan, items, verb, boxes) {
  if (!Array.isArray(items) || items.length === 0) {
    const got = Array.isArray(items) ? "an empty list" : describeValue(items);
    throw new Error(
      `The things to ${verb} must be a list of stages, tip groups, randomizations, transfer tables or mixing boxes, but got ${got}.`,
    );
  }
  const where = columnPlaces(boxes);
  const found = items.map((item, index) => locatedItem(plan, item, index + 1, where));
  const containers = new Set(found.filter(isContainerEntry).map((entry) => entry.boxIndex));
  const seen = new Set();
  const kept = found.filter((entry) => {
    const key = `${entry.kind} ${entry.id}`;
    if (seen.has(key) || (entry.kind === "stage" && containers.has(entry.boxIndex))) {
      return false;
    }
    seen.add(key);
    return true;
  });
  return kept.sort((first, second) => first.boxIndex - second.boxIndex || first.order - second.order);
}

// Where everything is in the column's `boxes`: { stages, groupStarts, randomization, transferTable,
// mixingBox }, Maps from a stage's ID to { boxIndex, order } (its place in its box), from an
// ordinary tip group's first stage to its box's index, and from a randomization's, transfer table's
// or mixing box's ID to its box's index (each Map named by its box's kind).
function columnPlaces(boxes) {
  const stages = new Map();
  const groupStarts = new Map();
  const owners = { randomization: new Map(), transferTable: new Map(), mixingBox: new Map() };
  boxes.forEach((box, boxIndex) => {
    if (box.kind === "tipGroup") {
      groupStarts.set(box.stages[0], boxIndex);
      box.stages.forEach((id, place) => stages.set(id, { boxIndex, order: place + 1 }));
    } else {
      owners[box.kind].set(box.id, boxIndex);
      // Its tip groups may hold several stages each (sources sharing tips), so every stage is noted.
      box.tipGroups
        .flatMap((group) => group.stages)
        .forEach((id, place) => stages.set(id, { boxIndex, order: place + 1 }));
    }
  });
  return { stages, groupStarts, ...owners };
}

// Item number `number` of a list, checked and located in the column (`where`, from columnPlaces):
// { kind, id, boxIndex, order }, `order` being 0 for a tip group or randomization (it comes before
// its own stages). Throws if it isn't { kind, id } with a known kind, isn't in the plan, or, for a
// tip group, its ID doesn't start an ordinary tip group.
function locatedItem(plan, item, number, where) {
  if (!isObject(item) || !ITEM_KINDS.includes(item.kind)) {
    throw new Error(
      `Item ${number} must be { kind, id }, with kind "stage", "tipGroup", "randomization", "transferTable" or "mixingBox", ` +
        `but got ${describeValue(isObject(item) ? item.kind : item)}.`,
    );
  }
  const { kind, id } = item;
  if (kind === "randomization") {
    checkRandomizationExists(plan, id);
    return { kind, id, boxIndex: where.randomization.get(id), order: 0 };
  }
  if (kind === "transferTable") {
    checkTransferTableExists(plan, id);
    return { kind, id, boxIndex: where.transferTable.get(id), order: 0 };
  }
  if (kind === "mixingBox") {
    checkMixingBoxExists(plan, id);
    return { kind, id, boxIndex: where.mixingBox.get(id), order: 0 };
  }
  if (!plan.stageList.has(id)) {
    throw new Error(`There's no stage ${describeValue(id)} in the plan.`);
  }
  if (kind === "stage") {
    return { kind, id, ...where.stages.get(id) };
  }
  if (!where.groupStarts.has(id)) {
    throw new Error(`Stage ${describeValue(id)} doesn't start a tip group, so it can't name one.`);
  }
  return { kind, id, boxIndex: where.groupStarts.get(id), order: 0 };
}

// True if a located item (or an entry of one) is a container: a tip group, a randomization, a
// transfer table or a mixing box.
function isContainerEntry(entry) {
  return entry.kind !== "stage";
}

// Throws unless `place` is a place in the column of `boxes`, checked in section 5's order: its form
// and range, then that a place inside names a tip group's box (or, for inTransferTable, a transfer
// table's), then its position, then the container rule (`holdsContainer`: what goes there holds a
// tip group, randomization, transfer table or mixing box, which goes only between boxes; inside a transfer
// table, `onlyStagesOf(id)` must say what goes there is only that transfer table's stages). The place
// is { kind: "between", index }, { kind: "inTipGroup", index, position } or { kind:
// "inTransferTable", index, position }.
function checkPlace(boxes, place, holdsContainer, onlyStagesOf) {
  const formError = new Error(
    `The place must be between boxes (index 0 to ${boxes.length}), inside a tip group or inside a transfer table, ` +
      `but got ${JSON.stringify(place) ?? String(place)}.`,
  );
  if (!isObject(place) || !Number.isInteger(place.index) || place.index < 0) {
    throw formError;
  }
  if (place.kind === "between") {
    if (place.index > boxes.length) {
      throw formError;
    }
    return;
  }
  if ((place.kind !== "inTipGroup" && place.kind !== "inTransferTable") || place.index >= boxes.length) {
    throw formError;
  }
  const box = boxes[place.index];
  const ownStagesOnly = `Box ${place.index} is a transfer table: only its own stages can be moved inside it.`;
  if (place.kind === "inTransferTable") {
    if (box.kind !== "transferTable") {
      throw new Error(`Box ${place.index} isn't a transfer table.`);
    }
    checkPosition(place, box.tipGroups.length);
    if (!onlyStagesOf(box.id)) {
      throw new Error(ownStagesOnly);
    }
    return;
  }
  if (box.kind === "randomization") {
    throw new Error(`Box ${place.index} is a randomization: nothing can be put inside it.`);
  }
  if (box.kind === "mixingBox") {
    throw new Error(`Box ${place.index} is a mixing box: nothing can be put inside it.`);
  }
  if (box.kind === "transferTable") {
    throw new Error(ownStagesOnly);
  }
  checkPosition(place, box.stages.length);
  if (holdsContainer) {
    throw new Error(
      "A tip group, randomization, transfer table or mixing box can't go inside another tip group: put it between tip groups.",
    );
  }
}

// Throws unless a place inside a box has a position from 0 to `count` (its stages), e.g. 'Box 2 has
// positions 0 to 3, but got 7.'
function checkPosition(place, count) {
  const { position } = place;
  if (!Number.isInteger(position) || position < 0 || position > count) {
    throw new Error(`Box ${place.index} has positions 0 to ${count}, but got ${describeValue(position)}.`);
  }
}

// Throws if `entries` (checked items) hold a stage a randomization owns without that randomization:
// a randomization's stages move only with it (ADR 0014); then a transfer table's stage without its
// transfer table, unless `place` is inside its own transfer table (checkPlace has made sure every
// stage moved there is that table's); then a mixing box's mix step without its mixing box, to any
// place (its order is worked out, not chosen). Owned stages are left out of `entries` already when their
// owner is listed.
function checkNoOwnedStageAlone(plan, entries, place) {
  const owned = entries.find((entry) => entry.kind === "stage" && randomizationOf(plan, entry.id) !== null);
  if (owned !== undefined) {
    throw new Error(
      `${stageNamed(plan, owned.id)}, belongs to a randomization, which moves its stages with it: ` +
        "move the whole randomization, or copy the stage.",
    );
  }
  const tableStage = entries.find((entry) => entry.kind === "stage" && transferTableOf(plan, entry.id) !== null);
  if (tableStage !== undefined && place.kind !== "inTransferTable") {
    throw new Error(
      `${stageNamed(plan, tableStage.id)}, belongs to a transfer table, which moves its stages with it: ` +
        "move it within the table, move the whole transfer table, or copy the stage.",
    );
  }
  const mixStep = entries.find((entry) => entry.kind === "stage" && mixingBoxOwning(plan, entry.id) !== null);
  if (mixStep !== undefined) {
    throw new Error(
      `${stageNamed(plan, mixStep.id)}, belongs to a mixing box, which moves its mix steps with it: ` +
        "move the whole mixing box, or copy the mix step.",
    );
  }
}

// Returns { plan, placed }: the plan with `entries`, stages of the transfer table that is `box`,
// moved inside it to `position` (section 3, "Moving inside a transfer table"): in their column order,
// just before its stage at `position` that isn't moved (or at its bottom), each keeping its own tips
// (the plan's first takes the START tips set to its own), and the table's columns moved to match.
// The same plan, with `placed` the items, if the order doesn't change.
function moveInsideTransferTable(plan, entries, box, position) {
  const transferTable = transferTableAt(plan, box.id);
  const current = transferTable.stages.map((owned) => owned.stage);
  const movedIds = new Set(entries.map((entry) => entry.id));
  const moved = current.filter((id) => movedIds.has(id));
  const remaining = current.filter((id) => !movedIds.has(id));
  const anchor = current.slice(position).find((id) => !movedIds.has(id)) ?? null;
  const at = anchor === null ? remaining.length : remaining.indexOf(anchor);
  const newOrder = [...remaining.slice(0, at), ...moved, ...remaining.slice(at)];
  const placed = entries.map(({ kind, id }) => ({ kind, id }));
  if (JSON.stringify(newOrder) === JSON.stringify(current)) {
    return { plan, placed };
  }
  const tips = new Map(current.map((id) => [id, tipsInUseAt(plan, id)]));
  let moving = withStagesReordered(plan, newOrder);
  for (const id of newOrder) {
    moving = withOwnTipsAt(moving, id, tips.get(id));
  }
  const componentOf = new Map(transferTable.stages.map((owned) => [owned.stage, owned.component]));
  const lastKept = anchor === null ? remaining.at(-1) : null;
  const table = tableWithColumnsMoved(
    transferTable.table,
    moved.map((id) => componentOf.get(id)),
    anchor === null ? null : componentOf.get(anchor),
    lastKept === null ? null : componentOf.get(lastKept),
  );
  const updated = {
    ...transferTable,
    table,
    stages: newOrder.map((id) => transferTable.stages.find((owned) => owned.stage === id)),
  };
  moving = withParts(moving, {
    transferTables: moving.transferTables.map((candidate) => (candidate.id === updated.id ? updated : candidate)),
  });
  return { plan: moving, placed };
}

// `table` with the columns of `movedComponents` (their headers' trimmed text), in that order, taken
// out and put back just before the column of `beforeComponent`, or, for null, just after the column
// of `afterComponent`; every other column, the label column included, keeps its order among the
// rest, e.g. columns L, A, B, C with C moved before A → L, C, A, B.
function tableWithColumnsMoved(table, movedComponents, beforeComponent, afterComponent) {
  // The index of the column whose header names `component`.
  const columnOf = (component) => columnOfComponent(table, component);
  const movedColumns = movedComponents.map(columnOf);
  const rest = table[0].map((_, column) => column).filter((column) => !movedColumns.includes(column));
  const insertAt =
    beforeComponent !== null
      ? rest.indexOf(columnOf(beforeComponent))
      : rest.indexOf(columnOf(afterComponent)) + 1;
  const columns = [...rest.slice(0, insertAt), ...movedColumns, ...rest.slice(insertAt)];
  return table.map((row) => columns.map((column) => row[column]));
}

// The column as boxes that can be rearranged, one per box of `boxes`, in order: an ordinary tip
// group as { kind: "tipGroup", tips, stages }, a randomization as { kind: "randomization",
// randomization, groups }, a transfer table as { kind: "transferTable", transferTable, groups }, a
// mixing box as { kind: "mixingBox", mixingBox, groups }, each of `groups` { tips, stages }, one of
// its tip groups. `tips` is { tipType, probes }.
function layoutOf(plan, boxes) {
  return boxes.map((box) => {
    if (box.kind === "tipGroup") {
      return { kind: "tipGroup", tips: tipsOf(box), stages: box.stages };
    }
    const groups = box.tipGroups.map((group) => ({ tips: tipsOf(group), stages: group.stages }));
    if (box.kind === "randomization") {
      return { kind: "randomization", randomization: randomizationAt(plan, box.id), groups };
    }
    return box.kind === "transferTable"
      ? { kind: "transferTable", transferTable: transferTableAt(plan, box.id), groups }
      : { kind: "mixingBox", mixingBox: mixingBoxAt(plan, box.id), groups };
  });
}

// A tip group's tips, { tipType, probes }, e.g. { tipType: "BC230", probes: [1, 2, 3, 4] }.
function tipsOf(group) {
  return { tipType: group.tipType, probes: group.probes };
}

// Where moved or pasted things go, in `layout` (the column before the edit), for `place`, when the
// stages in `movedStages` and the boxes at the indexes in `movedBoxes` are taken out (section 3,
// "Places"): for a place inside a tip group, the first stage of that group at `position` or after it
// that isn't moved ({ stage }, or { stage: null } for its end); between boxes, the index of the first
// box at `index` or after it that isn't moved and keeps a stage ({ boxIndex }, or { boxIndex: null }
// for below the last). A randomization without stages stays, and counts.
function anchorOf(layout, place, movedStages, movedBoxes) {
  if (place.kind === "inTipGroup") {
    const stage = layout[place.index].stages
      .slice(place.position)
      .find((id) => !movedStages.has(id));
    return { stage: stage ?? null };
  }
  for (let boxIndex = place.index; boxIndex < layout.length; boxIndex += 1) {
    const box = layout[boxIndex];
    const keepsStage = box.kind !== "tipGroup" || box.stages.some((id) => !movedStages.has(id));
    if (!movedBoxes.has(boxIndex) && keepsStage) {
      return { boxIndex };
    }
  }
  return { boxIndex: null };
}

// `layout` without the moved things (section 3, the container rule): the boxes at the indexes in
// `movedBoxes` and the stages in `movedStages` taken out; a tip group left with no stages is gone,
// except the one `place` puts stages into, which is kept so it keeps its tips. Each box kept is
// given as { boxIndex, box }, its index in `layout` beside it.
function layoutWithout(layout, movedStages, movedBoxes, place) {
  const kept = [];
  layout.forEach((box, boxIndex) => {
    if (movedBoxes.has(boxIndex)) {
      return;
    }
    if (box.kind !== "tipGroup") {
      kept.push({ boxIndex, box });
      return;
    }
    const stages = box.stages.filter((id) => !movedStages.has(id));
    const isTarget = place.kind === "inTipGroup" && place.index === boxIndex;
    if (stages.length > 0 || isTarget) {
      kept.push({ boxIndex, box: { ...box, stages } });
    }
  });
  return kept;
}

// The column's boxes with `pieces` put at `place`, at `anchor` (anchorOf), as a list of layout
// boxes (section 3, the container rule). `remaining` is the column without them, each box beside its
// index before the edit (layoutWithout; for a paste, every box). Pieces are { kind: "stage", id,
// tips, runKey } or { kind: "box", box }: stages put inside a tip group join it; put between boxes,
// each run of consecutive stages with one `runKey` becomes a tip group of its own, loading `tips`.
function withPiecesPlaced(remaining, pieces, place, anchor) {
  if (place.kind === "inTipGroup") {
    const ids = pieces.map((piece) => piece.id);
    return remaining.map(({ boxIndex, box }) => {
      if (boxIndex !== place.index) {
        return box;
      }
      const at = anchor.stage === null ? box.stages.length : box.stages.indexOf(anchor.stage);
      return { ...box, stages: [...box.stages.slice(0, at), ...ids, ...box.stages.slice(at)] };
    });
  }
  const boxes = remaining.map(({ box }) => box);
  const at =
    anchor.boxIndex === null
      ? boxes.length
      : remaining.findIndex(({ boxIndex }) => boxIndex === anchor.boxIndex);
  return [...boxes.slice(0, at), ...boxesFromPieces(pieces), ...boxes.slice(at)];
}

// The layout boxes `pieces` make between boxes: a box piece as its own box; consecutive stage pieces
// with one `runKey` as one new tip group, loading the first one's tips, e.g. two stages from one
// tip group → one tip group holding both.
function boxesFromPieces(pieces) {
  const boxes = [];
  let runKey = null;
  for (const piece of pieces) {
    if (piece.kind === "box") {
      boxes.push(piece.box);
      runKey = null;
    } else if (runKey !== null && piece.runKey === runKey) {
      boxes.at(-1).stages.push(piece.id);
    } else {
      boxes.push({ kind: "tipGroup", tips: piece.tips, stages: [piece.id] });
      runKey = piece.runKey;
    }
  }
  return boxes;
}

// The plan arranged as `layout` says, from `plan`'s stages: its stage order, its tip changes (one per
// tip group, the first the START one), its randomizations (from `randomizations`, those in the
// layout), in column order, each sitting before the first stage of the next box below it that has
// one, or null (section 3, "Where randomizations sit afterwards"), its transfer tables (from
// `transferTables`) and its mixing boxes (from `mixingBoxes`), in column order. The operation list isn't put in the new order here
// (withOperationsInStageOrder).
function planFromLayout(plan, layout, randomizations, transferTables, mixingBoxes) {
  const stageOrder = [];
  const tipChanges = {};
  const groups = layout.flatMap((box) => (box.kind === "tipGroup" ? [box] : box.groups));
  for (const group of groups) {
    const key = stageOrder.length === 0 ? START : group.stages[0];
    tipChanges[key] = { tipType: group.tips.tipType, probes: [...group.tips.probes] };
    stageOrder.push(...group.stages);
  }
  const placed = [];
  layout.forEach((box, index) => {
    if (box.kind !== "randomization") {
      return;
    }
    const beforeId = firstStageBelow(layout, index);
    const randomization = randomizations.find((candidate) => candidate.id === box.randomization.id);
    placed.push(randomization.beforeId === beforeId ? randomization : { ...randomization, beforeId });
  });
  const tablesPlaced = layout
    .filter((box) => box.kind === "transferTable")
    .map((box) => transferTables.find((candidate) => candidate.id === box.transferTable.id));
  const boxesPlaced = layout
    .filter((box) => box.kind === "mixingBox")
    .map((box) => mixingBoxes.find((candidate) => candidate.id === box.mixingBox.id));
  return withParts(plan, {
    stageOrder: sameOrNew(plan.stageOrder, stageOrder),
    tipChanges: sameOrNew(plan.tipChanges, tipChanges),
    randomizations: sameOrNew(plan.randomizations, placed),
    transferTables: sameOrNew(plan.transferTables, tablesPlaced),
    mixingBoxes: sameOrNew(plan.mixingBoxes, boxesPlaced),
  });
}

// `old` if `made` holds the same plain data (compared as JSON), otherwise `made`, so a part an edit
// didn't change stays the very same object (section 6, "Immutability and sharing").
function sameOrNew(old, made) {
  return JSON.stringify(old) === JSON.stringify(made) ? old : made;
}

// The first stage of the first box below box `index` of `layout` that has one, or null.
function firstStageBelow(layout, index) {
  for (const box of layout.slice(index + 1)) {
    const stages = box.kind === "tipGroup" ? box.stages : box.groups.flatMap((group) => group.stages);
    if (stages.length > 0) {
      return stages[0];
    }
  }
  return null;
}

// True if `arranged` has the same stage order, tip changes (tip types and probes by key),
// randomizations, transfer tables and mixing boxes as `plan`: a move that changes nothing. `plan`'s
// randomizations, transfer tables and mixing boxes are compared in column order, since a move puts the lists in column order: a
// list that was in another order isn't a different column.
function sameArrangement(plan, arranged) {
  // The tip changes as text, by key in sorted order, so two tables with the same entries in a
  // different order compare equal.
  const tipsByKey = (tipChanges) =>
    JSON.stringify(Object.keys(tipChanges).sort().map((key) => [key, tipChanges[key]]));
  const boxes = columnBoxes(plan);
  const inColumnOrder = boxes
    .filter((box) => box.kind === "randomization")
    .map((box) => randomizationAt(plan, box.id));
  const tablesInColumnOrder = boxes
    .filter((box) => box.kind === "transferTable")
    .map((box) => transferTableAt(plan, box.id));
  const mixingBoxesInColumnOrder = boxes
    .filter((box) => box.kind === "mixingBox")
    .map((box) => mixingBoxAt(plan, box.id));
  return (
    JSON.stringify(plan.stageOrder) === JSON.stringify(arranged.stageOrder) &&
    tipsByKey(plan.tipChanges) === tipsByKey(arranged.tipChanges) &&
    JSON.stringify(inColumnOrder) === JSON.stringify(arranged.randomizations) &&
    JSON.stringify(tablesInColumnOrder) === JSON.stringify(arranged.transferTables) &&
    JSON.stringify(mixingBoxesInColumnOrder) === JSON.stringify(arranged.mixingBoxes)
  );
}

// The plan with its operation list rebuilt in its stage order (section 3, "The operation list after
// a move"): every stage's transfers, stage by stage, each stage's in the order it had, added with the
// operation list's own add. The same plan if the order already matches.
function withOperationsInStageOrder(plan) {
  const groups = plan.operationList.groupByStage();
  const inOrder = plan.stageOrder.filter((id) => groups.some((group) => group.stage === id));
  if (JSON.stringify(inOrder) === JSON.stringify(groups.map((group) => group.stage))) {
    return plan;
  }
  const byStage = new Map(groups.map((group) => [group.stage, group.operations]));
  let operationList = new OperationList();
  for (const id of inOrder) {
    for (const operation of byStage.get(id)) {
      operationList = operationList.add(operation);
    }
  }
  return withParts(plan, { operationList });
}

// The key of the tip group stage `id` is in (tipGroups' key), e.g. "start" or "3"; a randomization's
// stages sharing tips share a key, so copies of them paste as one tip group.
function tipGroupKeyOf(plan, id) {
  return tipGroups(plan).find((group) => group.stages.includes(id)).key;
}

// One copied item for a checked item `entry` (section 3, "Copied items"): a stage with the tips of
// its tip group, a tip group with its tips and stages, a transfer table with its table, sources and
// stages, each with its component and tips, a mixing box with its way and its mix steps, each with
// its tips, or a randomization with its values and its
// stages, each with its source's well and the tips of the tip group it starts, or null for one that
// shares the tips of the stage before it.
function copiedItem(plan, boxes, entry) {
  if (entry.kind === "stage") {
    return { kind: "stage", stage: copiedStage(plan, entry.id), tips: tipsInUseAt(plan, entry.id) };
  }
  if (entry.kind === "tipGroup") {
    const box = boxes[entry.boxIndex];
    return { kind: "tipGroup", tips: tipsOf(box), stages: box.stages.map((id) => copiedStage(plan, id)) };
  }
  if (entry.kind === "mixingBox") {
    const mixingBox = mixingBoxAt(plan, entry.id);
    return {
      kind: "mixingBox",
      mixingBox: { way: mixingBox.way },
      stages: mixingBox.stages.map((stage) => ({ stage: copiedStage(plan, stage), tips: tipsInUseAt(plan, stage) })),
    };
  }
  if (entry.kind === "transferTable") {
    const transferTable = transferTableAt(plan, entry.id);
    return {
      kind: "transferTable",
      transferTable: { table: transferTable.table, sources: transferTable.sources },
      stages: transferTable.stages.map(({ component, stage }) => ({
        component,
        stage: copiedStage(plan, stage),
        tips: tipsInUseAt(plan, stage),
      })),
    };
  }
  const randomization = randomizationAt(plan, entry.id);
  const values = Object.fromEntries(RANDOMIZATION_CHANGES.map((property) => [property, randomization[property]]));
  const stages = ownedStagesIn(plan, randomization).map(({ labware, well, stage }) => ({
    labware,
    well,
    stage: copiedStage(plan, stage),
    tips: isFirstOfTipGroup(plan, stage) ? tipsInUseAt(plan, stage) : null,
  }));
  return { kind: "randomization", randomization: values, stages };
}

// A stage as copied items hold it: { name, settings, transfers }, its transfers in order, each
// { source, destination, volume }.
function copiedStage(plan, id) {
  const { name, settings } = plan.stageList.get(id);
  const transfers = transfersIn(plan, id).map(({ source, destination, volume }) => ({
    source: { labware: source.labware, well: source.well },
    destination: { labware: destination.labware, well: destination.well },
    volume,
  }));
  return { name, settings, transfers };
}

// The items of `copied`, after checking it's copied items in their form: an object with exactly
// format (COPIED_ITEMS_FORMAT), version and a non-empty list of items; a version it reads
// (COPIED_ITEMS_VERSIONS_READ), or a message saying a newer version copied them.
function checkCopiedForm(copied) {
  const notCopiedItems = new Error(
    "Can't paste: this isn't stages, tip groups, randomizations, transfer tables or mixing boxes copied from the transfer designer.",
  );
  if (!hasExactly(copied, COPIED_ITEMS_PROPERTIES) || copied.format !== COPIED_ITEMS_FORMAT) {
    throw notCopiedItems;
  }
  if (Number.isInteger(copied.version) && copied.version > COPIED_ITEMS_VERSION) {
    throw new Error(
      `Can't paste: these were copied by a newer version of the tools (version ${copied.version}).`,
    );
  }
  if (
    !COPIED_ITEMS_VERSIONS_READ.includes(copied.version) ||
    !Array.isArray(copied.items) ||
    copied.items.length === 0
  ) {
    throw notCopiedItems;
  }
  return copied.items;
}

// Throws unless copied item number `number`, of copied items `version`, is in its form (section 3,
// "Copied items"): a stage, a tip group (at least one stage), a randomization, from version 4 a
// transfer table, or, from version 6, a mixing box, each part with exactly its properties. In versions 1 and 2, a randomization's sources that are objects have no
// sharesTips, and every owned stage has tips; from version 3, an owned stage's tips may be null,
// except the first's; from version 5, a randomization's settings, tipType and probes are null
// exactly when it has stages. Values (and sources that aren't objects) are checked later, by the edits that
// would make them.
function checkCopiedItemForm(item, number, version) {
  // True if `stage` is a copied stage in its form: { name, settings, transfers }, each transfer
  // { source, destination, volume }.
  const isStage = (stage) =>
    hasExactly(stage, COPIED_STAGE_PROPERTIES) &&
    Array.isArray(stage.transfers) &&
    stage.transfers.every((transfer) => hasExactly(transfer, COPIED_TRANSFER_PROPERTIES));
  // True if `tips` is { tipType, probes }.
  const isTips = (tips) => hasExactly(tips, COPIED_TIPS_PROPERTIES);
  let inForm = false;
  if (isObject(item) && item.kind === "stage") {
    inForm =
      hasExactly(item, COPIED_STAGE_ITEM_PROPERTIES) &&
      isStage(item.stage) &&
      isTips(item.tips) &&
      Number.isInteger(item.group) &&
      item.group >= 1;
  } else if (isObject(item) && item.kind === "tipGroup") {
    inForm =
      hasExactly(item, COPIED_TIP_GROUP_PROPERTIES) &&
      isTips(item.tips) &&
      Array.isArray(item.stages) &&
      item.stages.length > 0 &&
      item.stages.every(isStage);
  } else if (isObject(item) && item.kind === "randomization") {
    const sharing = version >= FIRST_COPIED_VERSION_SHARING_TIPS;
    // From version 3 an owned stage after the first may share the tips before it (tips null).
    const hasTips = (owned, index) => isTips(owned.tips) || (sharing && index > 0 && owned.tips === null);
    // Before version 3 a source that's an object has no sharesTips.
    const sourcesInForm =
      sharing ||
      !Array.isArray(item.randomization?.sources) ||
      item.randomization.sources.every((source) => !isObject(source) || !Object.hasOwn(source, "sharesTips"));
    // From version 5 its settings, tipType and probes are null exactly when it has stages.
    const firstRunValuesInForm = (randomization, stages) =>
      version < FIRST_COPIED_VERSION_WITH_STAGE_SETTINGS ||
      FIRST_RUN_PROPERTIES.every((property) => (randomization[property] === null) === stages.length > 0);
    inForm =
      hasExactly(item, COPIED_RANDOMIZATION_PROPERTIES) &&
      hasExactly(item.randomization, RANDOMIZATION_CHANGES) &&
      sourcesInForm &&
      Array.isArray(item.stages) &&
      item.stages.every(
        (owned, index) => hasExactly(owned, COPIED_OWNED_STAGE_PROPERTIES) && isStage(owned.stage) && hasTips(owned, index),
      ) &&
      firstRunValuesInForm(item.randomization, item.stages);
  } else if (isObject(item) && item.kind === "transferTable") {
    inForm =
      version >= FIRST_COPIED_VERSION_WITH_TRANSFER_TABLES &&
      hasExactly(item, COPIED_TRANSFER_TABLE_PROPERTIES) &&
      hasExactly(item.transferTable, DRAFT_PROPERTIES) &&
      Array.isArray(item.stages) &&
      item.stages.every(
        (owned) => hasExactly(owned, COPIED_TABLE_STAGE_PROPERTIES) && isStage(owned.stage) && isTips(owned.tips),
      );
  } else if (isObject(item) && item.kind === "mixingBox") {
    inForm =
      version >= FIRST_COPIED_VERSION_WITH_MIXING_BOXES &&
      hasExactly(item, COPIED_MIXING_BOX_PROPERTIES) &&
      hasExactly(item.mixingBox, COPIED_MIXING_BOX_VALUES) &&
      Array.isArray(item.stages) &&
      item.stages.every(
        (owned) => hasExactly(owned, COPIED_MIX_STEP_PROPERTIES) && isStage(owned.stage) && isTips(owned.tips),
      );
  }
  // Before version 7 no settings held a speed; settings that do hold what their version never held
  // (section 3, "Copied items version 7").
  if (inForm && version < FIRST_COPIED_VERSION_WITH_SPEEDS) {
    inForm = !copiedSettingsOf(item).some(holdsSpeed);
  }
  if (!inForm) {
    throw new Error(
      `Can't paste: item ${number} isn't a stage, tip group or randomization as the transfer designer copies them.`,
    );
  }
}

// Every settings value copied `item` (in its form) holds, in order: a stage's, each of a tip group's
// stages', a randomization's own and each of its stages', and each of a transfer table's or mixing
// box's stages' (section 3, "Copied items version 7"). e.g. a stage item → [its stage's settings].
function copiedSettingsOf(item) {
  const found = [];
  withCopiedSettingsChanged(item, (settings) => {
    found.push(settings);
    return settings;
  });
  return found;
}

// True if `settings` is an object holding either speed setting itself, e.g.
// holdsSpeed({ sourceAspirateSpeed: 150 }) → true, holdsSpeed(null) → false.
function holdsSpeed(settings) {
  return (
    isObject(settings) &&
    (Object.hasOwn(settings, "sourceAspirateSpeed") || Object.hasOwn(settings, "destinationDispenseSpeed"))
  );
}

// Copied `item` (in its form), as a version 7 item: if copied items `version` is older, every
// settings value it holds translated with fromGpV1Settings, so a copy made for GP_v1 pastes with the
// modes it had; anything else is given back as it is.
function itemAsVersion7(item, version) {
  if (version >= FIRST_COPIED_VERSION_WITH_SPEEDS) {
    return item;
  }
  return withCopiedSettingsChanged(item, fromGpV1Settings);
}

// Copied `item` (in its form) with `change` applied to each settings value it holds (copiedSettingsOf
// lists the places), as a new item; `item` itself isn't changed.
// e.g. withCopiedSettingsChanged(stageItem, fromGpV1Settings).
function withCopiedSettingsChanged(item, change) {
  // A copied stage { name, settings, transfers } with its settings changed.
  const stageChanged = (stage) => ({ ...stage, settings: change(stage.settings) });
  // An owned stage { stage, tips, … } with its stage's settings changed.
  const ownedChanged = (owned) => ({ ...owned, stage: stageChanged(owned.stage) });
  if (item.kind === "stage") {
    return { ...item, stage: stageChanged(item.stage) };
  }
  if (item.kind === "tipGroup") {
    return { ...item, stages: item.stages.map(stageChanged) };
  }
  if (item.kind === "randomization") {
    const randomization = { ...item.randomization, settings: change(item.randomization.settings) };
    return { ...item, randomization, stages: item.stages.map(ownedChanged) };
  }
  return { ...item, stages: item.stages.map(ownedChanged) };
}

// Copied `item`, in its form for copied items `version`, as a version 3 item: a version 1 or 2
// randomization's sources that are objects get sharesTips false (each on new tips, as every source
// was then); anything else is given back as it is.
function itemAsVersion3(item, version) {
  if (item.kind !== "randomization" || version >= FIRST_COPIED_VERSION_SHARING_TIPS) {
    return item;
  }
  const { sources } = item.randomization;
  if (!Array.isArray(sources)) {
    return item;
  }
  const upgraded = sources.map((source) => (isObject(source) ? { ...source, sharesTips: false } : source));
  return { ...item, randomization: { ...item.randomization, sources: upgraded } };
}

// Pastes one copied `item` (in its form) into `plan`, its stages added as new stages, last in the
// stage order for now: { plan, piece, randomization, transferTable }, `piece` being what goes at the
// place (as withPiecesPlaced takes it) and `randomization` or `transferTable` a new one, if it is
// one (or `mixingBox`). Its values are checked in the order its edits check them; `existing` holds
// the randomizations, transfer tables and mixing boxes so far, for a new ID ({ randomizations,
// transferTables, mixingBoxes }); `version` is the copied items'.
function pastedPiece(plan, item, existing, version) {
  if (item.kind === "stage") {
    const added = withCopiedStage(plan, item.stage);
    const tips = checkedTips(item.tips);
    // Stages with one `group` came from one tip group, so a run of them forms one tip group.
    return { plan: added.plan, piece: { kind: "stage", id: added.id, tips, runKey: `group ${item.group}` } };
  }
  if (item.kind === "tipGroup") {
    let pasting = plan;
    const stages = [];
    for (const stage of item.stages) {
      const added = withCopiedStage(pasting, stage);
      pasting = added.plan;
      stages.push(added.id);
    }
    const tips = checkedTips(item.tips);
    return { plan: pasting, piece: { kind: "box", box: { kind: "tipGroup", tips, stages } } };
  }
  if (item.kind === "transferTable") {
    return pastedTransferTable(plan, item, existing.transferTables);
  }
  if (item.kind === "mixingBox") {
    return pastedMixingBox(plan, item, existing.mixingBoxes);
  }
  return pastedRandomization(plan, item, existing.randomizations, version);
}

// Pastes a copied mixing box (pastedPiece): its way; its mix steps as new stages, each a tip group of
// its own loading its copied tips; then its mix steps checked as setMixingBoxes checks a plan
// file's, but for their places, which the paste sets (section 3, "Copied items version 6"). It gets
// the next free ID among `existing`. Whether its mix steps match what it would make isn't checked: it
// may be out of date.
function pastedMixingBox(plan, item, existing) {
  checkMixingWay(item.mixingBox.way);
  let pasting = plan;
  const groups = [];
  const stages = [];
  for (const entry of item.stages) {
    const added = withCopiedStage(pasting, entry.stage);
    pasting = added.plan;
    groups.push({ tips: checkedTips(entry.tips), stages: [added.id] });
    stages.push(added.id);
  }
  if (stages.length === 0) {
    throw new Error("its stages must be a non-empty list of stage IDs.");
  }
  checkMixingBoxStages(pasting, stages, groups.map((group) => group.tips));
  const mixingBox = { id: nextMixingBoxId(existing), way: item.mixingBox.way, stages };
  return { plan: pasting, piece: { kind: "box", box: { kind: "mixingBox", mixingBox, groups } }, mixingBox };
}

// Pastes a copied transfer table (pastedPiece): its table's form, then its sources' form, keeping
// every key (a column's name may be a component or a well label; one this plan lacks reads as a
// problem, so the pasted table is out of date; Andy, 2026-11-06); its stages as new stages,
// each a tip group of its own loading its copied tips; then its stages checked as setTransferTables
// checks a plan file's, but for their places, which the paste sets. It gets the next free ID among
// `existing`. Whether its stages match what it would make isn't checked: it may be out of date.
function pastedTransferTable(plan, item, existing) {
  const { table, sources } = item.transferTable;
  checkTableForm(table);
  const checkedSources = checkedTableSources(plan, sources);
  let pasting = plan;
  const groups = [];
  const stages = [];
  for (const entry of item.stages) {
    const added = withCopiedStage(pasting, entry.stage);
    pasting = added.plan;
    groups.push({ tips: checkedTips(entry.tips), stages: [added.id] });
    stages.push({ component: entry.component, stage: added.id });
  }
  const copiedTable = table.map((row) => [...row]);
  const checkedStages = checkedTableStages(pasting, copiedTable, stages, false);
  const transferTable = {
    id: nextTransferTableId(existing),
    table: copiedTable,
    sources: checkedSources,
    stages: checkedStages,
  };
  return {
    plan: pasting,
    piece: { kind: "box", box: { kind: "transferTable", transferTable, groups } },
    transferTable,
  };
}

// Pastes a copied randomization (pastedPiece) of copied items `version`: its stages as new stages,
// in the tip groups the copy gives (a stage with tips starts one; one with tips null joins the one
// before); then its values, checked as setRandomization checks them (its settings, tipType and
// probes null once it has stages); then its stages' wells (on the deck, no well twice, none a mix
// step), and not two of them its filler's. It gets the next free ID among `existing`.
function pastedRandomization(plan, item, existing, version) {
  let pasting = plan;
  const groups = [];
  const owned = [];
  for (const entry of item.stages) {
    const added = withCopiedStage(pasting, entry.stage);
    pasting = added.plan;
    if (entry.tips === null) {
      groups.at(-1).stages.push(added.id);
    } else {
      groups.push({ tips: checkedTips(entry.tips), stages: [added.id] });
    }
    owned.push({ labware: entry.labware, well: entry.well, stage: added.id });
  }
  // A version 1 to 4 copy holds settings and tips even for a randomization with stages: checked as
  // before, then dropped, since its stages hold them; a version 5 copy holds them as a plan does.
  const values =
    version < FIRST_COPIED_VERSION_WITH_STAGE_SETTINGS
      ? checkedRandomizationValues(item.randomization, { sources: [], fill: [], stages: [] })
      : checkedValuesAsStored(item.randomization);
  if (owned.length > 0) {
    for (const property of FIRST_RUN_PROPERTIES) {
      values[property] = null;
    }
  }
  checkPastedOwnedStages(pasting, owned);
  const id = nextRandomizationId({ randomizations: existing });
  const randomization = {
    id,
    // Copied items don't hold the name, so a copy never takes the original's: it gets a new one, free
    // among the plan's randomizations and those made earlier in the same paste.
    name: defaultRandomizationName(existing),
    beforeId: null,
    ...Object.fromEntries(RANDOMIZATION_CHANGES.map((property) => [property, values[property]])),
    stages: owned,
  };
  // As setRandomizations checks a plan file's, so a pasted plan can always be saved and opened.
  checkOneFillerStage(randomization);
  return { plan: pasting, piece: { kind: "box", box: { kind: "randomization", randomization, groups } }, randomization };
}

// Throws if a pasted randomization's stages (`owned`, each { labware, well, stage }) aren't as a
// randomization's stages must be: each well on the deck, no well twice, none a mix step, e.g.
// 'Deep1 A1 has two stages.'
function checkPastedOwnedStages(plan, owned) {
  const seen = new Set();
  for (const entry of owned) {
    checkWell(entry);
    if (seen.has(wellKey(entry))) {
      throw new Error(`${entry.labware} ${entry.well} has two stages.`);
    }
    seen.add(wellKey(entry));
    if (isMixStep(plan, entry.stage)) {
      throw new Error(`its stage for ${entry.labware} ${entry.well} is a mix step.`);
    }
  }
}

// Returns { plan, id }: the plan with a new stage from copied `stage` ({ name, settings, transfers }),
// last in the stage order, checked as renameStage, changeStageSettings and addTransfer check them,
// in that order.
function withCopiedStage(plan, stage) {
  const { stageList, id } = plan.stageList.add(stage.name, defaultSettings());
  let pasting = withParts(plan, { stageList, stageOrder: [...plan.stageOrder, id] });
  pasting = changeStageSettings(pasting, id, stage.settings);
  pasting = addTransfers(
    pasting,
    stage.transfers.map(({ source, destination, volume }) => ({
      type: "transfer",
      source,
      destination,
      volume,
      stage: id,
    })),
  );
  return { plan: pasting, id };
}

// Copied `tips`, checked as setTipType and setTipProbes check them, as { tipType, probes }, probes
// smallest first.
function checkedTips(tips) {
  checkTipType(tips.tipType);
  checkProbes(tips.probes);
  return { tipType: tips.tipType, probes: [...tips.probes].sort((a, b) => a - b) };
}

// What a pasted piece is, as an item of the new plan: a stage by its ID, a tip group by its first
// stage's ID, a randomization, transfer table or mixing box by its ID.
function placedItemOf(piece) {
  if (piece.kind === "stage") {
    return { kind: "stage", id: piece.id };
  }
  const { box } = piece;
  if (box.kind === "tipGroup") {
    return { kind: "tipGroup", id: box.stages[0] };
  }
  if (box.kind === "randomization") {
    return { kind: "randomization", id: box.randomization.id };
  }
  return box.kind === "transferTable"
    ? { kind: "transferTable", id: box.transferTable.id }
    : { kind: "mixingBox", id: box.mixingBox.id };
}

// --- Moving wells ---

// True if the plan uses `well` ({ labware, well }) anywhere: in its starting contents, as a
// transfer's source or destination (a mix step's mixed wells included), in its well labels, in
// a randomization (a source, a well to fill, or the well of one of its stages), or as a transfer
// table's source well, e.g.
// isWellUsed(emptyPlan().plan, { labware: "Res1", well: "3" }) → false (section 3, "Moving wells").
// Throws if `well` isn't a well on the deck (deck.checkWell's message).
export function isWellUsed(plan, well) {
  checkWell(well);
  // Compared directly rather than by wellKey, since a tool asks this for every well it draws.
  const isIt = (end) => end.labware === well.labware && end.well === well.well;
  return (
    plan.startingContents.some(isIt) ||
    plan.operationList
      .listOperations()
      .some((operation) => isIt(operation.source) || isIt(operation.destination)) ||
    wellLabelOf(plan, well) !== null ||
    plan.randomizations.some(
      (randomization) =>
        randomization.sources.some(isIt) ||
        randomization.fill.some(isIt) ||
        randomization.stages.some(isIt),
    ) ||
    plan.transferTables.some((transferTable) =>
      Object.values(transferTable.sources).some((wells) => wells.some(isIt)),
    )
  );
}

// True if `well` ({ labware, well }) is one of a randomization's wells to fill, e.g. true for
// Plate1 B2 when a randomization fills it. Throws if `well` isn't a well on the deck.
export function isWellToFill(plan, well) {
  checkWell(well);
  const key = wellKey(well);
  return plan.randomizations.some((randomization) =>
    randomization.fill.some((end) => wellKey(end) === key),
  );
}

// Returns the plan with well `from` replaced by well `to` (each { labware, well }) wherever the
// plan names it, as one edit (section 3, "Moving wells"): its starting contents entry, every
// transfer from or into it, its well label, a randomization's sources and stage entries, and a
// transfer table's source wells. A mixing box stores no wells: its mix steps' mixed wells move as any
// transfers do. Parts the move doesn't touch are shared with `plan`.
// e.g. moveWell(plan, { labware: "Res1", well: "3" }, { labware: "Res1", well: "7" }).
// Throws, in this order (section 5): `from` or `to` isn't on the deck, `to` is `from`, `from` isn't
// in use, `from` is a randomization's well to fill, `to` is in use.
export function moveWell(plan, from, to) {
  checkWell(from);
  checkWell(to);
  if (wellKey(from) === wellKey(to)) {
    throw new Error(
      `${wellText(from)} is where it is already. Choose another well to move it to.`,
    );
  }
  if (!isWellUsed(plan, from)) {
    throw new Error(`The plan doesn't use ${wellText(from)}, so there's nothing to move.`);
  }
  if (isWellToFill(plan, from)) {
    throw new Error("Wells a randomization fills can't be moved.");
  }
  if (isWellUsed(plan, to)) {
    throw new Error(
      `${wellText(to)} is already used in the plan. Move to a well the plan doesn't use.`,
    );
  }
  const changes = {
    startingContents: startingContentsMoved(plan, from, to),
    operationList: operationListMoved(plan, from, to),
    wellLabels: wellLabelsMoved(plan, from, to),
    randomizations: randomizationsMoved(plan, from, to),
    transferTables: transferTablesMoved(plan, from, to),
  };
  // Only the parts the move changed are passed on, so the others stay the very same objects.
  const changed = Object.fromEntries(
    Object.entries(changes).filter(([part, value]) => value !== plan[part]),
  );
  return withParts(plan, changed);
}

// --- Randomizations: sources sharing tips: helpers ---

// The source groups of a checked list of sources (sourceGroups), e.g. [[0, 1, 2], [3]].
function groupsOfSources(sources) {
  const groups = [];
  sources.forEach((source, index) => {
    if (index === 0 || !source.sharesTips) {
      groups.push([]);
    }
    groups.at(-1).push(index);
  });
  return groups;
}

// Throws unless `sources` is a list of objects each with a sharesTips of true or false, naming the
// list, or the first entry that isn't one.
function checkSourceList(sources) {
  // True if `source` is an object with a sharesTips of true or false.
  const isSource = (source) => isObject(source) && typeof source.sharesTips === "boolean";
  if (Array.isArray(sources) && sources.every(isSource)) {
    return;
  }
  const got = Array.isArray(sources) ? sources.find((source) => !isSource(source)) : sources;
  throw new Error(
    `The sources must be a list of objects, each with "sharesTips" true or false, but got ${describeValue(got)}.`,
  );
}

// Throws unless `index` is a place in `sources`, e.g. 'There's no source at index 7: the list has 4
// sources (indexes 0 to 3).'
function checkSourceIndex(sources, index) {
  if (Number.isInteger(index) && index >= 0 && index < sources.length) {
    return;
  }
  const start = `There's no source at index ${describeValue(index)}: `;
  if (sources.length === 0) {
    throw new Error(`${start}the list has no sources.`);
  }
  if (sources.length === 1) {
    throw new Error(`${start}the list has 1 source (index 0).`);
  }
  throw new Error(`${start}the list has ${sources.length} sources (indexes 0 to ${sources.length - 1}).`);
}

// Throws unless `indexes` is a list of places in `sources`, each at most once, e.g. 'The sources to
// remove must be a list of indexes from 0 to 3, each once, but got [1, 1].'
function checkSourceIndexes(sources, indexes) {
  const valid =
    Array.isArray(indexes) &&
    new Set(indexes).size === indexes.length &&
    indexes.every((index) => Number.isInteger(index) && index >= 0 && index < sources.length);
  if (valid) {
    return;
  }
  const got = Array.isArray(indexes) ? `[${indexes.map((index) => JSON.stringify(index) ?? String(index)).join(", ")}]` : describeValue(indexes);
  if (sources.length === 0) {
    throw new Error(`There are no sources to remove, but got ${got}.`);
  }
  if (sources.length === 1) {
    throw new Error(`The sources to remove must be a list of index 0, at most once, but got ${got}.`);
  }
  throw new Error(
    `The sources to remove must be a list of indexes from 0 to ${sources.length - 1}, each once, but got ${got}.`,
  );
}

// Throws unless `place` is a place in the source groups `groups` (moveSource): its form and range,
// then, inside a group, its position.
function checkSourcePlace(groups, place) {
  const formError = new Error(
    `The place must be between source groups (index 0 to ${groups.length}) or inside one, ` +
      `but got ${JSON.stringify(place) ?? String(place)}.`,
  );
  if (!isObject(place) || !Number.isInteger(place.index) || place.index < 0) {
    throw formError;
  }
  if (place.kind === "between") {
    if (place.index > groups.length) {
      throw formError;
    }
    return;
  }
  if (place.kind !== "inGroup" || place.index >= groups.length) {
    throw formError;
  }
  const { length } = groups[place.index];
  if (!Number.isInteger(place.position) || place.position < 0 || place.position > length) {
    throw new Error(
      `Source group ${place.index} has positions 0 to ${length}, but got ${describeValue(place.position)}.`,
    );
  }
}

// Where moveSource puts the source at `from`, in `remaining` (the list without it): { at, shares,
// startsGroup }, `at` its index in `remaining`, `shares` its sharesTips, and `startsGroup` the source
// that now shares its tips because it landed at the top of that source's group, or null. A place
// pointing at the moved source means the next source that isn't it (section 3, "Sharing tips").
function sourcePlaceInRemaining(sources, groups, remaining, from, place) {
  const moved = sources[from];
  if (place.kind === "between") {
    const first = place.index < groups.length ? groups[place.index][0] : sources.length;
    const anchor = sources.slice(first).find((source) => source !== moved);
    return { at: anchor === undefined ? remaining.length : remaining.indexOf(anchor), shares: false, startsGroup: null };
  }
  const members = groups[place.index].map((index) => sources[index]).filter((source) => source !== moved);
  if (members.length === 0) {
    // A group's only source, moved within its own group, stays a group of its own.
    return { at: from, shares: false, startsGroup: null };
  }
  const anchor = groups[place.index]
    .slice(place.position)
    .map((index) => sources[index])
    .find((source) => source !== moved);
  if (anchor === undefined) {
    return { at: remaining.indexOf(members.at(-1)) + 1, shares: true, startsGroup: null };
  }
  if (anchor === members[0]) {
    return { at: remaining.indexOf(anchor), shares: false, startsGroup: anchor };
  }
  return { at: remaining.indexOf(anchor), shares: true, startsGroup: null };
}

// The list of sources `order` (entries of `original`) with `values` as their sharesTips, the first
// always false: `original` itself if every entry is in the same place with the same sharesTips;
// otherwise a new list, each entry whose sharesTips is unchanged the same object, each other a
// shallow copy with only sharesTips changed.
function sourcesArranged(original, order, values) {
  const shares = values.map((value, index) => (index === 0 ? false : value));
  const unchanged =
    order.length === original.length &&
    order.every((source, index) => source === original[index] && shares[index] === source.sharesTips);
  if (unchanged) {
    return original;
  }
  return order.map((source, index) =>
    source.sharesTips === shares[index] ? source : { ...source, sharesTips: shares[index] },
  );
}

// --- Moving wells: helpers ---

// A well as this module's messages name it: its labware's name in the deck description and the
// well, e.g. { labware: "Res1", well: "3" } → "Res1 3".
function wellText(end) {
  return `${end.labware} ${end.well}`;
}

// `end` with its labware and well taken from `to` if it's the well `from`, keeping its other
// properties (a source's replicates, a stage entry's stage); otherwise `end` itself, e.g.
// movedEnd({ labware: "Res1", well: "3", replicates: 4 }, Res1 3, Res1 7) → { labware: "Res1",
// well: "7", replicates: 4 }.
function movedEnd(end, from, to) {
  return wellKey(end) === wellKey(from) ? { ...end, labware: to.labware, well: to.well } : end;
}

// The plan's starting contents with `from`'s entry turned into `to`'s, in the same place, with the
// same components; the same list if `from` has no entry.
function startingContentsMoved(plan, from, to) {
  if (!plan.startingContents.some((entry) => wellKey(entry) === wellKey(from))) {
    return plan.startingContents;
  }
  return plan.startingContents.map((entry) => movedEnd(entry, from, to));
}

// The plan's operation list with every transfer from or into `from` given `to` in its place, by
// the operation list's replace, so each transfer keeps its place, stage and volume and the others
// are shared; the same list if no transfer touches `from`. Since `to` isn't in use, no replacement
// can break the stage rule.
function operationListMoved(plan, from, to) {
  let operationList = plan.operationList;
  plan.operationList.listOperations().forEach((operation, position) => {
    const source = movedEnd(operation.source, from, to);
    const destination = movedEnd(operation.destination, from, to);
    if (source !== operation.source || destination !== operation.destination) {
      operationList = operationList.replace(position, { ...operation, source, destination });
    }
  });
  return operationList;
}

// The plan's well labels with `from`'s label given to `to` instead, placed as removing `from`'s
// label and then labeling `to` with setWellLabel would place it (section 3, "Moving wells"); the
// same table if `from` has no label.
function wellLabelsMoved(plan, from, to) {
  const label = wellLabelOf(plan, from);
  if (label === null) {
    return plan.wellLabels;
  }
  const withoutFrom = setWellLabel(plan, from, "");
  return setWellLabel(withoutFrom, to, label).wellLabels;
}

// The plan's randomizations with each source and stage entry at `from` moved to `to`, keeping its
// place and other properties; a randomization that doesn't use `from` is the very same object, and
// the list is the same list if none does. Wells to fill never change: moveWell refuses to move one.
function randomizationsMoved(plan, from, to) {
  let changed = false;
  const randomizations = plan.randomizations.map((randomization) => {
    const sources = randomization.sources.map((source) => movedEnd(source, from, to));
    const stages = randomization.stages.map((owned) => movedEnd(owned, from, to));
    const sourcesChanged = sources.some((source, index) => source !== randomization.sources[index]);
    const stagesChanged = stages.some((owned, index) => owned !== randomization.stages[index]);
    if (!sourcesChanged && !stagesChanged) {
      return randomization;
    }
    changed = true;
    return {
      ...randomization,
      sources: sourcesChanged ? sources : randomization.sources,
      stages: stagesChanged ? stages : randomization.stages,
    };
  });
  return changed ? randomizations : plan.randomizations;
}

// The plan's transfer tables with each source well at `from` moved to `to`, keeping its place in its
// list; a transfer table that doesn't use `from` is the very same object, and the list is the same
// list if none does. Its table doesn't change: its destinations are found by well label, which
// moves with the well.
function transferTablesMoved(plan, from, to) {
  let changed = false;
  const transferTables = plan.transferTables.map((transferTable) => {
    const uses = Object.values(transferTable.sources).some((wells) =>
      wells.some((end) => wellKey(end) === wellKey(from)),
    );
    if (!uses) {
      return transferTable;
    }
    changed = true;
    const sources = Object.fromEntries(
      Object.entries(transferTable.sources).map(([component, wells]) => [
        component,
        wells.map((end) => movedEnd(end, from, to)),
      ]),
    );
    return { ...transferTable, sources };
  });
  return changed ? transferTables : plan.transferTables;
}

// --- Helpers used only inside this module ---

// --- Randomizations: helpers ---

// Returns randomization `id`, or throws 'There's no randomization "r9" in the plan.'
function checkRandomizationExists(plan, id) {
  const randomization = randomizationAt(plan, id);
  if (randomization === null) {
    throw new Error(`There's no randomization ${describeValue(id)} in the plan.`);
  }
  return randomization;
}

// Throws if `name` breaks the experiment name's rule, with a randomization's words, e.g.
// checkRandomizationName("AA levels") throws `A randomization's name can't contain " " (a space). …`.
function checkRandomizationName(name) {
  checkNameRule(name, RANDOMIZATION_NAME_WORDS);
}

// True if names `first` and `second` are the same, capitals aside, e.g. "HySoy_dose" and
// "hysoy_dose": Windows would take their well maps' files for one file. Names are ASCII (the rule),
// so toLowerCase compares them exactly as Windows does.
function sameNameCapitalsAside(first, second) {
  return first.toLowerCase() === second.toLowerCase();
}

// A new randomization's name among `randomizations`: DEFAULT_RANDOMIZATION_NAME and the smallest
// whole number from 1 that none of them has, capitals aside, e.g. with "Randomization2" and
// "HySoy_dose" → "Randomization1".
function defaultRandomizationName(randomizations) {
  for (let number = 1; ; number += 1) {
    const name = `${DEFAULT_RANDOMIZATION_NAME}${number}`;
    if (!randomizations.some((randomization) => sameNameCapitalsAside(randomization.name, name))) {
      return name;
    }
  }
}

// The next randomization's ID: "r" and one more than the largest number in use, e.g. with "r1" and
// "r3" → "r4"; "r1" with none.
function nextRandomizationId(plan) {
  const numbers = plan.randomizations.map((randomization) => Number(randomization.id.slice(1)));
  return `r${Math.max(0, ...numbers) + 1}`;
}

// True if stage `id` starts a tip group: it's first in the stage order, or has a tip change.
function isFirstOfTipGroup(plan, id) {
  return plan.stageOrder[0] === id || Object.hasOwn(plan.tipChanges, id);
}

// Throws if a randomization (`ownId`, or null for a new one) can't sit just before stage `beforeId`
// (null: last): it must be a stage, the first of a tip group, and not a stage another randomization
// owns other than its first (section 3, "Where it sits").
function checkRandomizationPlace(plan, beforeId, ownId) {
  if (beforeId === null) {
    return;
  }
  if (!plan.stageList.has(beforeId)) {
    throw new Error(`There's no stage ${describeValue(beforeId)} to add a randomization before.`);
  }
  checkNotInsideTransferTable(plan, beforeId);
  checkNotInsideMixingBox(plan, beforeId);
  const owner = plan.randomizations.find(
    (randomization) =>
      randomization.id !== ownId &&
      randomization.stages.some((owned) => owned.stage === beforeId),
  );
  const ownersFirst = owner !== undefined && owner.stages[0].stage === beforeId;
  if (!isFirstOfTipGroup(plan, beforeId) || (owner !== undefined && !ownersFirst)) {
    throw new Error(
      `A randomization sits between tip groups, so it can't go before ${stageNamedInText(plan, beforeId)}.`,
    );
  }
}

// Throws unless `seed` is null or a whole number from 1 to random-pool's MAX_SEED (999,999), the
// randomizer's range (random-pool.md, "Seeds").
function checkSeed(seed) {
  if (seed !== null && !(Number.isInteger(seed) && seed >= 1 && seed <= MAX_SEED)) {
    throw new Error(
      "A randomization's seed must be a whole number from 1 to " +
        `${MAX_SEED.toLocaleString("en-US")}, or null, but got ${describeValue(seed)}.`,
    );
  }
}

// Throws unless `volume` is null or a number of µL above 0.
function checkRandomizationVolume(volume) {
  if (volume !== null && !(Number.isFinite(volume) && volume > 0)) {
    throw new Error(
      `A randomization's volume must be a number of µL above 0, or null, but got ${describeValue(volume)}.`,
    );
  }
}

// Throws unless `changes` is an object of only the properties setRandomization can change, naming
// the first wrong property, or the value if it isn't an object.
function checkRandomizationChanges(changes) {
  const extra = isObject(changes) ? findExtraProperties(changes, RANDOMIZATION_CHANGES) : [];
  if (!isObject(changes) || extra.length > 0) {
    throw new Error(
      `The changes to a randomization must be an object of ${listNamesWithAnd(RANDOMIZATION_CHANGES)}, ` +
        `but got ${describeValue(isObject(changes) ? extra[0] : changes)}.`,
    );
  }
}

// The values in `changes`, checked in section 5's order, as a randomization stores them: sources
// copied, wells to fill in deck order, probes smallest first. `current` gives the values not in
// `changes`, for the check that no well is both a source and a well to fill, and its stages, for the
// check that settings, tip type and probes are given only while it has none.
function checkedRandomizationValues(changes, current) {
  const values = {};
  if (Object.hasOwn(changes, "sources")) {
    values.sources = checkedSources(changes.sources);
  }
  if (Object.hasOwn(changes, "fill")) {
    values.fill = checkedFill(changes.fill);
  }
  checkNoWellInBoth(values.sources ?? current.sources, values.fill ?? current.fill);
  if (Object.hasOwn(changes, "seed")) {
    checkSeed(changes.seed);
    values.seed = changes.seed;
  }
  if (Object.hasOwn(changes, "volume")) {
    checkRandomizationVolume(changes.volume);
    values.volume = changes.volume;
  }
  const givesFirstRunValues = FIRST_RUN_PROPERTIES.some((property) => Object.hasOwn(changes, property));
  if (givesFirstRunValues && current.stages.length > 0) {
    throw new Error(
      "This randomization has run, so its settings and tips are its stages': change them on the " +
        "stages, or all at once when running it.",
    );
  }
  if (Object.hasOwn(changes, "settings")) {
    values.settings = checkedRandomizationSettings(changes.settings);
  }
  if (Object.hasOwn(changes, "tipType")) {
    checkTipType(changes.tipType);
    values.tipType = changes.tipType;
  }
  if (Object.hasOwn(changes, "probes")) {
    checkProbes(changes.probes);
    values.probes = [...changes.probes].sort((a, b) => a - b);
  }
  return values;
}

// A copy of `sources`, checked: a list; each source's form, well, replicates, filler and sharesTips
// in turn; then no well twice, then each filler well without replicates, in order, then the first
// source's sharesTips (false: it starts on new tips). Any number of sources may be filler wells
// (section 3).
function checkedSources(sources) {
  if (!Array.isArray(sources)) {
    throw new Error(`A randomization's sources must be a list, but got ${describeValue(sources)}.`);
  }
  sources.forEach((source, index) => checkSource(source, index + 1));
  checkNoWellTwice(sources, (where) => `${where} is a source twice. List each source once.`);
  sources.forEach((source, index) => {
    if (source.filler && source.replicates !== null) {
      throw new Error(
        `Source ${index + 1} is a filler well, so its replicates must be null, ` +
          `but got ${describeValue(source.replicates)}.`,
      );
    }
  });
  if (sources.length > 0 && sources[0].sharesTips) {
    throw new Error(
      'Source 1 is the first source, so it starts on new tips: its "sharesTips" must be false. ' +
        "A randomization never shares tips with stages outside it.",
    );
  }
  return sources.map(({ labware, well, replicates, filler, sharesTips }) => ({
    labware,
    well,
    replicates,
    filler,
    sharesTips,
  }));
}

// Throws if source number `number` isn't an object with exactly its five properties, isn't a well on
// the deck, or has replicates, a filler or a sharesTips that aren't valid.
function checkSource(source, number) {
  if (!hasExactly(source, SOURCE_PROPERTIES)) {
    throw new Error(
      `Source ${number} must be an object with exactly ${listNamesWithAnd(SOURCE_PROPERTIES)}.`,
    );
  }
  withPrefix(`Source ${number}: `, () => checkWell(source));
  const { replicates, filler } = source;
  if (replicates !== null && !(Number.isInteger(replicates) && replicates >= 1)) {
    throw new Error(
      `Source ${number}'s replicates must be a whole number of at least 1, or null, ` +
        `but got ${describeValue(replicates)}.`,
    );
  }
  if (typeof filler !== "boolean") {
    throw new Error(
      `Source ${number}'s "filler" must be true or false, but got ${describeValue(filler)}.`,
    );
  }
  if (typeof source.sharesTips !== "boolean") {
    throw new Error(
      `Source ${number}'s "sharesTips" must be true or false, but got ${describeValue(source.sharesTips)}.`,
    );
  }
}

// The wells to fill, checked (a list, each a well on the deck, none twice), as { labware, well }
// copies in deck order: the deck's order of labware, then each labware's grid order.
function checkedFill(fill) {
  if (!Array.isArray(fill)) {
    throw new Error(`A randomization's wells to fill must be a list, but got ${describeValue(fill)}.`);
  }
  fill.forEach((end, index) => withPrefix(`Well to fill ${index + 1}: `, () => checkWell(end)));
  checkNoWellTwice(fill, (where) => `${where} is a well to fill twice. List each once.`);
  return [...fill]
    .sort((first, second) => deckOrderIndex(first) - deckOrderIndex(second))
    .map(({ labware, well }) => ({ labware, well }));
}

// A well's place in deck order, as one number: its labware's place in the deck, then its place in
// that labware's grid order (wellNames()), e.g. on the first labware, A2 → 1. Wells are checked
// already. No grid has 10,000 wells, so the labware's place always counts first.
function deckOrderIndex({ labware, well }) {
  return labwareNames().indexOf(labware) * 10000 + gridOf(labware).wellNames().indexOf(well);
}

// Throws `message(where)` for the first well listed twice in `ends`, `where` naming it, e.g.
// "Deep1 A1".
function checkNoWellTwice(ends, message) {
  const seen = new Set();
  for (const end of ends) {
    const key = wellKey(end);
    if (seen.has(key)) {
      throw new Error(message(`${end.labware} ${end.well}`));
    }
    seen.add(key);
  }
}

// Throws for the first source that's also a well to fill.
function checkNoWellInBoth(sources, fill) {
  const toFill = new Set(fill.map(wellKey));
  const both = sources.find((source) => toFill.has(wellKey(source)));
  if (both !== undefined) {
    throw new Error(
      `${both.labware} ${both.well} is both a source and a well to fill. A well can be only one.`,
    );
  }
}

// A copy of `settings`, checked as a stage's (the stage list, then the mixing rule at each end, then
// MIX_STEP_MODE's technique at both ends or neither), and not a mix step's.
function checkedRandomizationSettings(settings) {
  // A stage list of one stage checks the settings as the plan's stage list would.
  const { stageList, id } = new StageList().add(NEW_STAGE_NAME, settings);
  for (const end of ENDS) {
    checkMixingMatches(settings, end);
  }
  if (isMixStepSettings(settings)) {
    throw new Error(
      "A randomization's transfers move liquid, so its settings can't be a mix step's.",
    );
  }
  checkMixStepTechniqueAtBothEndsOrNeither(settings);
  return { ...stageList.get(id).settings };
}

// Throws if `tipType` isn't in TIP_TYPES, as setTipType does.
function checkTipType(tipType) {
  if (!TIP_TYPES.includes(tipType)) {
    throw new Error(
      `${describeValue(tipType)} isn't a tip type. Choose one of ${listNames(TIP_TYPES)}.`,
    );
  }
}

// True if two randomizations hold the same values (compared as JSON, since they're plain data).
function sameRandomization(first, second) {
  return JSON.stringify(first) === JSON.stringify(second);
}

// The plan with the randomization of the same ID replaced by `randomization`, in its place.
function withRandomizationReplaced(plan, randomization) {
  return withParts(plan, {
    randomizations: plan.randomizations.map((candidate) =>
      candidate.id === randomization.id ? randomization : candidate,
    ),
  });
}

// The pool for a randomization (random-pool.md; section 3, "Running", step 1): an item per source,
// keyed "source 1" … by its place, except that the filler wells are one item, keyed by the first
// filler well's place; the filler's key (the first filler well's) or null; the wells to fill keyed
// "well 1" …; and the seed. So the pool is the same however many filler wells there are.
function poolOf(randomization) {
  const firstFiller = randomization.sources.findIndex((source) => source.filler);
  const items = randomization.sources.flatMap((source, index) =>
    source.filler && index !== firstFiller
      ? []
      : [{ key: sourceKey(index), replicates: source.replicates }],
  );
  return {
    items,
    filler: firstFiller === -1 ? null : sourceKey(firstFiller),
    wells: randomization.fill.map((_, index) => `well ${index + 1}`),
    seed: randomization.seed,
  };
}

// The pool's key for the source at place `index` (from 0) in sources, e.g. 0 → "source 1".
function sourceKey(index) {
  return `source ${index + 1}`;
}

// The place in sources (from 0) of the source a pool key names, e.g. "source 3" → 2.
function sourceIndexOfKey(key) {
  return Number(key.slice("source ".length)) - 1;
}

// The places in sources (from 0) of a randomization's filler wells, in order, e.g. [2, 3, 4].
function fillerIndexes(randomization) {
  return randomization.sources.flatMap((source, index) => (source.filler ? [index] : []));
}

// The filler's shares (fillerShares), with what every well holds just before the randomization
// given by `contentsOf`, a function called only when there are two or more filler wells.
function sharesOf(randomization, contentsOf) {
  const indexes = fillerIndexes(randomization);
  if (indexes.length === 0) {
    return [];
  }
  const { volume } = randomization;
  const spare = spareWellCount(poolOf(randomization));
  if (volume === null || spare === null) {
    return null;
  }
  let left = spare;
  return indexes.map((index, place) => {
    if (place === indexes.length - 1) {
      return { index, count: left };
    }
    const { labware, well } = randomization.sources[index];
    // NEGLIGIBLE_MICROLITERS allows for arithmetic leftovers: exactly n transfers' worth gives n.
    const usable = contentsOf().usableVolumeOf(labware, well);
    const fit = Math.floor((usable + NEGLIGIBLE_MICROLITERS) / volume);
    const count = Math.min(fit, left);
    left -= count;
    return { index, count };
  });
}

// True unless two filler wells that hold something just before the randomization hold different
// liquids: different components, or a component's share of the well differing by more than
// SAME_SHARE_ALLOWANCE (holdSameContents, the mixing boxes' rule too; section 3, "Problems"). Filler wells holding nothing are left out.
// `contentsOf` gives what every well holds then, and is called only with two or more filler wells.
function fillerWellsHoldOneLiquid(randomization, contentsOf) {
  const indexes = fillerIndexes(randomization);
  if (indexes.length < 2) {
    return true;
  }
  const contents = contentsOf();
  const liquids = indexes
    .map((index) => {
      const { labware, well } = randomization.sources[index];
      return contents.volumeFractionsOf(labware, well);
    })
    .filter((shares) => Object.keys(shares).length > 0);
  return liquids.every((shares) => holdSameContents(shares, liquids[0]));
}

// The components a well holds in `contents` (a ContentsSnapshot), as [name, µL] pairs in the well's
// component order, leaving out any it holds none of, e.g. [["Media", 990], ["DMSO", 10]].
function heldComponents(contents, { labware, well }) {
  return Object.entries(contents.componentsOf(labware, well)).filter(([, volume]) => volume > 0);
}

// A pool problem in the designer's words (section 3), or null for one it never has (an invalid
// replicate count or seed, which setRandomization refuses).
function poolProblemMessage(plan, randomization, problem) {
  switch (problem.kind) {
    case "replicates-missing":
      return `${sourceName(plan, randomization.id, randomization.sources[sourceIndexOfKey(problem.key)])} needs a number of replicates.`;
    case "too-many":
      return (
        `${problem.needed} replicates, but only ${problem.available} ` +
        `${problem.available === 1 ? "well" : "wells"} to fill.`
      );
    case "spare-without-filler":
      return (
        `${problem.spare} ${problem.spare === 1 ? "well" : "wells"} left over: ` +
        "make a source the filler, or unpick them."
      );
    case "seed-missing":
      return "Type a seed.";
    default:
      return null;
  }
}

// The stages a randomization owns that are in the plan, in its order, e.g. [{ labware, well, stage }].
function ownedStagesIn(plan, randomization) {
  return randomization.stages.filter((owned) => plan.stageList.has(owned.stage));
}

// The place in the stage order a randomization sits at: its first stage's, or, with none, its
// beforeId's (the stage order's length for null).
function randomizationPlaceIndex(plan, randomization) {
  const owned = ownedStagesIn(plan, randomization);
  const order = plan.stageOrder;
  if (owned.length > 0) {
    return order.indexOf(owned[0].stage);
  }
  return randomization.beforeId === null ? order.length : order.indexOf(randomization.beforeId);
}

// What every well holds just before a randomization: the starting contents with the transfers of
// the stages before its place replayed (contents-tracking), as a ContentsSnapshot.
function contentsBefore(plan, randomization) {
  return contentsBeforePlace(plan, randomizationPlaceIndex(plan, randomization));
}

// What every well holds just before place `placeIndex` in the stage order: the starting contents
// with the transfers of the stages before it replayed (contents-tracking), as a ContentsSnapshot.
function contentsBeforePlace(plan, placeIndex) {
  const before = new Set(plan.stageOrder.slice(0, placeIndex));
  // The operation list's blocks follow the stage order, so the stages before the place are its
  // first blocks.
  let count = 0;
  for (const { stage, transfersDone } of stageEnds(plan)) {
    if (before.has(stage)) {
      count = transfersDone;
    }
  }
  return replay(plan.startingContents, plan.operationList, count);
}

// What a run gives (section 3, "Running", steps 1, 1a and 5), as one entry per stage it makes, in
// sources' order, the filler's at its first filler well's place: { well, name, transfers }, `well`
// being the source well its entry in `stages` names (the first filler well's, for the filler),
// `name` the stage's name, and `transfers` each { source, destination } in fill's order, e.g.
// [{ well: { labware: "Deep1", well: "A1" }, name: "Drug A", transfers: [{ source, … }] }].
// A source, or the filler, that gets no wells has no entry. `contents` is what every well holds
// just before the randomization.
function runStagesOf(plan, randomization, contents) {
  const { sources, fill } = randomization;
  const wellsByKey = new Map();
  for (const { well, key } of assignPool(poolOf(randomization))) {
    const wells = wellsByKey.get(key) ?? [];
    wells.push(fill[Number(well.slice("well ".length)) - 1]);
    wellsByKey.set(key, wells);
  }
  const firstFiller = sources.findIndex((source) => source.filler);
  return sources.flatMap((source, index) => {
    const wells = wellsByKey.get(sourceKey(index)) ?? [];
    if (wells.length === 0) {
      return [];
    }
    if (index === firstFiller) {
      return [fillerRunStage(plan, randomization, contents, wells)];
    }
    const name = nameOfSource(plan, () => contents, source);
    return [{ well: endOf(source), name, transfers: wells.map((destination) => ({ source: endOf(source), destination })) }];
  });
}

// The filler's entry of runStagesOf: its wells, in fill's order, shared out to the filler wells in
// their order (section 3, step 1a), each drawing from the filler well it fell to; named as the
// first filler well holding something is (or the first filler well, if none does).
function fillerRunStage(plan, randomization, contents, wells) {
  const shares = sharesOf(randomization, () => contents);
  const transfers = [];
  let next = 0;
  for (const { index, count } of shares) {
    const fillerWell = endOf(randomization.sources[index]);
    for (const destination of wells.slice(next, next + count)) {
      transfers.push({ source: fillerWell, destination });
    }
    next += count;
  }
  const fillerWells = fillerIndexes(randomization).map((index) => randomization.sources[index]);
  const named =
    fillerWells.find((fillerWell) => heldComponents(contents, fillerWell).length > 0) ?? fillerWells[0];
  return { well: endOf(fillerWells[0]), name: nameOfSource(plan, () => contents, named), transfers };
}

// A well as { labware, well } only, leaving out any other properties, e.g. a source's replicates.
function endOf({ labware, well }) {
  return { labware, well };
}

// For each of the randomization's stages in the plan, in order, the source well its entry is keyed
// to after this run, or null if the run removes it (section 3, "Running", steps 3 and 4), as a Map
// from stage ID. A source's entry stays its stage while it gets wells. The filler's stage is the
// first entry naming any of its filler wells, re-keyed to the first filler well; every other entry
// naming a filler well goes; so does one whose well is no longer a source.
function keptEntries(plan, randomization, runStages) {
  const fillerKeys = new Set(fillerIndexes(randomization).map((index) => wellKey(randomization.sources[index])));
  const fillerRun = runStages.find((runStage) => fillerKeys.has(wellKey(runStage.well)));
  let fillerStageFound = false;
  const kept = new Map();
  for (const owned of ownedStagesIn(plan, randomization)) {
    let keyedTo = null;
    if (fillerKeys.has(wellKey(owned))) {
      if (!fillerStageFound && fillerRun !== undefined) {
        keyedTo = fillerRun.well;
      }
      fillerStageFound = true;
    } else {
      const runStage = runStages.find((candidate) => wellKey(candidate.well) === wellKey(owned));
      keyedTo = runStage === undefined ? null : runStage.well;
    }
    kept.set(owned.stage, keyedTo);
  }
  return kept;
}

// What a randomization's stages are, as text to compare two plans by (section 3, "Out of date"):
// for each of its stages, in order, its source well, its name, its transfers' source, destination
// and volume, in order, and whether it starts new tips (shared tips, 2026-11-05). Stage IDs are left
// out, since a run may make them fresh. Only
// its stages still in the plan count (ownedStagesIn): one removed by removeStage stays in its list
// until a run.
function stagesOutline(plan, randomization) {
  return JSON.stringify(
    ownedStagesIn(plan, randomization).map((owned) => ({
      well: endOf(owned),
      name: plan.stageList.get(owned.stage).name,
      transfers: transfersIn(plan, owned.stage).map(({ source, destination, volume }) => [
        endOf(source),
        endOf(destination),
        volume,
      ]),
      startsNewTips: isFirstOfTipGroup(plan, owned.stage),
    })),
  );
}

// The stage a run adds new stages before (section 3, "Running", step 2): the stage just after the
// randomization's last owned stage, or, with none, its beforeId; null for last.
function runPlace(plan, randomization) {
  const owned = ownedStagesIn(plan, randomization);
  if (owned.length === 0) {
    return randomization.beforeId;
  }
  const order = plan.stageOrder;
  return order[order.indexOf(owned.at(-1).stage) + 1] ?? null;
}

// Returns { plan, startedFrom }: the plan with a new stage, on new tips, before `place`, for each of
// `runStages` (runStagesOf) that no kept entry is keyed to (`kept`, from keptEntries), in order,
// named as it says, with the settings `startFor(runStage)` gives ({ settings, from }, newStageStart;
// section 3, "Running", step 3); the randomization's stages list its own first, each kept one
// re-keyed, then the new ones. `startedFrom` maps each new stage's ID to the stage this run removes
// that its settings came from, or null. Randomizations that haven't run, earlier in the list and
// sitting at the same place, move onto its first stage, so they stay above it.
function withNewSourceStages(plan, randomization, runStages, kept, place, startFor) {
  const startedFrom = new Map();
  let adding = plan;
  const stages = ownedStagesIn(plan, randomization).map((owned) => {
    const keyedTo = kept.get(owned.stage);
    return keyedTo === null ? owned : { ...keyedTo, stage: owned.stage };
  });
  const keyedWells = new Set([...kept.values()].filter((well) => well !== null).map(wellKey));
  for (const runStage of runStages) {
    if (keyedWells.has(wellKey(runStage.well))) {
      continue;
    }
    const { plan: added, id } = addStageWithNewTips(adding, place);
    const start = startFor(runStage);
    adding = changeStageSettings(renameStage(added, id, runStage.name), id, start.settings);
    startedFrom.set(id, start.from);
    stages.push({ ...runStage.well, stage: id });
  }
  const firstRun = ownedStagesIn(plan, randomization).length === 0;
  const ownIndex = plan.randomizations.findIndex((candidate) => candidate.id === randomization.id);
  const randomizations = adding.randomizations.map((candidate, index) => {
    if (candidate.id === randomization.id) {
      return { ...candidate, stages };
    }
    const sitsAbove =
      firstRun &&
      index < ownIndex &&
      candidate.stages.length === 0 &&
      candidate.beforeId === place &&
      stages.length > 0;
    return sitsAbove ? { ...candidate, beforeId: stages[0].stage } : candidate;
  });
  return { plan: withParts(adding, { randomizations }), startedFrom };
}

// Returns the plan without the stages of randomization `id` the run removes (section 3, "Running",
// step 4): those `keptByStage` (keptEntries) keys to null, each removed with removeStage. New
// stages aren't in it, so they stay.
function withoutUnusedSourceStages(plan, id, keptByStage) {
  const randomization = randomizationAt(plan, id);
  const unused = randomization.stages.filter((owned) => keptByStage.get(owned.stage) === null);
  let removing = plan;
  for (const owned of unused) {
    removing = removeStageOfAnyOwner(removing, owned.stage);
  }
  const kept = randomization.stages.filter((owned) => !unused.includes(owned));
  return withRandomizationReplaced(removing, { ...randomizationAt(removing, id), stages: kept });
}

// Returns the plan with `owned`, one of a randomization's stages ({ labware, well, stage }), set as
// `runStage` says (runStagesOf; section 3, "Running", step 5): its name and its transfers, each of
// the randomization's volume, in order. Its settings aren't changed (a kept stage keeps its own, a
// new one has step 3's), and its tips are set later (withTipsBySourceGroup, step 7). The stage is
// the randomization's own, so it's renamed and filled without renameStage's and addTransfer's
// refusals for an owned stage.
function withSourceStageSet(plan, randomization, owned, runStage) {
  const stageId = owned.stage;
  let setting = plan;
  if (plan.stageList.get(stageId).name !== runStage.name) {
    setting = withParts(setting, { stageList: setting.stageList.rename(stageId, runStage.name) });
  }
  return withStageTransfers(
    setting,
    stageId,
    runStage.transfers.map(({ source, destination }) => ({ source, destination, volume: randomization.volume })),
  );
}

// The place in `sources` (from 0) of the source each of a run randomization's stages is for, as a
// Map from stage ID, e.g. Map { "3" → 0, "4" → 1 }. After a run's steps 3 to 5, every entry names a
// source; the filler's names the first filler well.
function sourceIndexByStage(randomization) {
  const indexByWell = new Map(randomization.sources.map((source, index) => [wellKey(source), index]));
  return new Map(randomization.stages.map((owned) => [owned.stage, indexByWell.get(wellKey(owned))]));
}

// Returns the plan with randomization `id`'s stages put in its sources' order (section 3, "Running",
// step 6), consecutive, starting where its first stage now is; every other stage keeps its place.
// A randomization without stages that sat before its old first stage now sits before its new one.
// The operation list follows the new stage order. The same plan if they're in that order already.
function withStagesInSourceOrder(plan, id) {
  const randomization = randomizationAt(plan, id);
  const indexOf = sourceIndexByStage(randomization);
  const current = plan.stageOrder.filter((stage) => indexOf.has(stage));
  const sorted = [...current].sort((first, second) => indexOf.get(first) - indexOf.get(second));
  return withStagesReordered(plan, sorted);
}

// Returns the plan with randomization `id`'s tips set by source group (section 3, "Running", step
// 7): the first of each group's stages in stage order loads the tips `tipsFor` gives it (its own tip
// change, or START's if it's the plan's first stage, with no tip change keyed by it); each other
// stage of the group has no tip change, so it shares those tips. Tip changes outside the
// randomization don't change. `tipsFor(groups)` takes the groups that have stages, in sources'
// order, each { stages } (its stage IDs, in stage order), and gives each one's { tipType, probes }.
function withTipsBySourceGroup(plan, id, tipsFor) {
  const randomization = randomizationAt(plan, id);
  const indexOf = sourceIndexByStage(randomization);
  const groupOfSource = new Map();
  groupsOfSources(randomization.sources).forEach((group, groupIndex) => {
    for (const index of group) {
      groupOfSource.set(index, groupIndex);
    }
  });
  // The groups with stages, in stage order (which is sources' order after step 6).
  const groups = [];
  let previousGroup = null;
  for (const stage of plan.stageOrder.filter((candidate) => indexOf.has(candidate))) {
    const group = groupOfSource.get(indexOf.get(stage));
    if (group === previousGroup) {
      groups.at(-1).stages.push(stage);
    } else {
      groups.push({ stages: [stage] });
    }
    previousGroup = group;
  }
  const tips = tipsFor(groups);
  let tipChanges = plan.tipChanges;
  groups.forEach(({ stages }, index) => {
    const [first, ...sharing] = stages;
    const loaded = copiedTips(tips[index]);
    tipChanges =
      plan.stageOrder[0] === first
        ? withKey(withoutKey(tipChanges, first), START, loaded)
        : withKey(tipChanges, first, loaded);
    for (const stage of sharing) {
      tipChanges = withoutKey(tipChanges, stage);
    }
  });
  return withParts(plan, { tipChanges: sameOrNew(plan.tipChanges, tipChanges) });
}

// What a randomization's stages were before a run (section 3, "Running"): for each of its stages in
// the plan, in stage order, { stage, settings, tips }, `tips` the { tipType, probes } its tip group
// loaded; [] for a first run (no stages).
function stagesBeforeRun(plan, randomization) {
  const order = plan.stageOrder;
  return ownedStagesIn(plan, randomization)
    .map(({ stage }) => ({ stage, settings: plan.stageList.get(stage).settings, tips: tipsInUseAt(plan, stage) }))
    .sort((first, second) => order.indexOf(first.stage) - order.indexOf(second.stage));
}

// Where a new stage's settings come from on a run (section 3, "Running", step 3), as
// { settings, from }, `from` being the ID of the stage this run removes that they came from, or
// null: on a first run (`before` empty), the randomization's settings; on a later run, for the
// filler's new stage when the run removes stages, the last of them in stage order; else the
// nearest stage it keeps whose source comes before `runStage`'s in sources, else the nearest after
// it; else, keeping none, its old first stage. `kept` is keptEntries' map.
function newStageStart(randomization, before, kept, runStage) {
  if (before.length === 0) {
    return { settings: randomization.settings, from: null };
  }
  const removed = before.filter(({ stage }) => kept.get(stage) === null);
  const fillerKey = fillerIndexes(randomization).map((index) => wellKey(randomization.sources[index]))[0];
  if (wellKey(runStage.well) === fillerKey && removed.length > 0) {
    const last = removed.at(-1);
    return { settings: last.settings, from: last.stage };
  }
  const sourceIndexOf = (well) => randomization.sources.findIndex((source) => wellKey(source) === wellKey(well));
  const ownIndex = sourceIndexOf(runStage.well);
  const keptStages = before
    .filter(({ stage }) => kept.get(stage) !== null)
    .map((entry) => ({ ...entry, index: sourceIndexOf(kept.get(entry.stage)) }));
  const earlier = keptStages.filter(({ index }) => index < ownIndex).sort((a, b) => b.index - a.index);
  const later = keptStages.filter(({ index }) => index > ownIndex).sort((a, b) => a.index - b.index);
  const nearest = earlier[0] ?? later[0];
  if (nearest !== undefined) {
    return { settings: nearest.settings, from: null };
  }
  return { settings: before[0].settings, from: before[0].stage };
}

// The tips each source group with stages loads on a run (section 3, "Running", step 7), in the
// order of `groups` (each { stages }, from withTipsBySourceGroup): on a first run (`before` empty),
// the randomization's tipType and probes; on a later run, for a group with a stage it had before
// the run, the tips its first such stage's tip group loaded (in stage order before the run); for
// a group of new stages whose first stage took its settings from a removed stage (`startedFrom`,
// withNewSourceStages), that stage's tips; otherwise the tips of the group before it, else of the
// nearest group after it with a stage it had before.
function sourceGroupTips(randomization, before, startedFrom, groups) {
  if (before.length === 0) {
    return groups.map(() => ({ tipType: randomization.tipType, probes: randomization.probes }));
  }
  const beforeByStage = new Map(before.map((entry, index) => [entry.stage, { ...entry, index }]));
  // The tips a group's own stages give it, or null: its first stage kept (by stage order before
  // the run), else the removed stage its first stage started from.
  const ownTips = ({ stages }) => {
    const keptStages = stages
      .filter((stage) => beforeByStage.has(stage))
      .map((stage) => beforeByStage.get(stage))
      .sort((first, second) => first.index - second.index);
    if (keptStages.length > 0) {
      return keptStages[0].tips;
    }
    const from = startedFrom.get(stages[0]) ?? null;
    return from === null ? null : beforeByStage.get(from).tips;
  };
  const own = groups.map(ownTips);
  const tips = [];
  groups.forEach(({ stages }, index) => {
    const keptAfter = groups
      .slice(index + 1)
      .find((group) => group.stages.some((stage) => beforeByStage.has(stage)));
    const found = own[index] ?? tips[index - 1] ?? (keptAfter === undefined ? undefined : own[groups.indexOf(keptAfter)]);
    // Can't happen: with no stage kept, every group's first stage started from the old first
    // stage (newStageStart), so `own` gives it. A guard, so a broken rule is reported, not hidden.
    if (found === undefined) {
      throw new Error(`Running the randomization found no tips for its source group starting at stage ${describeValue(stages[0])}.`);
    }
    tips.push(found);
  });
  return tips;
}

// Returns the plan with randomization `id`'s stages listed in stage order, and its beforeId the
// stage just after its last stage (null for none), as each run leaves them (section 3, step 6).
function withRunPlaceNoted(plan, id) {
  const randomization = randomizationAt(plan, id);
  const order = plan.stageOrder;
  const stages = [...randomization.stages].sort(
    (first, second) => order.indexOf(first.stage) - order.indexOf(second.stage),
  );
  const last = stages.at(-1).stage;
  const beforeId = order[order.indexOf(last) + 1] ?? null;
  return withRandomizationReplaced(plan, { ...randomization, stages, beforeId });
}

// The properties of runRandomization's forAll, in the order they're checked (section 5).
const FOR_ALL_PROPERTIES = ["sourceMode", "sourceMixes", "destinationMode", "destinationMixes", "tipType", "probes"];

// A copy of runRandomization's `forAll`, checked (section 5's order): an object of only its
// properties, then each value given, in FOR_ALL_PROPERTIES' order: a mode for its end (modeSettings'
// message), whether the end mixes (true or false), a tip type, probes (setTipProbes' rules). e.g.
// checkedSettingsForAll({ speed: 3 }) throws 'The settings for every stage must be an object of
// "sourceMode", … and "probes", but got "speed".'
function checkedSettingsForAll(forAll) {
  const extra = isObject(forAll) ? findExtraProperties(forAll, FOR_ALL_PROPERTIES) : [];
  if (!isObject(forAll) || extra.length > 0) {
    throw new Error(
      `The settings for every stage must be an object of ${listNamesWithAnd(FOR_ALL_PROPERTIES)}, ` +
        `but got ${describeValue(isObject(forAll) ? extra[0] : forAll)}.`,
    );
  }
  for (const end of ENDS) {
    if (Object.hasOwn(forAll, `${end}Mode`)) {
      modeSettings(end, forAll[`${end}Mode`]);
    }
    const mixes = forAll[`${end}Mixes`];
    if (Object.hasOwn(forAll, `${end}Mixes`) && typeof mixes !== "boolean") {
      throw new Error(`Whether the ${end} mixes must be true or false, but got ${describeValue(mixes)}.`);
    }
  }
  if (Object.hasOwn(forAll, "tipType")) {
    checkTipType(forAll.tipType);
  }
  if (Object.hasOwn(forAll, "probes")) {
    checkProbes(forAll.probes);
  }
  return { ...forAll };
}

// Throws modeSettings' message if `forAll` gives an end a mode that can't mix together with mixing
// turned on there, e.g. destinationMode "Non-Contact" with destinationMixes true (section 5).
function checkForAllModesCanMix(forAll) {
  for (const end of ENDS) {
    if (Object.hasOwn(forAll, `${end}Mode`) && forAll[`${end}Mixes`] === true) {
      modeSettings(end, forAll[`${end}Mode`], true);
    }
  }
}

// Returns the plan with `forAll` (checked) set on every stage randomization `id` owns and every tip
// change starting one of its source groups (section 3, "Running", step 9): each end given a mode or
// its mixing gets them (endSettingsForAll), and each group's tip change the tip type and probes
// given. The same plan if `forAll` gives nothing. Throws for the first stage, in stage order, that
// can't take the values given.
function withSettingsForAll(plan, id, forAll) {
  let setting = plan;
  const owned = randomizationAt(plan, id).stages;
  for (const { stage } of owned) {
    const settings = setting.stageList.get(stage).settings;
    const changes = ENDS.map((end) => endSettingsForAll(setting, stage, settings, end, forAll));
    if (changes.some((change) => change !== null)) {
      setting = changeStageSettings(setting, stage, Object.assign({ ...settings }, ...changes));
    }
  }
  for (const { stage } of owned.filter((entry) => isFirstOfTipGroup(setting, entry.stage))) {
    const key = setting.stageOrder[0] === stage ? START : stage;
    if (Object.hasOwn(forAll, "tipType")) {
      setting = setTipType(setting, key, forAll.tipType);
    }
    if (Object.hasOwn(forAll, "probes")) {
      setting = setTipProbes(setting, key, forAll.probes);
    }
  }
  return setting;
}

// One end of stage `stage`'s `settings` as forAll sets it (section 3, "Running", step 9), as the
// settings to change, or null when forAll gives that end neither a mode nor its mixing: the mode
// given, else the stage's own; mixing as given, else as the stage mixes, except that a mode given
// that can't mix, with no mixing given, turns it off; the end's settings are then the mode's, and
// its mix its own if it mixed, else DEFAULT_MIX, or null when it doesn't mix. Throws if the stage's
// end isn't one of the modes and only its mixing is given, or mixing is turned on and its own mode
// can't mix, naming the stage.
function endSettingsForAll(plan, stage, settings, end, forAll) {
  const modeGiven = Object.hasOwn(forAll, `${end}Mode`);
  const mixesGiven = Object.hasOwn(forAll, `${end}Mixes`);
  if (!modeGiven && !mixesGiven) {
    return null;
  }
  const ownMode = modeAt(end, settings);
  if (!modeGiven && ownMode === undefined) {
    throw new Error(
      `${stageNamed(plan, stage)}, doesn't use one of the modes at the ${end}. ` +
        "Choose a mode for every stage, or change that stage first.",
    );
  }
  const mode = modeGiven ? modesFor(end).find((candidate) => candidate.name === forAll[`${end}Mode`]) : ownMode;
  const mixSetting = `${end}Mix`;
  let mixes = mixesGiven ? forAll[`${end}Mixes`] : settings[mixSetting] !== null;
  if (modeGiven && !mixesGiven && mode.mixingTechnique === null) {
    mixes = false;
  }
  if (mixes && mode.mixingTechnique === null) {
    throw new Error(
      `${stageNamed(plan, stage)}, uses ${mode.name} at the ${end}, which can't mix. ` +
        "Choose a mode for every stage, or change that stage first.",
    );
  }
  return {
    ...modeSettings(end, mode.name, mixes),
    [mixSetting]: mixes ? (settings[mixSetting] ?? { ...DEFAULT_MIX }) : null,
  };
}

// The value every entry of `values` shares, or null if they differ (or any is null), e.g.
// ["Fast", "Fast"] → "Fast", ["Fast", "Slow"] → null.
function sharedValue(values) {
  return values.every((value) => value === values[0]) ? values[0] : null;
}

// True if stage `id` is just after a randomization's last stage in the stage order.
function isJustAfterRandomization(plan, id) {
  const order = plan.stageOrder;
  return plan.randomizations.some((randomization) => {
    const owned = ownedStagesIn(plan, randomization);
    return owned.length > 0 && order[order.indexOf(owned.at(-1).stage) + 1] === id;
  });
}

// The tips stage `id` uses: its tip group's { tipType, probes }.
function tipsInUseAt(plan, id) {
  const group = tipGroups(plan).find((candidate) => candidate.stages.includes(id));
  return { tipType: group.tipType, probes: group.probes };
}

// Returns the plan after stage `removedId` was removed (section 3, "Where it sits", and the two
// rules of "It owns its stages"): `nextId` (the stage that followed it, or null) gets `keptTips` if
// it was just after a randomization and has no tips of its own; and randomizations sitting before
// the removed stage move to `nextId`, which gets a tip change loading the tips in use there if it
// doesn't start a tip group.
function withRandomizationsAfterRemove(plan, removedId, nextId, keptTips) {
  let after = plan;
  if (keptTips !== null && nextId !== null && !isFirstOfTipGroup(after, nextId)) {
    after = withParts(after, { tipChanges: withKey(after.tipChanges, nextId, keptTips) });
  }
  if (!after.randomizations.some((randomization) => randomization.beforeId === removedId)) {
    return after;
  }
  if (nextId !== null && !isFirstOfTipGroup(after, nextId)) {
    after = withTipChangeAdded(after, nextId);
  }
  return withParts(after, {
    randomizations: after.randomizations.map((randomization) =>
      randomization.beforeId === removedId ? { ...randomization, beforeId: nextId } : randomization,
    ),
  });
}

// Returns the plan after new stage `newId` was added just before `beforeId` (null: last), keeping
// each randomization's place: one that has run and noted `beforeId` as the stage just after it now
// has the new stage just after it; one that hasn't run, sitting before a stage that no longer starts
// a tip group (the new stage took its tips), moves onto the new stage.
function withRandomizationsAfterAdd(plan, beforeId, newId) {
  let changed = false;
  const randomizations = plan.randomizations.map((randomization) => {
    if (randomization.beforeId !== beforeId) {
      return randomization;
    }
    const hasRun = randomization.stages.length > 0;
    if (hasRun || (beforeId !== null && !isFirstOfTipGroup(plan, beforeId))) {
      changed = true;
      return { ...randomization, beforeId: newId };
    }
    return randomization;
  });
  return changed ? withParts(plan, { randomizations }) : plan;
}

// Throws if removing the tip change at `key` would make a randomization share tips: `key` is just
// after a randomization's last stage, or a randomization that hasn't run sits before it.
function checkNoRandomizationNeedsTips(plan, key) {
  if (isJustAfterRandomization(plan, key)) {
    throw new Error(
      `This tip change keeps ${stageNamedInText(plan, key)}, off the ` +
        "randomization's tips. A randomization never shares tips with other stages.",
    );
  }
  const sitting = plan.randomizations.some(
    (randomization) => randomization.stages.length === 0 && randomization.beforeId === key,
  );
  if (sitting) {
    throw new Error(
      `A randomization sits before ${stageNamedInText(plan, key)}, between ` +
        "tip groups, so these tips can't be removed.",
    );
  }
}

// A copy of `randomization` as a plan stores it, checked strictly (setRandomizations' order of
// checks), `number` being its place in the list from 1.
function checkedStoredRandomization(plan, randomization, number) {
  if (!hasExactly(randomization, RANDOMIZATION_PROPERTIES)) {
    throw new Error(
      `Randomization ${number} must be an object with exactly ${listNamesWithAnd(RANDOMIZATION_PROPERTIES)}.`,
    );
  }
  const { id } = randomization;
  if (typeof id !== "string" || !/^r[1-9][0-9]*$/.test(id)) {
    throw new Error(
      `Randomization ${number}'s ID must be "r" and a whole number, like "r1", but got ${describeValue(id)}.`,
    );
  }
  const prefix = `Randomization ${number}: `;
  const { name } = randomization;
  withPrefix(prefix, () => checkRandomizationName(name));
  const values = withPrefix(prefix, () => {
    const checked = checkedValuesAsStored(randomization);
    checkStoredOrder(randomization, checked);
    checkOwnedStagesForm(randomization.stages);
    return checked;
  });
  checkFirstRunValuesAsStored(randomization, number);
  return withPrefix(prefix, () => {
    const stored = { id, name, beforeId: randomization.beforeId, ...values };
    stored.stages = checkedOwnedStages(plan, randomization.stages);
    checkOneFillerStage(stored);
    return stored;
  });
}

// A stored or copied randomization's values (its RANDOMIZATION_CHANGES), checked as setRandomization
// checks them, except that settings, tipType and probes are checked only when not null (and kept
// null): a randomization that has run holds them as null (section 3).
function checkedValuesAsStored(randomization) {
  const changes = Object.fromEntries(
    RANDOMIZATION_CHANGES.filter(
      (property) => !(FIRST_RUN_PROPERTIES.includes(property) && randomization[property] === null),
    ).map((property) => [property, randomization[property]]),
  );
  const values = checkedRandomizationValues(changes, { sources: [], fill: [], stages: [] });
  return Object.fromEntries(RANDOMIZATION_CHANGES.map((property) => [property, values[property] ?? null]));
}

// Throws unless stored randomization number `number`'s settings, tipType and probes are all null
// when its stages aren't empty, and none null when they are (section 5).
function checkFirstRunValuesAsStored(randomization, number) {
  const hasRun = randomization.stages.length > 0;
  const firstRunValues = FIRST_RUN_PROPERTIES.map((property) => randomization[property]);
  if (hasRun && firstRunValues.some((value) => value !== null)) {
    throw new Error(
      `Randomization ${number} has stages, so its "settings", "tipType" and "probes" must be null: ` +
        "its stages hold them.",
    );
  }
  if (!hasRun && firstRunValues.some((value) => value === null)) {
    throw new Error(
      `Randomization ${number} hasn't run, so it needs "settings", "tipType" and "probes" for its first run.`,
    );
  }
}

// Throws if a randomization of `plan` sits where it can't (section 3, "Where it sits"), prefixed
// "Randomization N: ". Checked against the plan's whole list of randomizations, so one sitting
// before another's later stage is refused whichever comes first in the list.
function checkStoredPlaces(plan) {
  plan.randomizations.forEach(({ id, beforeId }, index) => {
    withPrefix(`Randomization ${index + 1}: `, () => checkRandomizationPlace(plan, beforeId, id));
  });
}

// Throws if a stored randomization's wells to fill aren't in deck order, or its probes aren't
// smallest first: `values` holds them as they'd be stored.
function checkStoredOrder(randomization, values) {
  const position = randomization.fill.findIndex(
    (end, index) => wellKey(end) !== wellKey(values.fill[index]),
  );
  if (position !== -1) {
    const later = randomization.fill[position];
    const earlier = values.fill[position];
    throw new Error(
      `its wells to fill must be in deck order, but ${later.labware} ${later.well} comes before ` +
        `${earlier.labware} ${earlier.well}.`,
    );
  }
  if (randomization.probes !== null && randomization.probes.some((probe, index) => probe !== values.probes[index])) {
    throw new Error("its probes must be listed smallest first.");
  }
}

// A stored randomization's stages, checked (section 5's order): a list of { labware, well, stage };
// each stage in the plan, none twice, no well twice; consecutive and in stage order; sharing no tip
// group with a stage outside it (its first stage starts a tip group, and so does the stage just
// after its last); none a mix step. Its stages may share tip groups with each other. Returns copies. A stage's well needn't be one of the
// sources: setRandomization leaves a dropped source's stage until the next run.
function checkedOwnedStages(plan, stages) {
  checkOwnedStagesForm(stages);
  const seenStages = new Set();
  const seenWells = new Set();
  for (const owned of stages) {
    if (!plan.stageList.has(owned.stage)) {
      throw new Error(`its stage ${describeValue(owned.stage)} isn't in the plan.`);
    }
    if (seenStages.has(owned.stage)) {
      throw new Error(`stage ${describeValue(owned.stage)} is listed twice.`);
    }
    seenStages.add(owned.stage);
    if (seenWells.has(wellKey(owned))) {
      throw new Error(`${owned.labware} ${owned.well} has two stages.`);
    }
    seenWells.add(wellKey(owned));
  }
  const order = plan.stageOrder;
  const places = stages.map((owned) => order.indexOf(owned.stage));
  if (places.some((place, index) => index > 0 && place !== places[index - 1] + 1)) {
    throw new Error("its stages must come one after another, in stage order.");
  }
  if (stages.length > 0) {
    const first = stages[0].stage;
    const last = stages.at(-1).stage;
    const after = order[order.indexOf(last) + 1];
    const sharing = !isFirstOfTipGroup(plan, first) ? first : after !== undefined && !isFirstOfTipGroup(plan, after) ? last : null;
    if (sharing !== null) {
      throw new Error(
        `stage ${describeValue(sharing)} shares tips with a stage outside the randomization. ` +
          "A randomization never shares tips with other stages.",
      );
    }
  }
  for (const owned of stages) {
    if (isMixStep(plan, owned.stage)) {
      throw new Error(`stage ${describeValue(owned.stage)} is a mix step.`);
    }
  }
  return stages.map(({ labware, well, stage }) => ({ labware, well, stage }));
}

// Throws unless a stored randomization's `stages` is a list of { labware, well, stage }.
function checkOwnedStagesForm(stages) {
  if (!Array.isArray(stages) || !stages.every((owned) => hasExactly(owned, OWNED_STAGE_PROPERTIES))) {
    throw new Error(`its stages must be a list of objects with exactly ${listNamesWithAnd(OWNED_STAGE_PROPERTIES)}.`);
  }
}

// Throws if two of a stored randomization's stages name its filler wells: 'its filler has two
// stages.' One naming a filler well other than the first is accepted, as a plan between
// setRandomization and a run holds it (section 5).
function checkOneFillerStage(randomization) {
  const fillerKeys = new Set(fillerIndexes(randomization).map((index) => wellKey(randomization.sources[index])));
  const fillerStages = randomization.stages.filter((owned) => fillerKeys.has(wellKey(owned)));
  if (fillerStages.length > 1) {
    throw new Error("its filler has two stages.");
  }
}

// Throws if two randomizations share an ID: 'Randomizations 1 and 3 both have the ID "r2".'
function checkRandomizationIdsUnique(randomizations) {
  const firstById = new Map();
  randomizations.forEach(({ id }, index) => {
    if (firstById.has(id)) {
      throw new Error(
        `Randomizations ${firstById.get(id) + 1} and ${index + 1} both have the ID ${describeValue(id)}.`,
      );
    }
    firstById.set(id, index);
  });
}

// Throws if two randomizations share a name, capitals aside (their well maps' files would be one
// file to Windows), e.g. 'Randomizations 1 and 3 are both named "HySoy_dose".', or, when the two
// differ in capitals, '… are named "HySoy_dose" and "hysoy_dose", which differ only in capitals.'
function checkRandomizationNamesUnique(randomizations) {
  const firstByName = new Map();
  randomizations.forEach(({ name }, index) => {
    const key = name.toLowerCase();
    if (firstByName.has(key)) {
      const firstIndex = firstByName.get(key);
      const firstName = randomizations[firstIndex].name;
      const which = `Randomizations ${firstIndex + 1} and ${index + 1}`;
      throw new Error(
        firstName === name
          ? `${which} are both named "${name}".`
          : `${which} are named "${firstName}" and "${name}", which differ only in capitals.`,
      );
    }
    firstByName.set(key, index);
  });
}

// Throws if a stage is owned by two randomizations: 'Stage "5" belongs to two randomizations, 1 and 2.'
function checkStagesOwnedOnce(randomizations) {
  const ownerByStage = new Map();
  randomizations.forEach((randomization, index) => {
    for (const { stage } of randomization.stages) {
      if (ownerByStage.has(stage)) {
        throw new Error(
          `Stage ${describeValue(stage)} belongs to two randomizations, ${ownerByStage.get(stage) + 1} ` +
            `and ${index + 1}.`,
        );
      }
      ownerByStage.set(stage, index);
    }
  });
}

// True if `value` is an object with exactly the properties `names`.
function hasExactly(value, names) {
  return (
    isObject(value) &&
    findMissingProperties(value, names).length === 0 &&
    findExtraProperties(value, names).length === 0
  );
}

// Names in quotes, joined with commas and a final "and", e.g. ["a", "b", "c"] → '"a", "b" and "c"'.
function listNamesWithAnd(names) {
  return `${listNames(names.slice(0, -1))} and ${describeValue(names.at(-1))}`;
}

// Runs `check`, returning what it returns; if it throws, throws its message with `prefix` before it,
// e.g. withPrefix("Source 2: ", () => checkWell(source)).
function withPrefix(prefix, check) {
  try {
    return check();
  } catch (error) {
    throw new Error(`${prefix}${error.message}`);
  }
}


// Throws if `wells`, the well labels for the labware called `labware`, aren't as a plan stores
// them: the labware on the deck; `wells` an object, not empty; each well on the labware's grid,
// with a label as a plan stores it, e.g. checkLabwareWellLabels("Deep1", {}) throws 'The well
// labels for Deep1 are empty. …'.
function checkLabwareWellLabels(labware, wells) {
  // gridOf throws the deck's own message for a labware that isn't on the deck.
  gridOf(labware);
  if (!isObject(wells)) {
    throw new Error(
      `The well labels for ${labware} must be an object of wells and labels, ` +
        `like { A1: "Cond 1" }, but got ${describeValue(wells)}.`,
    );
  }
  if (Object.keys(wells).length === 0) {
    throw new Error(
      `The well labels for ${labware} are empty. ` +
        "A labware without labeled wells is left out of the well labels.",
    );
  }
  for (const [well, label] of Object.entries(wells)) {
    checkWell({ labware, well });
    checkWellLabelAsStored(`${labware} ${well}`, label);
  }
}

// Throws if `label`, the label for the well named `where` (e.g. "Deep1 A1"), isn't as a plan stores
// it: text, not blank, without spaces at its ends, e.g. checkWellLabelAsStored("Deep1 A1", "")
// throws 'The label for Deep1 A1 is blank. …'.
function checkWellLabelAsStored(where, label) {
  if (typeof label !== "string") {
    throw new Error(
      `The label for ${where} must be text, like "Cond 1", but got ${describeValue(label)}.`,
    );
  }
  if (label.trim() === "") {
    throw new Error(
      `The label for ${where} is blank. A well without a label is left out of the well labels.`,
    );
  }
  if (label !== label.trim()) {
    throw new Error(
      `The label for ${where}, ${describeValue(label)}, has spaces at the start or end. Remove them.`,
    );
  }
}

// Returns { plan, id }: the plan with a new stage of one kind (a transfer stage or a mix step) just
// before stage `beforeId` (or last, for null), as addStage and addMixStep describe. `kind` says
// which: { name, isOfKind, defaults }: the new stage's name; a function telling whether a stage's
// settings are of this kind; and a function giving the settings when no stage of this kind is
// there to copy. Throws if `beforeId` isn't a stage or null.
function addStageOfKind(plan, beforeId, takeTips, kind) {
  checkStageToAddBefore(plan, beforeId);
  const order = plan.stageOrder;
  const newPlace = beforeId === null ? order.length : order.indexOf(beforeId);
  const copiedFrom = nearestOfKind(plan, newPlace, kind.isOfKind);
  const settings =
    copiedFrom === undefined ? kind.defaults() : plan.stageList.get(copiedFrom).settings;
  const { stageList, id } = plan.stageList.add(kind.name, settings);

  let tipChanges = plan.tipChanges;
  if (takeTips && beforeId !== null && Object.hasOwn(tipChanges, beforeId)) {
    tipChanges = withKey(withoutKey(tipChanges, beforeId), id, tipChanges[beforeId]);
  }
  const added = withParts(plan, {
    stageList,
    stageOrder: [...order.slice(0, newPlace), id, ...order.slice(newPlace)],
    tipChanges,
  });
  return { plan: withStartTipsFirst(added), id };
}

// Returns the plan with new stage `id` in a tip group of its own: a tip change before it (unless
// it's the first stage, whose tips are the START ones), and one before `afterId`, the stage just
// after it (null for none), if that has none, each loading the tips in use there, as addTipChange
// does. So the new stage shares tips with nothing, and the stage after it keeps the tips it had.
// The stage after it gets its tip change first, while the tips in use there are still the ones it
// had (they're the same either way, since the new stage's tip change loads those tips too).
function withOwnTipGroup(plan, id, afterId) {
  let withTips = plan;
  if (afterId !== null && !Object.hasOwn(withTips.tipChanges, afterId)) {
    withTips = withTipChangeAdded(withTips, afterId);
  }
  if (stageOrder(withTips)[0] !== id) {
    withTips = withTipChangeAdded(withTips, id);
  }
  return withTips;
}

// The ID of the stage a new stage at `newPlace` in the stage order copies: the nearest stage before
// that place whose settings pass `isOfKind`, or, with none before it, the nearest after it; or
// undefined if there's none (transfer-designer.md, "Stages"), e.g. with stage order ["1", "2", "3"],
// where "2" is a mix step, a transfer stage at place 2 (between "2" and "3") copies "1".
function nearestOfKind(plan, newPlace, isOfKind) {
  const order = plan.stageOrder;
  const isKind = (id) => isOfKind(plan.stageList.get(id).settings);
  // findLast searches from the end back, so it finds the nearest before the new place.
  const before = order.slice(0, newPlace).findLast(isKind);
  return before ?? order.slice(newPlace).find(isKind);
}

// The default mix step settings, for a mix step with no other to copy: MIX_STEP_MODE's technique and
// liquid type at both ends, no speeds (its technique has fixed speeds of its own, so the speed
// columns are left empty; Andy, 2026-12-15), no source mix, and DEFAULT_MIX at the destination,
// since that technique mixes at the dispense end (transfer-designer.md, "Mix steps"). A new object
// each time.
// `technique` is the mix step type's technique (MIX_STEP_TYPES; quick change 2026-12-17), Standard's
// when not given.
function defaultMixStepSettings(technique = MIX_STEP_MODE.technique) {
  return {
    sourceTechnique: technique,
    sourceLiquidType: MIX_STEP_MODE.liquidType,
    sourceAspirateSpeed: null,
    destinationTechnique: technique,
    destinationLiquidType: MIX_STEP_MODE.liquidType,
    destinationDispenseSpeed: null,
    sourceMix: null,
    destinationMix: { ...DEFAULT_MIX },
  };
}

// True if a stage's `settings` are a mix step's: one mix step type's technique (MIX_STEP_TYPES; quick
// change 2026-12-17) at both ends, the same at each, and MIX_STEP_MODE's liquid type, whatever its
// mixes.
function isMixStepSettings(settings) {
  return (
    isMixStepTechnique(settings.sourceTechnique) &&
    settings.destinationTechnique === settings.sourceTechnique &&
    ENDS.every((end) => settings[`${end}LiquidType`] === MIX_STEP_MODE.liquidType)
  );
}

// True if `technique` is one of MIX_STEP_TYPES' techniques, e.g. "T1" → true.
function isMixStepTechnique(technique) {
  return MIX_STEP_TYPES.some((type) => type.technique === technique);
}

// The mix step type (MIX_STEP_TYPES) whose technique is `technique`, or undefined.
function mixStepTypeWithTechnique(technique) {
  return MIX_STEP_TYPES.find((type) => type.technique === technique);
}

// True if `transfer` is a mixed well: from a well into itself, of MIX_STEP_VOLUME.
function isMixedWell(transfer) {
  return (
    wellKey(transfer.source) === wellKey(transfer.destination) &&
    transfer.volume === MIX_STEP_VOLUME
  );
}

// The transfer that mixes `well` in mix step `id`: from the well into itself, of MIX_STEP_VOLUME,
// e.g. mixedWellTransfer("2", { labware: "Plate1", well: "A1" }) → { type: "transfer",
// source: { labware: "Plate1", well: "A1" }, destination: { … the same }, volume: 1, stage: "2" }.
function mixedWellTransfer(id, well) {
  const end = { labware: well.labware, well: well.well };
  return {
    type: "transfer",
    source: end,
    destination: { ...end },
    volume: MIX_STEP_VOLUME,
    stage: id,
  };
}

// Throws as checkMixStep does, refusing first, right after the stage is found, a mixing box's mix
// step, whose wells change only in the mixing box (section 5's order of checks).
function checkMixStepNotInMixingBox(plan, id) {
  if (plan.stageList.has(id)) {
    checkNotMixingBoxWells(plan, id);
  }
  checkMixStep(plan, id);
}

// Throws unless stage `id` is a mix step: 'There's no stage "9" in the plan.' for an ID that isn't a
// stage, or 'Stage 2, “Drugs”, isn't a mix step, so it can't mix wells.'
function checkMixStep(plan, id) {
  if (!plan.stageList.has(id)) {
    throw new Error(`There's no stage ${describeValue(id)} in the plan.`);
  }
  if (!isMixStep(plan, id)) {
    throw new Error(`${stageNamed(plan, id)}, isn't a mix step, so it can't mix wells.`);
  }
}

// A stage named by its place in the stage order (from 1) and its name, as messages start with it,
// e.g. 'Stage 2, “Mix plate”'.
export function stageNamed(plan, id) {
  return `Stage ${plan.stageOrder.indexOf(id) + 1}, “${plan.stageList.get(id).name}”`;
}

// A stage named as stageNamed names it, for the middle of a sentence, e.g. 'stage 2, “Mix plate”'.
function stageNamedInText(plan, id) {
  return `stage ${plan.stageOrder.indexOf(id) + 1}, “${plan.stageList.get(id).name}”`;
}

// Throws if stage `id`'s new `settings` break a mix step rule (transfer-designer.md, "Mix steps"),
// checked in this order: MIX_STEP_MODE's technique at one end only; a mix step with a speed (the
// source's checked first); a mix step with a source mix;
// a mix step without a destination mix; a stage with transfers changing kind (a transfer stage
// becoming a mix step, or the reverse). A stage without transfers may change kind, since a plan
// file gives its stages their settings before their transfers.
// e.g. a mix step given a source mix throws 'A mix step mixes after dispensing only, so it can't
// have a source mix.'
function checkMixStepSettings(plan, id, settings) {
  checkMixStepTechniqueAtBothEndsOrNeither(settings);
  const becomesMixStep = isMixStepSettings(settings);
  if (becomesMixStep) {
    checkMixStepHasNoSpeeds(settings);
  }
  if (becomesMixStep && settings.sourceMix !== null) {
    throw new Error("A mix step mixes after dispensing only, so it can't have a source mix.");
  }
  if (becomesMixStep && settings.destinationMix === null) {
    throw new Error("A mix step needs a destination mix: that's what it does.");
  }
  if (becomesMixStep !== isMixStep(plan, id) && transfersIn(plan, id).length > 0) {
    throw new Error(
      becomesMixStep
        ? `${stageNamed(plan, id)}, has transfers, so it can't become a mix step.`
        : `${stageNamed(plan, id)}, has mixed wells, so it can't become a transfer stage.`,
    );
  }
}

// Throws if a mix step's `settings` give a speed at either end, the source checked first: its
// technique has fixed speeds of its own (transfer-designer.md, "Mix steps"). e.g. a source aspirate
// speed of 150 throws "A mix step's technique has its own speeds, so its source aspirate speed must
// be null, but it's 150."
function checkMixStepHasNoSpeeds(settings) {
  for (const [setting, words] of [
    ["sourceAspirateSpeed", "source aspirate speed"],
    ["destinationDispenseSpeed", "destination dispense speed"],
  ]) {
    if (settings[setting] !== null) {
      throw new Error(
        `A mix step's technique has its own speeds, so its ${words} must be null, but it's ` +
          `${describeValue(settings[setting])}.`,
      );
    }
  }
}

// Throws if a mix step type's technique (MIX_STEP_TYPES), which only mixes, is used at one end of
// `settings` only, or two different ones at the two ends (quick change 2026-12-17).
function checkMixStepTechniqueAtBothEndsOrNeither(settings) {
  const atEnds = ENDS.filter((end) => isMixStepTechnique(settings[`${end}Technique`]));
  if (atEnds.length === 1) {
    throw new Error(
      `${describeValue(settings[`${atEnds[0]}Technique`])} only mixes, so it's used at both ends of a mix ` +
        `step or at neither.`,
    );
  }
  if (atEnds.length === 2 && settings.sourceTechnique !== settings.destinationTechnique) {
    throw new Error(
      `A mix step uses one type of mix at both ends, but got ${describeValue(settings.sourceTechnique)} ` +
        `and ${describeValue(settings.destinationTechnique)}.`,
    );
  }
}

// The pipetting mode that a stage's `settings` use at `end`: the mode for that end whose liquid type
// and speed are the end's and whose technique, or mixing technique, is the end's; undefined if none
// is. The configuration's tests make sure at most one matches.
function modeAt(end, settings) {
  const technique = settings[`${end}Technique`];
  return modesFor(end).find(
    (mode) =>
      mode.liquidType === settings[`${end}LiquidType`] &&
      mode.speed === settings[speedSettingAt(end)] &&
      (mode.technique === technique || mode.mixingTechnique === technique),
  );
}

// Throws if, at `end` of a stage's `settings`, the technique doesn't match the mixing: an end that
// is one of the modes mixes exactly when its technique is that mode's mixing technique
// (transfer-designer.md, section 3, "Mixing"). An end that isn't one of the modes isn't checked,
// since the tool can't know whether its technique mixes.
// e.g. a source mixing with Medium's "Transfer_Submerged_v1" throws 'The source mixes, so its
// technique must be "Transfer_Submerged_Mix_v1" (Medium's technique for mixing), but it's
// "Transfer_Submerged_v1".'
function checkMixingMatches(settings, end) {
  const mode = modeAt(end, settings);
  if (mode === undefined) {
    return;
  }
  const technique = settings[`${end}Technique`];
  const mixes = settings[`${end}Mix`] !== null;
  if (mixes && mode.mixingTechnique === null) {
    throw new Error(
      `The ${end} mixes, but ${mode.name} can't mix. ` +
        `Turn the ${end}'s mixing off, or choose another mode.`,
    );
  }
  if (mixes && technique !== mode.mixingTechnique) {
    throw new Error(
      `The ${end} mixes, so its technique must be ${describeValue(mode.mixingTechnique)} ` +
        `(${mode.name}'s technique for mixing), but it's ${describeValue(technique)}.`,
    );
  }
  if (!mixes && technique !== mode.technique) {
    throw new Error(
      `The ${end} doesn't mix, so its technique must be ${describeValue(mode.technique)} ` +
        `(${mode.name}'s technique without mixing), but it's ${describeValue(technique)}.`,
    );
  }
}

// True if mixes `a` and `b` are the same: both null, or equal share, times and speed.
function sameMix(a, b) {
  if (a === null || b === null) {
    return a === b;
  }
  return a.share === b.share && a.times === b.times && a.speed === b.speed;
}

// The positions in the operation list of stage `id`'s transfers, in order, e.g. [3, 4, 5].
function positionsInStage(plan, id) {
  const positions = [];
  plan.operationList.listOperations().forEach((operation, position) => {
    if (operation.stage === id) {
      positions.push(position);
    }
  });
  return positions;
}

// Returns the plan with `transfer`, the first in its stage (already checked), placed just before the
// next stage in the stage order that has transfers, or last, so the operation list's blocks stay in
// the stage order (transfer-designer.md, section 3, "Transfers").
function withFirstTransfer(plan, transfer) {
  const order = plan.stageOrder;
  const withTransfers = new Set(plan.operationList.groupByStage().map((group) => group.stage));
  const nextWithTransfers = order
    .slice(order.indexOf(transfer.stage) + 1)
    .find((id) => withTransfers.has(id));
  const operationList =
    nextWithTransfers === undefined
      ? plan.operationList.add(transfer)
      : plan.operationList.insertBeforeStage(transfer, nextWithTransfers);
  return withParts(plan, { operationList });
}

// Returns the plan with a tip change before the first stage in the stage order, if there is one,
// made the START one (its tip type and probes replace START's), so there's never a tip change
// before the first stage but START. Otherwise returns the plan as it is.
function withStartTipsFirst(plan) {
  const first = stageOrder(plan)[0];
  if (!Object.hasOwn(plan.tipChanges, first)) {
    return plan;
  }
  const tipChanges = withKey(withoutKey(plan.tipChanges, first), START, plan.tipChanges[first]);
  return withParts(plan, { tipChanges });
}

// Throws if there's no tip change at `key`, e.g. 'There are no new tips before stage "2".'
function checkTipChangeAt(plan, key) {
  if (!Object.hasOwn(plan.tipChanges, key)) {
    throw new Error(`There are no new tips before stage ${describeValue(key)}.`);
  }
}

// Throws if `probes` isn't a list of at least one probe number, 1 to 8, each listed once,
// e.g. [1, 3] is fine; [], [9] and [3, 1, 3] throw. (These checks and their messages moved here
// from the stage list, unchanged, with probes, on 2026-10-30.)
function checkProbes(probes) {
  if (!Array.isArray(probes) || probes.length === 0) {
    throw new Error(
      `The probes must be a list of probe numbers from 1 to ${PROBE_COUNT}, like [1, 2, 3, 4], but got ${describeValue(probes)}.`,
    );
  }
  // findIndex, not find: find returns undefined both for "none found" and for a hole in the list,
  // so a list such as [ , 1] would slip through.
  const badPosition = probes.findIndex((probe) => !isProbeNumber(probe));
  if (badPosition !== -1) {
    throw new Error(
      `Probe numbers must be whole numbers from 1 to ${PROBE_COUNT}, but got ${describeValue(probes[badPosition])}.`,
    );
  }
  // A probe is repeated if it was already seen earlier in the list. Every probe is a number by now,
  // so undefined can only mean none is repeated.
  const repeated = probes.find((probe, position) => probes.indexOf(probe) !== position);
  if (repeated !== undefined) {
    throw new Error(`Probe ${repeated} is listed more than once. List each probe once.`);
  }
}

// True if `probe` is a whole number from 1 to 8, e.g. 3 → true; 0, 9, 2.5 and "1" → false.
// Number.isInteger is false for anything that isn't a number, so text such as "1" is refused.
function isProbeNumber(probe) {
  return Number.isInteger(probe) && probe >= 1 && probe <= PROBE_COUNT;
}

// Throws if the plan has no component called `name`.
function checkComponentExists(plan, name) {
  if (!plan.components.some((component) => component.name === name)) {
    throw new Error(
      `There's no component called ${describeValue(name)} in this plan. Add it to the plan's components first.`,
    );
  }
}

// Returns `name` with spaces at its ends removed, if it's text, after checking it can be a new
// component's name: a name (checkName) that no component has yet. Throws if not.
function checkNewComponentName(plan, name) {
  const trimmed = typeof name === "string" ? name.trim() : name;
  checkName(trimmed, "component name");
  if (plan.components.some((component) => component.name === trimmed)) {
    throw new Error(
      `There's already a component called ${describeValue(trimmed)}. Choose a different name.`,
    );
  }
  return trimmed;
}

// Throws if `color` isn't text that isn't blank, or if a component other than `ownName` (null for a
// new component) already has it, so components can always be told apart where colors are drawn.
function checkComponentColor(plan, color, ownName) {
  if (typeof color !== "string" || color.trim() === "") {
    throw new Error(
      `A component's color must be text, like "#4e79a7", but got ${describeValue(color)}.`,
    );
  }
  const other = plan.components.find(
    (component) => component.name !== ownName && component.color === color,
  );
  if (other !== undefined) {
    throw new Error(`${other.name} already has that color. Choose a different one.`);
  }
}

// Throws if `constituent`'s unit is of a different family from the one its name has in `others`
// (the plan's other components, in the plan's order), naming the first such component and the unit
// it carries the name in, e.g. 'Hy-Soy is in g/L in Feeding media. Give it a unit of that kind
// (g/L, mg/L), or a different name.' A name no other component carries agrees with anything.
function checkFamilyAgrees(constituent, others) {
  for (const other of others) {
    const carried = (other.constituents ?? []).find((entry) => entry.name === constituent.name);
    if (carried !== undefined) {
      const family = familyOf(carried.unit);
      if (familyOf(constituent.unit) !== family) {
        throw new Error(
          `${constituent.name} is in ${carried.unit} in ${other.name}. Give it a unit of that kind (${unitsOf(family).join(", ")}), or a different name.`,
        );
      }
      return;
    }
  }
}

// Throws if `label`, the label for the labware called `name`, isn't as a plan stores it: text, not
// blank, without spaces at its ends, and not the labware's own name (a labware without a label is
// left out of the labels), e.g. checkLabelAsStored("Plate", "Plate") throws.
function checkLabelAsStored(name, label) {
  if (typeof label !== "string") {
    throw new Error(
      `The label for ${name} must be text, like "Assay plate", but got ${describeValue(label)}.`,
    );
  }
  if (label.trim() === "") {
    throw new Error(
      `The label for ${name} is blank. A labware without a label is left out of the labels.`,
    );
  }
  if (label !== label.trim()) {
    throw new Error(
      `The label for ${name}, ${describeValue(label)}, has spaces at the start or end. Remove them.`,
    );
  }
  if (label === name) {
    throw new Error(
      `The label for ${name} is its own name. A labware without a label is left out of the labels.`,
    );
  }
}

// Throws if, with `labels` as the plan's labels, two labware would show one label, counting a
// labware without a label as shown by its name. Names the first such pair in the deck's order,
// e.g. { Plate: "Deep" } throws 'Plate and Deep would both show as "Deep". …'.
function checkNoSharedLabel(labels) {
  // For each label shown so far, the labware showing it.
  const shownBy = new Map();
  for (const name of labwareNames()) {
    const shown = Object.hasOwn(labels, name) ? labels[name] : name;
    if (shownBy.has(shown)) {
      throw new Error(
        `${shownBy.get(shown)} and ${name} would both show as ${describeValue(shown)}. ` +
          "Give each labware a different label.",
      );
    }
    shownBy.set(shown, name);
  }
}

// The plan's starting contents with `change` applied to the components of each entry that holds
// component `name`; the other entries are the very same objects as before.
function changeEntriesHolding(plan, name, change) {
  return plan.startingContents.map((entry) =>
    Object.hasOwn(entry.components, name)
      ? { ...entry, components: change(entry.components) }
      : entry,
  );
}

// One text key for a well, for looking it up in a Map or Set, e.g. { labware: "Res", well: "1" } →
// '["Res","1"]'. A JSON list keeps the two names apart, as in contents-tracking.
function wellKey(end) {
  return JSON.stringify([end.labware, end.well]);
}

// A copy of `object` with `key` set to `value`, e.g. withKey({ a: 1 }, "b", 2) → { a: 1, b: 2 }.
function withKey(object, key, value) {
  return { ...object, [key]: value };
}

// A copy of `object` without `key`, e.g. withoutKey({ a: 1, b: 2 }, "a") → { b: 2 }.
function withoutKey(object, key) {
  return Object.fromEntries(Object.entries(object).filter(([existing]) => existing !== key));
}

// A new plan: `plan` with `changes` (some of its parts, e.g. { components: […] }) replacing those
// parts. Every other part is the very same object as in `plan`, so plans share what didn't change.
function withParts(plan, changes) {
  return deepFreeze({ ...plan, ...changes });
}

// Freezes `value` and everything in it, if it's a list or a plain object not yet frozen, and
// returns it, e.g. deepFreeze({ a: [1] }) freezes the object and its list. Plans use it so that
// changing any part of one throws, as a plan must never change after it's made. Parts already frozen
// are skipped, which keeps it quick when most parts are shared with an earlier plan. Anything else
// (text, numbers, null, and class instances such as the operation list and stage list, which are
// immutable already) is returned as it is.
function deepFreeze(value) {
  const isPlainData =
    Array.isArray(value) || (isObject(value) && Object.getPrototypeOf(value) === Object.prototype);
  if (!isPlainData || Object.isFrozen(value)) {
    return value;
  }
  for (const part of Object.values(value)) {
    deepFreeze(part);
  }
  return Object.freeze(value);
}
