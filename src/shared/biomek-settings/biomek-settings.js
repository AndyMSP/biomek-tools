// biomek-settings.js — works out, from a stage's settings and config/, the Biomek values each end of
// the stage uses: its technique, liquid type and speed.
//
// A stage stores only the user's choices: a pipetting mode's name at each end, or a mix step's type
// of mix, and its mixes (stage-list.md). This module is the one place that turns those choices into
// what the stage worklist says (roadmap item 36, decision 7b: one source of truth, no copies of a
// mode's values to drift), the pairing included: a destination mode with a pair (Non-Contact)
// decides the source's technique. It also answers the small questions that follow from the same
// rules (whether a name is a mode or a type, whether an end can mix, whether a type takes a mix,
// whether a dispense touches the liquid), so no other module works them out again.
// It's shared because the file writer and possible-contamination (shared modules) and the transfer
// designer (a tool) all need it; it imports only config/ and error-messages, never a tool's code.
// It holds no names itself: every mode, type, technique and liquid type comes from config/.
// Specification: biomek-settings.md.

import { PIPETTING_MODES } from "../../../config/pipetting-modes.js";
import { MIX_STEP_TYPES, MIX_STEP_LIQUID_TYPE } from "../../../config/mixing.js";
import { describeValue } from "../error-messages/error-messages.js";

// The two ends of a stage, as the functions' `end` arguments name them.
const ENDS = ["source", "destination"];

// The stage's Biomek values (biomek-settings.md, section 3), as a new frozen object with exactly
// six properties, e.g. for a Slow source mixing before a Non-Contact destination:
// { sourceTechnique: "Temp_Transfer_Above_Mix_v2", sourceLiquidType: "Fluids", sourceAspirateSpeed: 50,
//   destinationTechnique: "Transfer_Above_v2", destinationLiquidType: "Fluids", destinationDispenseSpeed: 150 }.
// A mix step's speeds are null (every type's technique has fixed speeds). Throws for a name config/
// doesn't have, settings that are neither kind, or an end that mixes and can't.
export function biomekSettings(settings) {
  const caller = "biomekSettings";
  if (kindOf(settings, caller) === "mixStep") {
    const type = typeNamed(settings.mixType, caller);
    return Object.freeze({
      sourceTechnique: type.technique,
      sourceLiquidType: MIX_STEP_LIQUID_TYPE,
      sourceAspirateSpeed: null,
      destinationTechnique: type.technique,
      destinationLiquidType: MIX_STEP_LIQUID_TYPE,
      destinationDispenseSpeed: null,
    });
  }
  const destination = modeAt("destination", settings.destinationMode, caller);
  const source = modeAt("source", settings.sourceMode, caller);
  const destinationTechnique = destinationTechniqueOf(destination, settings.destinationMix !== null);
  const sourceTechnique = sourceTechniqueOf(source, destination, settings.sourceMix !== null);
  return Object.freeze({
    sourceTechnique,
    sourceLiquidType: source.liquidType,
    sourceAspirateSpeed: source.speed,
    destinationTechnique,
    destinationLiquidType: destination.liquidType,
    destinationDispenseSpeed: destination.speed,
  });
}

// True if config/ has a pipetting mode called `name` usable at `end` ("source" or "destination"),
// e.g. isModeFor("source", "Slow") → true, isModeFor("source", "Non-Contact") → false. Never throws:
// any other value of `end` or `name` gives false.
export function isModeFor(end, name) {
  return ENDS.includes(end) && findMode(end, name) !== undefined;
}

// True if `name` is the name of one of config/'s types of mix, e.g. isMixStepType("T3") → true,
// isMixStepType("Slow") → false. Never throws.
export function isMixStepType(name) {
  return findType(name) !== undefined;
}

// Whether `end` of a transfer stage with these settings' modes can mix; the mixes in `settings` are
// ignored. The destination can when its mode has a mixing technique; the source, when the
// destination's mode has a pair, when the pair has a mixing technique, else when its own mode has one
// (biomek-settings.md, section 3). e.g. canMix({ sourceMode: "Medium", destinationMode:
// "Non-Contact", … }, "destination") → false. Throws for a mix step's settings, an end that isn't
// one, or a mode name config/ doesn't have at that end.
export function canMix(settings, end) {
  const caller = "canMix";
  if (kindOf(settings, caller) === "mixStep") {
    throw new Error("canMix: a mix step's ends don't use modes; its type of mix says whether it mixes.");
  }
  if (!ENDS.includes(end)) {
    throw new Error(`canMix: the end must be "source" or "destination", but got ${describeValue(end)}.`);
  }
  const destination = modeAt("destination", settings.destinationMode, caller);
  if (end === "destination") {
    return destination.mixingTechnique !== null;
  }
  const source = modeAt("source", settings.sourceMode, caller);
  if (destination.pairedSource !== null) {
    return destination.pairedMixingSource !== null;
  }
  return source.mixingTechnique !== null;
}

// Whether a mix step of type `name` takes a destination mix (its usesMix in config/), e.g.
// mixStepTypeUsesMix("Standard") → true, mixStepTypeUsesMix("T3") → false. Throws for a name that
// isn't a type.
export function mixStepTypeUsesMix(name) {
  return typeNamed(name, "mixStepTypeUsesMix").usesMix;
}

// Whether the stage's dispense touches the liquid in the well: false only for a transfer stage whose
// destination mode doesn't touch it (touchesLiquid false) and which doesn't mix at the destination;
// true otherwise, a mix step included. Reads only the destination's mode, so an unknown source mode
// doesn't throw; an unknown destination mode or type of mix does. e.g. for a Non-Contact destination
// without a mix → false.
export function destinationTouchesLiquid(settings) {
  const caller = "destinationTouchesLiquid";
  if (kindOf(settings, caller) === "mixStep") {
    typeNamed(settings.mixType, caller);
    return true;
  }
  const destination = modeAt("destination", settings.destinationMode, caller);
  return destination.touchesLiquid || settings.destinationMix !== null;
}

// --- Helpers used only inside this module ---

// Which kind of stage `settings` are: "transfer" (both modes, no type of mix) or "mixStep" (no
// modes, a type of mix). Throws, naming `caller`, for any other combination.
function kindOf(settings, caller) {
  const hasSource = settings.sourceMode !== null;
  const hasDestination = settings.destinationMode !== null;
  const hasType = settings.mixType !== null;
  if (hasSource && hasDestination && !hasType) {
    return "transfer";
  }
  if (!hasSource && !hasDestination && hasType) {
    return "mixStep";
  }
  throw new Error(
    `${caller}: a stage's settings have a mode at both ends (a transfer stage) or a type of mix (a mix ` +
      `step), but got sourceMode ${describeValue(settings.sourceMode)}, destinationMode ` +
      `${describeValue(settings.destinationMode)} and mixType ${describeValue(settings.mixType)}.`,
  );
}

// The mode called `name` usable at `end`, or undefined, e.g. findMode("source", "Slow") → its entry.
function findMode(end, name) {
  return PIPETTING_MODES.find((mode) => mode.name === name && mode.ends.includes(end));
}

// The type of mix called `name`, or undefined, e.g. findType("T3") → its entry.
function findType(name) {
  return MIX_STEP_TYPES.find((type) => type.name === name);
}

// The mode called `name` usable at `end`. Throws, naming `caller`, if config/ has none, e.g.
// modeAt("source", "Fastest", "biomekSettings") throws
// 'biomekSettings: "Fastest" isn't a pipetting mode for the source in config/pipetting-modes.js.'
function modeAt(end, name, caller) {
  const mode = findMode(end, name);
  if (mode === undefined) {
    throw new Error(
      `${caller}: ${describeValue(name)} isn't a pipetting mode for the ${end} in config/pipetting-modes.js.`,
    );
  }
  return mode;
}

// The type of mix called `name`. Throws, naming `caller`, if config/ has none, e.g.
// typeNamed("T9", "biomekSettings") throws 'biomekSettings: "T9" isn't a type of mix in config/mixing.js.'
function typeNamed(name, caller) {
  const type = findType(name);
  if (type === undefined) {
    throw new Error(`${caller}: ${describeValue(name)} isn't a type of mix in config/mixing.js.`);
  }
  return type;
}

// The destination's technique: its mode's mixing technique when it mixes, else its technique.
// Throws if it mixes and the mode can't, e.g. (Non-Contact, true) throws
// "biomekSettings: the destination mixes, but Non-Contact at the destination has no technique for mixing."
function destinationTechniqueOf(destination, mixes) {
  if (!mixes) {
    return destination.technique;
  }
  if (destination.mixingTechnique === null) {
    throw new Error(
      `biomekSettings: the destination mixes, but ${destination.name} at the destination has no technique for mixing.`,
    );
  }
  return destination.mixingTechnique;
}

// The source's technique: the destination's pair when the destination's mode has one (its mixing
// pair when the source mixes), else the source mode's own (its mixing technique when it mixes).
// Throws if the source mixes and the technique for mixing is null, e.g. (Slow, Medium, true) →
// "Transfer_Submerged_Mix_v1"; (Slow, Non-Contact, false) → "Transfer_Above_v2".
function sourceTechniqueOf(source, destination, mixes) {
  if (destination.pairedSource !== null) {
    if (!mixes) {
      return destination.pairedSource;
    }
    if (destination.pairedMixingSource === null) {
      throw new Error(
        `biomekSettings: the source mixes, but ${destination.name} at the destination pairs the source with a technique that can't mix.`,
      );
    }
    return destination.pairedMixingSource;
  }
  if (!mixes) {
    return source.technique;
  }
  if (source.mixingTechnique === null) {
    throw new Error(
      `biomekSettings: the source mixes, but ${source.name} at the source has no technique for mixing.`,
    );
  }
  return source.mixingTechnique;
}
