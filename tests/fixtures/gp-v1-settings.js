// gp-v1-settings.js — test helpers turning a stage's current settings (stage-list.md: mode names,
// or a mix step's type of mix, and the mixes) back into the forms older builds wrote, so an older
// plan file or copy looks as that version's tool wrote it (plan-file.md, section 6, "Version 16";
// transfer-designer.md, "Copied items version 8"). Shared by plan-file.test.js and
// transfer-designer.test.js.
// - toGpV1Settings: GP_v1's form (plan files 1 to 14, copies 1 to 6), the reverse of GP_V1_NAMES,
//   read from config/former-names.js;
// - toGpV2Settings: the eight settings of 2026-12-15 (plan files 15, copies 7), each end's
//   technique, liquid type and speed from biomekSettings, so a Non-Contact stage holds the pair at
//   the source, as #161's build wrote it.
// Worked out from config/, never typed out, so they follow config/ (CLAUDE.md, "Tests follow
// config/").

import { GP_V1_NAMES } from "../../config/former-names.js";
import { biomekSettings } from "../../src/shared/biomek-settings/biomek-settings.js";

// The six settings GP_v1's tools wrote, in their order (stage-list.md before 2026-12-15).
const GP_V1_SETTING_ORDER = [
  "sourceTechnique",
  "sourceLiquidType",
  "destinationTechnique",
  "destinationLiquidType",
  "sourceMix",
  "destinationMix",
];

// The eight settings of 2026-12-15, in their order.
const GP_V2_SETTING_ORDER = [
  "sourceTechnique",
  "sourceLiquidType",
  "sourceAspirateSpeed",
  "destinationTechnique",
  "destinationLiquidType",
  "destinationDispenseSpeed",
  "sourceMix",
  "destinationMix",
];

// The three names the current form holds instead of Biomek values.
const CURRENT_NAMES = ["sourceMode", "destinationMode", "mixType"];

// `settings` in GP_v1's form: at each end, the GP_V1_NAMES pair standing for its mode and mixing (a
// mix step's ends: the pair standing for its type). An end with no such pair gets no technique or
// liquid type. Every other property is kept, after GP_v1's order. Anything that isn't an object, or
// isn't in the current form (no mixType, e.g. already GP_v1's), is given back as it is, e.g. defaultSettings() → { sourceTechnique: "Operation", sourceLiquidType:
// "Medium", … } (with the default mode Medium).
export function toGpV1Settings(settings) {
  if (!isPlainObject(settings) || !Object.hasOwn(settings, "mixType")) {
    return settings;
  }
  const older = withoutCurrentNames(settings);
  for (const end of ["source", "destination"]) {
    const pair = GP_V1_NAMES.find((candidate) => standsFor(candidate, end, settings));
    if (pair !== undefined) {
      older[`${end}Technique`] = pair.technique;
      older[`${end}LiquidType`] = pair.liquidType;
    }
  }
  return inOrder(older, GP_V1_SETTING_ORDER);
}

// `settings` in the form of 2026-12-15: each end's technique, liquid type and speed as
// biomekSettings gives them, then the mixes; every other property kept after them. Anything that
// isn't an object, or isn't in the current form (no mixType), is given back as it is.
export function toGpV2Settings(settings) {
  if (!isPlainObject(settings) || !Object.hasOwn(settings, "mixType")) {
    return settings;
  }
  return inOrder({ ...withoutCurrentNames(settings), ...biomekSettings(settings) }, GP_V2_SETTING_ORDER);
}

// True if GP_v1 `pair` stands for what `settings` hold at `end`: a mix step's type, or the end's mode
// with its mixing, e.g. the pair Operation with Slow and { sourceMode: "Slow", sourceMix: null } at
// the source → true.
function standsFor(pair, end, settings) {
  if (settings.mixType !== null) {
    return pair.mixType === settings.mixType;
  }
  return pair.mode === settings[`${end}Mode`] && pair.mixes === (settings[`${end}Mix`] !== null);
}

// True if `value` is an object that isn't null or a list.
function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// A copy of `settings` without the three current names.
function withoutCurrentNames(settings) {
  const copy = { ...settings };
  for (const name of CURRENT_NAMES) {
    delete copy[name];
  }
  return copy;
}

// A copy of `settings` with the properties of `order` first, in that order (those present), then the
// others in the order they had.
function inOrder(settings, order) {
  const ordered = {};
  for (const name of order.filter((candidate) => Object.hasOwn(settings, candidate))) {
    ordered[name] = settings[name];
  }
  return Object.assign(ordered, settings);
}
