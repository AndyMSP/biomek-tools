// old-settings.js — turns a stage's settings as an older build of the transfer designer saved them
// into the settings stages have now (stage-list.md: each end's pipetting mode by name, or a mix
// step's type of mix, and the mixes).
//
// Before 2026-12-28 a stage stored Biomek values (a technique and a liquid type at each end, and from
// 2026-12-15 a speed); now it stores the user's choices (roadmap item 36, decision 7b). One
// translation serves every way a plan comes in (decision 7c): plan-file when a plan file is opened,
// and the transfer designer's pasteItems when copied items are pasted. Each calls it before any
// checks and only in memory, so the checks that follow see only the current form. An end matching
// no mode exactly is refused, never matched to the nearest; the caller adds which stage it is.
// It holds no names of its own: GP_v1's names and former names come from config/former-names.js,
// the modes and types from config/pipetting-modes.js and config/mixing.js, so a rename is a change
// to config/ only (decision 6).
// Specification: old-settings.md.

import { PIPETTING_MODES } from "../../../config/pipetting-modes.js";
import { MIX_STEP_TYPES } from "../../../config/mixing.js";
import * as CONFIGURED_FORMER_NAMES from "../../../config/former-names.js";
import { describeValue } from "../../shared/error-messages/error-messages.js";
import { listNames } from "../../shared/input-checks/input-checks.js";

// The forms settings have been saved in (old-settings.md, section 3): GP_v1's names (plan files 1 to
// 14, copies 1 to 6), the eight settings of 2026-12-15 (plan files 15, copies 7), and the current
// five (plan files 16, copies 8).
export const SETTINGS_FORMS = Object.freeze(["gpV1", "gpV2", "current"]);

// The stage list's five settings, in its order: the result's properties come first, in this order.
const CURRENT_SETTINGS = ["sourceMode", "destinationMode", "mixType", "sourceMix", "destinationMix"];

// The two ends, in the order a transfer stage's are matched: the destination first, since the
// source's technique may be the destination mode's pair.
const ENDS_IN_MATCHING_ORDER = ["destination", "source"];

// The speed property each end had in the "gpV2" form, and how a message names it.
const SPEED_AT = {
  source: { property: "sourceAspirateSpeed", words: "aspirate speed" },
  destination: { property: "destinationDispenseSpeed", words: "dispense speed" },
};

// `settings` in the current form, translated from `form` with config/'s former names, e.g.
// toCurrentSettings({ sourceTechnique: "OperationMix", sourceLiquidType: "Slow", destinationTechnique:
// "NonContact", destinationLiquidType: "Medium", sourceMix: {…}, destinationMix: null }, "gpV1") →
// { sourceMode: "Slow", destinationMode: "Non-Contact", mixType: null, sourceMix: {…}, destinationMix: null }.
// Settings that aren't an object come back unchanged. Throws when an end, or a mix step, matches
// nothing, and for a form that isn't one of SETTINGS_FORMS.
export function toCurrentSettings(settings, form) {
  return toCurrentSettingsWith(settings, form, CONFIGURED_FORMER_NAMES);
}

// The same as toCurrentSettings, with the former names given as `names` ({ GP_V1_NAMES,
// FORMER_TECHNIQUES, FORMER_MODE_NAMES, FORMER_MIX_TYPE_NAMES }) instead of config/'s. For tests and
// the REPL, so replacing a former name can be tried while config/'s maps are empty.
export function toCurrentSettingsWith(settings, form, names) {
  if (!SETTINGS_FORMS.includes(form)) {
    throw new Error(
      `The form of the settings must be one of ${listNames(SETTINGS_FORMS)}, but got ${describeValue(form)}.`,
    );
  }
  if (typeof settings !== "object" || settings === null || Array.isArray(settings)) {
    return settings;
  }
  if (form === "current") {
    return withFormerNamesReplaced(settings, names);
  }
  const ends = {
    source: readEnd(settings, "source", form, names),
    destination: readEnd(settings, "destination", form, names),
  };
  const mixStepType = mixStepTypeOf(ends, form, names);
  if (mixStepType !== undefined) {
    return mixStepResult(settings, form, mixStepType);
  }
  return transferStageResult(settings, form, ends, names);
}

// --- The current form ---

// Current `settings` with former mode and type names replaced (FORMER_MODE_NAMES,
// FORMER_MIX_TYPE_NAMES), or `settings` itself when there's none. A new object keeps every own
// property, in its order, a __proto__ property included, e.g. { sourceMode: "Old_mode", … } with
// { Old_mode: "Slow" } → { sourceMode: "Slow", … }.
function withFormerNamesReplaced(settings, names) {
  const replacements = {};
  for (const property of ["sourceMode", "destinationMode"]) {
    const current = currentNameIn(names.FORMER_MODE_NAMES, ownValue(settings, property));
    if (current !== undefined) {
      replacements[property] = current;
    }
  }
  const currentType = currentNameIn(names.FORMER_MIX_TYPE_NAMES, ownValue(settings, "mixType"));
  if (currentType !== undefined) {
    replacements.mixType = currentType;
  }
  if (Object.keys(replacements).length === 0) {
    return settings;
  }
  const result = {};
  for (const property of Object.keys(settings)) {
    const value = Object.hasOwn(replacements, property) ? replacements[property] : settings[property];
    defineOwn(result, property, value);
  }
  return result;
}

// --- Reading an end of an older form ---

// What `end` of older `settings` held: { technique, formerTechnique, liquidType, speed, mixing,
// valid }. `mixing` is true, false or undefined (unknown: the mix is absent). An end whose technique
// or liquid type isn't text, or whose "gpV2" speed is neither null nor a number, or any of which is
// absent, isn't valid: it matches nothing. A "gpV2" technique that's a former technique is replaced
// by its current name, the old one kept in `formerTechnique` for the message.
function readEnd(settings, end, form, names) {
  const read = {
    technique: ownValue(settings, `${end}Technique`),
    formerTechnique: undefined,
    liquidType: ownValue(settings, `${end}LiquidType`),
    speed: form === "gpV2" ? ownValue(settings, SPEED_AT[end].property) : undefined,
    mixing: mixingAt(settings, end),
  };
  if (form === "gpV2") {
    const current = currentNameIn(names.FORMER_TECHNIQUES, read.technique);
    if (current !== undefined) {
      read.formerTechnique = read.technique;
      read.technique = current;
    }
  }
  read.valid =
    typeof read.technique === "string" &&
    typeof read.liquidType === "string" &&
    (form !== "gpV2" || read.speed === null || typeof read.speed === "number");
  return read;
}

// Whether `end` mixes, from its own mix: true for a mix, false for null, undefined when the mix is
// absent (a damaged file; the stage list will name it as missing).
function mixingAt(settings, end) {
  if (!Object.hasOwn(settings, `${end}Mix`)) {
    return undefined;
  }
  return settings[`${end}Mix`] !== null;
}

// --- Mix steps ---

// The type of mix older settings stand for when they're a mix step's (either end's technique is a
// mix step's), or undefined for a transfer stage's. Throws when the two ends don't name the same
// type.
function mixStepTypeOf(ends, form, names) {
  const typeAt = {
    source: mixStepTypeAtEnd(ends.source, form, names),
    destination: mixStepTypeAtEnd(ends.destination, form, names),
  };
  if (typeAt.source === undefined && typeAt.destination === undefined) {
    return undefined;
  }
  if (typeAt.source === undefined || typeAt.destination === undefined || typeAt.source !== typeAt.destination) {
    throw new Error(
      `The settings from an older version use ${describeEndNames(ends.source, form)} at the source and ` +
        `${describeEndNames(ends.destination, form)} at the destination, which match no type of mix: ` +
        "a mix step uses one type at both ends.",
    );
  }
  return typeAt.source;
}

// The current type of mix one end of an older mix step stands for, or undefined if it isn't a mix
// step's end. "gpV1": a GP_V1_NAMES pair standing for a mixType (renamed types found through
// FORMER_MIX_TYPE_NAMES); "gpV2": the technique of one of MIX_STEP_TYPES.
function mixStepTypeAtEnd(read, form, names) {
  if (!read.valid) {
    return undefined;
  }
  if (form === "gpV1") {
    const pair = gpV1PairOf(read, names);
    if (pair === undefined || !Object.hasOwn(pair, "mixType")) {
      return undefined;
    }
    return currentNameIn(names.FORMER_MIX_TYPE_NAMES, pair.mixType) ?? pair.mixType;
  }
  return MIX_STEP_TYPES.find((type) => type.technique === read.technique)?.name;
}

// A mix step's settings in the current form: no modes, `typeName`, and its mixes, kept for a type
// that takes a mix, both null for one that doesn't (it reads none, so a stored mix never ran).
function mixStepResult(settings, form, typeName) {
  const type = MIX_STEP_TYPES.find((candidate) => candidate.name === typeName);
  const mixes = type !== undefined && !type.usesMix ? { sourceMix: null, destinationMix: null } : null;
  return buildResult(settings, form, { sourceMode: null, destinationMode: null, mixType: typeName }, mixes);
}

// --- Transfer stages ---

// A transfer stage's settings in the current form: each end's mode, the destination matched first,
// and the mixes kept. Throws when an end matches no mode, or more than one.
function transferStageResult(settings, form, ends, names) {
  const matched = {};
  for (const end of ENDS_IN_MATCHING_ORDER) {
    const candidates = PIPETTING_MODES.filter(
      (mode) => mode.ends.includes(end) && endMatchesMode(ends[end], end, mode, matched.destination, form, names),
    );
    if (candidates.length !== 1) {
      throw new Error(noModeMessage(ends[end], end, form));
    }
    matched[end] = candidates[0];
  }
  const modes = { sourceMode: matched.source.name, destinationMode: matched.destination.name, mixType: null };
  return buildResult(settings, form, modes, null);
}

// True if the end's old values `read` stand for `mode` at `end` (old-settings.md, section 3, step 4).
// `destination` is the destination's matched mode, for a "gpV2" source's pair.
function endMatchesMode(read, end, mode, destination, form, names) {
  if (!read.valid) {
    return false;
  }
  if (form === "gpV1") {
    const pair = gpV1PairOf(read, names);
    if (pair === undefined || !Object.hasOwn(pair, "mode")) {
      return false;
    }
    const modeName = currentNameIn(names.FORMER_MODE_NAMES, pair.mode) ?? pair.mode;
    return modeName === mode.name && (read.mixing === undefined || read.mixing === pair.mixes);
  }
  if (read.liquidType !== mode.liquidType || read.speed !== mode.speed) {
    return false;
  }
  if (techniqueMatches(read, mode.technique, mode.mixingTechnique)) {
    return true;
  }
  return (
    end === "source" &&
    destination !== undefined &&
    destination.pairedSource !== null &&
    techniqueMatches(read, destination.pairedSource, destination.pairedMixingSource)
  );
}

// True if the end's technique is `plain` without mixing (or unknown), or `mixing` (not null) with
// mixing (or unknown), e.g. ({ technique: "Transfer_Submerged_v1", mixing: false }, Medium's two) → true.
function techniqueMatches(read, plain, mixing) {
  if (read.technique === plain && read.mixing !== true) {
    return true;
  }
  return mixing !== null && read.technique === mixing && read.mixing !== false;
}

// The message for an end matching no mode, e.g. 'The source's settings from an older version
// (technique "Aspirate_Slow", liquid type "Cells", not mixing) match no pipetting mode for the
// source, so the plan can't be opened as it is. The modes for the source are …'.
function noModeMessage(read, end, form) {
  const parts = [`technique ${describeOldValue(read.technique)}`];
  if (read.formerTechnique !== undefined) {
    parts[0] += ` (was ${describeValue(read.formerTechnique)})`;
  }
  parts.push(`liquid type ${describeOldValue(read.liquidType)}`);
  if (form === "gpV2") {
    const speed = typeof read.speed === "number" ? `${read.speed} µL/s` : describeOldValue(read.speed);
    parts.push(`${SPEED_AT[end].words} ${speed}`);
  }
  if (read.mixing !== undefined) {
    parts.push(read.mixing ? "mixing" : "not mixing");
  }
  const modes = PIPETTING_MODES.filter((mode) => mode.ends.includes(end)).map((mode) => mode.name);
  const End = end === "source" ? "The source" : "The destination";
  return (
    `${End}'s settings from an older version (${parts.join(", ")}) match no pipetting mode for the ` +
    `${end}, so the plan can't be opened as it is. The modes for the ${end} are ${listNames(modes)}; ` +
    "a stage needing another would need it added to config/pipetting-modes.js."
  );
}

// --- Helpers ---

// The GP_V1_NAMES pair whose technique and liquid type are the end's, or undefined.
function gpV1PairOf(read, names) {
  return names.GP_V1_NAMES.find(
    (pair) => pair.technique === read.technique && pair.liquidType === read.liquidType,
  );
}

// An end's names as the mix step message shows them: its technique for "gpV2", or its GP_v1 pair,
// e.g. '"MixOnly2" with "Medium"'.
function describeEndNames(read, form) {
  if (form === "gpV1") {
    return `${describeOldValue(read.technique)} with ${describeOldValue(read.liquidType)}`;
  }
  return describeOldValue(read.technique);
}

// An old value as a message shows it: `missing` when absent, else describeValue's form.
function describeOldValue(value) {
  return value === undefined ? "missing" : describeValue(value);
}

// The value of `settings`' own property `property`, or undefined if it isn't its own.
function ownValue(settings, property) {
  return Object.hasOwn(settings, property) ? settings[property] : undefined;
}

// The current name `name` became, if it's an own key of former-names `map` (never found through a
// prototype, so "toString" isn't a former name), else undefined.
function currentNameIn(map, name) {
  if (typeof name !== "string" || !Object.hasOwn(map, name)) {
    return undefined;
  }
  return map[name];
}

// The translated settings: the three names `modes`, then the mixes (as given, or `mixes` when set),
// each only if present, then every other own property of `settings` except the form's old
// properties, in its order (old-settings.md, section 3, step 6). Built with defineOwn, so no name
// is special: a __proto__ property stays an own property.
function buildResult(settings, form, modes, mixes) {
  const result = {};
  for (const [property, value] of Object.entries(modes)) {
    defineOwn(result, property, value);
  }
  for (const property of ["sourceMix", "destinationMix"]) {
    if (mixes !== null) {
      defineOwn(result, property, mixes[property]);
    } else if (Object.hasOwn(settings, property)) {
      defineOwn(result, property, settings[property]);
    }
  }
  const oldProperties = oldPropertiesOf(form);
  for (const property of Object.keys(settings)) {
    if (!CURRENT_SETTINGS.includes(property) && !oldProperties.includes(property)) {
      defineOwn(result, property, settings[property]);
    }
  }
  return result;
}

// The properties `form` held instead of the three names, e.g. "gpV1" → the four Biomek names.
function oldPropertiesOf(form) {
  const names = ["sourceTechnique", "sourceLiquidType", "destinationTechnique", "destinationLiquidType"];
  return form === "gpV2" ? [...names, SPEED_AT.source.property, SPEED_AT.destination.property] : names;
}

// Sets `property` on `object` as an ordinary own property, whatever its name: plain assignment of
// "__proto__" would change the object's prototype instead.
function defineOwn(object, property, value) {
  Object.defineProperty(object, property, { value, writable: true, enumerable: true, configurable: true });
}
