// gp-v1-settings.js — the test helper toGpV1Settings (plan-file.md, section 6, "Version 15"):
// a stage's settings turned back into the form GP_v1's tools wrote, the reverse of the transfer
// designer's fromGpV1Settings. Shared by the tests of plan files (plan-file.test.js, which make
// version 1 to 14 files from today's plans) and of copied items (transfer-designer.test.js, which
// make version 1 to 6 copies from today's copies), so an older file or copy looks as that version's
// tool wrote it.
//
// It's worked out from GP_V1_NAMES and config/ (modeSettings, MIX_STEP_MODE), never typed out, so it
// follows config/ (CLAUDE.md, "Tests follow config/").

import { MIX_STEP_MODE } from "../../config/mixing.js";
import { GP_V1_NAMES, modesFor, modeSettings } from "../../src/tools/transfer-designer/transfer-designer.js";

// The two ends, and the speed setting at each (stage-list.md).
const SPEED_SETTINGS = { source: "sourceAspirateSpeed", destination: "destinationDispenseSpeed" };

// The six settings GP_v1's tools wrote, in their order (stage-list.md before 2026-12-15).
const GP_V1_SETTING_ORDER = [
  "sourceTechnique",
  "sourceLiquidType",
  "destinationTechnique",
  "destinationLiquidType",
  "sourceMix",
  "destinationMix",
];

// `settings` in GP_v1's form: at each end whose technique, liquid type and speed are what a
// GP_V1_NAMES pair translates to (a mode's technique or mixing technique, liquid type and speed;
// MIX_STEP_MODE with a null speed for a mix step's end), that pair's technique and liquid type;
// other ends keep theirs. Both speeds are removed; every other property is kept, in GP_v1's order
// first. Anything that isn't an object is given back as it is.
// e.g. defaultSettings() → { sourceTechnique: "Operation", sourceLiquidType: "Medium", … } (with the
// default mode Medium).
export function toGpV1Settings(settings) {
  if (typeof settings !== "object" || settings === null || Array.isArray(settings)) {
    return settings;
  }
  const older = { ...settings };
  for (const [end, speedSetting] of Object.entries(SPEED_SETTINGS)) {
    const pair = GP_V1_NAMES.find((candidate) => translatesTo(candidate, end, settings));
    if (pair !== undefined) {
      older[`${end}Technique`] = pair.technique;
      older[`${end}LiquidType`] = pair.liquidType;
    }
    delete older[speedSetting];
  }
  const ordered = {};
  for (const setting of GP_V1_SETTING_ORDER.filter((name) => Object.hasOwn(older, name))) {
    ordered[setting] = older[setting];
  }
  return Object.assign(ordered, older);
}

// True if GP_v1 `pair` translates, at `end`, to the technique, liquid type and speed `settings` hold
// there, e.g. the pair Operation with Slow and the Slow mode's settings at the source → true.
function translatesTo(pair, end, settings) {
  const now = [settings[`${end}Technique`], settings[`${end}LiquidType`], settings[SPEED_SETTINGS[end]]];
  if (pair.standsFor.mixStep) {
    return sameValues(now, [MIX_STEP_MODE.technique, MIX_STEP_MODE.liquidType, null]);
  }
  if (!modesFor(end).some((mode) => mode.name === pair.standsFor.mode)) {
    return false;
  }
  const translated = modeSettings(end, pair.standsFor.mode, pair.standsFor.mixes);
  return sameValues(now, [
    translated[`${end}Technique`],
    translated[`${end}LiquidType`],
    translated[SPEED_SETTINGS[end]],
  ]);
}

// True if lists `a` and `b` hold the same values in the same places, e.g. ([1, null], [1, null]) → true.
function sameValues(a, b) {
  return a.length === b.length && a.every((value, place) => value === b[place]);
}
