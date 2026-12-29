// Unit tests for biomek-settings.js. Each test comes from the "Test cases" section of
// biomek-settings.md. Following CLAUDE.md, "Tests follow config/", modes and types are found in
// config/ by their properties, never by name, and every expected value is read from them.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { PIPETTING_MODES } from "../../../config/pipetting-modes.js";
import { MIX_STEP_TYPES, MIX_STEP_LIQUID_TYPE } from "../../../config/mixing.js";
import {
  biomekSettings,
  isModeFor,
  isMixStepType,
  canMix,
  mixStepTypeUsesMix,
  destinationTouchesLiquid,
} from "./biomek-settings.js";

// A mix to give an end, e.g. at the source.
const A_MIX = { share: 90, times: 3, speed: 400 };

// The six properties of biomekSettings' result, in order.
const RESULT_PROPERTIES = [
  "sourceTechnique",
  "sourceLiquidType",
  "sourceAspirateSpeed",
  "destinationTechnique",
  "destinationLiquidType",
  "destinationDispenseSpeed",
];

// The modes usable at `end`, e.g. modesAt("source") → Slow, Medium and Fast today.
function modesAt(end) {
  return PIPETTING_MODES.filter((mode) => mode.ends.includes(end));
}

// A transfer stage's settings with source mode `source` and destination mode `destination` (each a
// mode's entry or a name) and the given mixes, e.g. transferSettings(slow, medium).
function transferSettings(source, destination, sourceMix = null, destinationMix = null) {
  return {
    sourceMode: typeof source === "string" ? source : source.name,
    destinationMode: typeof destination === "string" ? destination : destination.name,
    mixType: null,
    sourceMix,
    destinationMix,
  };
}

// A mix step's settings of type `name`, with `destinationMix`, e.g. mixStepSettings("T3").
function mixStepSettings(name, destinationMix = null) {
  return { sourceMode: null, destinationMode: null, mixType: name, sourceMix: null, destinationMix };
}

// The destination modes with a pair (pairedSource not null), and without.
const PAIRED_DESTINATIONS = modesAt("destination").filter((mode) => mode.pairedSource !== null);
const UNPAIRED_DESTINATIONS = modesAt("destination").filter((mode) => mode.pairedSource === null);

describe("biomek-settings", () => {
  // --- Transfer stages ---

  test("every source mode before every unpaired destination mode, without mixes, gives each mode's own technique, liquid type and speed", () => {
    for (const source of modesAt("source")) {
      for (const destination of UNPAIRED_DESTINATIONS) {
        assert.deepEqual(biomekSettings(transferSettings(source, destination)), {
          sourceTechnique: source.technique,
          sourceLiquidType: source.liquidType,
          sourceAspirateSpeed: source.speed,
          destinationTechnique: destination.technique,
          destinationLiquidType: destination.liquidType,
          destinationDispenseSpeed: destination.speed,
        });
      }
    }
  });

  test("a source mix gives the source mode's mixing technique, a destination mix the destination's; the other end is unchanged", () => {
    for (const source of modesAt("source").filter((mode) => mode.mixingTechnique !== null)) {
      for (const destination of UNPAIRED_DESTINATIONS) {
        const values = biomekSettings(transferSettings(source, destination, A_MIX));
        assert.equal(values.sourceTechnique, source.mixingTechnique);
        assert.equal(values.destinationTechnique, destination.technique);
      }
    }
    for (const destination of UNPAIRED_DESTINATIONS.filter((mode) => mode.mixingTechnique !== null)) {
      for (const source of modesAt("source")) {
        const values = biomekSettings(transferSettings(source, destination, null, A_MIX));
        assert.equal(values.destinationTechnique, destination.mixingTechnique);
        assert.equal(values.sourceTechnique, source.technique);
      }
    }
  });

  test("pairing: before a paired destination, the source's technique is the pair (its mixing pair with a source mix), keeping the source mode's liquid type and speed", (context) => {
    if (PAIRED_DESTINATIONS.length === 0) {
      context.skip("config/ has no destination mode with a pairedSource");
      return;
    }
    for (const destination of PAIRED_DESTINATIONS) {
      for (const source of modesAt("source")) {
        const plain = biomekSettings(transferSettings(source, destination));
        assert.equal(plain.sourceTechnique, destination.pairedSource);
        assert.equal(plain.sourceLiquidType, source.liquidType);
        assert.equal(plain.sourceAspirateSpeed, source.speed);
        assert.equal(plain.destinationTechnique, destination.technique);
        assert.equal(plain.destinationLiquidType, destination.liquidType);
        assert.equal(plain.destinationDispenseSpeed, destination.speed);
        if (destination.pairedMixingSource !== null) {
          const mixing = biomekSettings(transferSettings(source, destination, A_MIX));
          assert.equal(mixing.sourceTechnique, destination.pairedMixingSource);
          assert.equal(mixing.sourceAspirateSpeed, source.speed);
          assert.equal(mixing.destinationTechnique, destination.technique);
        }
      }
    }
  });

  test("the result has exactly the six properties, in order, and can't be changed", () => {
    const values = biomekSettings(transferSettings(modesAt("source")[0], modesAt("destination")[0]));
    assert.deepEqual(Object.keys(values), RESULT_PROPERTIES);
    assert.ok(Object.isFrozen(values));
    assert.throws(() => {
      values.sourceTechnique = "x";
    }, TypeError);
  });

  // --- Mix steps ---

  test("every type of mix gives its technique and MIX_STEP_LIQUID_TYPE at both ends and null speeds, with a destination mix or without", () => {
    for (const type of MIX_STEP_TYPES) {
      for (const destinationMix of [null, A_MIX]) {
        assert.deepEqual(biomekSettings(mixStepSettings(type.name, destinationMix)), {
          sourceTechnique: type.technique,
          sourceLiquidType: MIX_STEP_LIQUID_TYPE,
          sourceAspirateSpeed: null,
          destinationTechnique: type.technique,
          destinationLiquidType: MIX_STEP_LIQUID_TYPE,
          destinationDispenseSpeed: null,
        });
      }
    }
  });

  // --- Helpers ---

  test("isModeFor is true for each mode at each end in its ends, false elsewhere and for anything else", () => {
    for (const mode of PIPETTING_MODES) {
      for (const end of ["source", "destination"]) {
        assert.equal(isModeFor(end, mode.name), mode.ends.includes(end), `${mode.name} at ${end}`);
      }
      assert.equal(isModeFor("middle", mode.name), false);
    }
    for (const name of ["Fastest", null, 5, "", MIX_STEP_TYPES[0].name]) {
      assert.equal(isModeFor("source", name), false, String(name));
      assert.equal(isModeFor("destination", name), false, String(name));
    }
  });

  test("isMixStepType is true for each type's name, false for a mode's name, null and 5", () => {
    for (const type of MIX_STEP_TYPES) {
      assert.equal(isMixStepType(type.name), true);
    }
    for (const name of [PIPETTING_MODES[0].name, null, 5]) {
      assert.equal(isMixStepType(name), false, String(name));
    }
  });

  test("canMix follows the modes and pairs, and ignores the stage's mixes", () => {
    for (const source of modesAt("source")) {
      for (const destination of modesAt("destination")) {
        const expectedSource =
          destination.pairedSource !== null
            ? destination.pairedMixingSource !== null
            : source.mixingTechnique !== null;
        for (const mixes of [null, A_MIX]) {
          const settings = transferSettings(source, destination, mixes, null);
          assert.equal(canMix(settings, "destination"), destination.mixingTechnique !== null);
          assert.equal(canMix(settings, "source"), expectedSource, `${source.name} → ${destination.name}`);
        }
      }
    }
  });

  test("mixStepTypeUsesMix equals each type's usesMix", () => {
    for (const type of MIX_STEP_TYPES) {
      assert.equal(mixStepTypeUsesMix(type.name), type.usesMix);
    }
  });

  test("destinationTouchesLiquid: false for a non-touching destination without a mix; true for touching modes, mixing or not, and for mix steps", () => {
    for (const destination of modesAt("destination")) {
      for (const source of modesAt("source")) {
        const plain = transferSettings(source, destination);
        assert.equal(destinationTouchesLiquid(plain), destination.touchesLiquid);
        if (destination.touchesLiquid && destination.mixingTechnique !== null) {
          assert.equal(destinationTouchesLiquid(transferSettings(source, destination, null, A_MIX)), true);
        }
      }
    }
    for (const type of MIX_STEP_TYPES) {
      assert.equal(destinationTouchesLiquid(mixStepSettings(type.name)), true);
    }
  });

  // --- Errors ---

  test("biomekSettings refuses names config/ doesn't have, a destination-only mode at the source, and the destination first", () => {
    const destination = modesAt("destination")[0];
    const destinationOnly = PIPETTING_MODES.find((mode) => !mode.ends.includes("source"));
    assert.throws(() => biomekSettings(transferSettings("Fastest", destination)), {
      message: 'biomekSettings: "Fastest" isn\'t a pipetting mode for the source in config/pipetting-modes.js.',
    });
    if (destinationOnly !== undefined) {
      assert.throws(() => biomekSettings(transferSettings(destinationOnly, destination)), {
        message: `biomekSettings: "${destinationOnly.name}" isn't a pipetting mode for the source in config/pipetting-modes.js.`,
      });
    }
    assert.throws(() => biomekSettings(transferSettings("Bad", "Fastest")), {
      message: 'biomekSettings: "Fastest" isn\'t a pipetting mode for the destination in config/pipetting-modes.js.',
    });
    assert.throws(() => biomekSettings(mixStepSettings("T9")), {
      message: 'biomekSettings: "T9" isn\'t a type of mix in config/mixing.js.',
    });
  });

  test("biomekSettings refuses each of the three wrong combinations", () => {
    const name = modesAt("source")[0].name;
    const cases = [
      [{ sourceMode: name, destinationMode: null, mixType: null }, `sourceMode "${name}", destinationMode null and mixType null`],
      [{ sourceMode: name, destinationMode: name, mixType: "T3" }, `sourceMode "${name}", destinationMode "${name}" and mixType "T3"`],
      [{ sourceMode: null, destinationMode: null, mixType: null }, "sourceMode null, destinationMode null and mixType null"],
    ];
    for (const [names, shown] of cases) {
      assert.throws(() => biomekSettings({ ...names, sourceMix: null, destinationMix: null }), {
        message: `biomekSettings: a stage's settings have a mode at both ends (a transfer stage) or a type of mix (a mix step), but got ${shown}.`,
      });
    }
  });

  test("biomekSettings refuses a destination that mixes and can't", (context) => {
    const destination = modesAt("destination").find((mode) => mode.mixingTechnique === null);
    if (destination === undefined) {
      context.skip("config/ has no destination mode that can't mix");
      return;
    }
    assert.throws(() => biomekSettings(transferSettings(modesAt("source")[0], destination, null, A_MIX)), {
      message: `biomekSettings: the destination mixes, but ${destination.name} at the destination has no technique for mixing.`,
    });
  });

  test("canMix refuses a mix step's settings, an end that isn't one, and an unknown mode", () => {
    assert.throws(() => canMix(mixStepSettings(MIX_STEP_TYPES[0].name), "source"), {
      message: "canMix: a mix step's ends don't use modes; its type of mix says whether it mixes.",
    });
    const settings = transferSettings(modesAt("source")[0], modesAt("destination")[0]);
    assert.throws(() => canMix(settings, "middle"), {
      message: 'canMix: the end must be "source" or "destination", but got "middle".',
    });
    assert.throws(() => canMix({ ...settings, destinationMode: "Fastest" }, "destination"), {
      message: 'canMix: "Fastest" isn\'t a pipetting mode for the destination in config/pipetting-modes.js.',
    });
  });

  test('mixStepTypeUsesMix("T9") throws', () => {
    assert.throws(() => mixStepTypeUsesMix("T9"), {
      message: 'mixStepTypeUsesMix: "T9" isn\'t a type of mix in config/mixing.js.',
    });
  });

  test("destinationTouchesLiquid ignores an unknown source mode, and throws for an unknown destination mode", () => {
    for (const destination of modesAt("destination")) {
      assert.equal(destinationTouchesLiquid(transferSettings("Fastest", destination)), destination.touchesLiquid);
    }
    assert.throws(() => destinationTouchesLiquid(transferSettings(modesAt("source")[0], "Fastest")), {
      message: 'destinationTouchesLiquid: "Fastest" isn\'t a pipetting mode for the destination in config/pipetting-modes.js.',
    });
  });

  test("nothing given is changed", () => {
    const settings = transferSettings(modesAt("source")[0], modesAt("destination")[0], { ...A_MIX }, null);
    const copy = structuredClone(settings);
    biomekSettings(settings);
    canMix(settings, "source");
    destinationTouchesLiquid(settings);
    assert.deepEqual(settings, copy);
  });
});
