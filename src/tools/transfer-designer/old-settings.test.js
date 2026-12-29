// Unit tests for old-settings.js. Each test comes from the "Test cases" section of old-settings.md.
// Following CLAUDE.md, "Tests follow config/": expected names are read from config/ (GP_V1_NAMES for
// "gpV1"; for "gpV2" the old values are built from each mode's own properties), and modes are found
// by property. Only GP_v1's names are typed out, since they're fixed history.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { PIPETTING_MODES } from "../../../config/pipetting-modes.js";
import { MIX_STEP_TYPES, MIX_STEP_LIQUID_TYPE } from "../../../config/mixing.js";
import * as FORMER_NAMES from "../../../config/former-names.js";
import { toCurrentSettings, toCurrentSettingsWith, SETTINGS_FORMS } from "./old-settings.js";

// A mix to give an end.
const A_MIX = { share: 90, times: 3, speed: 400 };

// The five settings' names, in the stage list's order.
const FIVE = ["sourceMode", "destinationMode", "mixType", "sourceMix", "destinationMix"];

// The modes usable at `end`.
function modesAt(end) {
  return PIPETTING_MODES.filter((mode) => mode.ends.includes(end));
}

// The GP_V1_NAMES pair standing for mode `name` with `mixes`, or undefined.
function gpV1PairFor(name, mixes) {
  return FORMER_NAMES.GP_V1_NAMES.find((pair) => pair.mode === name && pair.mixes === mixes);
}

// "gpV1" settings with the given pairs at each end and mixes, e.g.
// gpV1Settings(["Operation", "Slow"], ["NonContact", "Medium"]).
function gpV1Settings(source, destination, sourceMix = null, destinationMix = null) {
  return {
    sourceTechnique: source[0],
    sourceLiquidType: source[1],
    destinationTechnique: destination[0],
    destinationLiquidType: destination[1],
    sourceMix,
    destinationMix,
  };
}

// "gpV2" settings, the eight of 2026-12-15, from each end's technique, liquid type and speed.
function gpV2Settings(source, destination, sourceMix = null, destinationMix = null) {
  return {
    sourceTechnique: source.technique,
    sourceLiquidType: source.liquidType,
    sourceAspirateSpeed: source.speed,
    destinationTechnique: destination.technique,
    destinationLiquidType: destination.liquidType,
    destinationDispenseSpeed: destination.speed,
    sourceMix,
    destinationMix,
  };
}

// One end's old "gpV2" values for `mode`, with its mixing technique when `mixes`.
function ownValues(mode, mixes) {
  return { technique: mixes ? mode.mixingTechnique : mode.technique, liquidType: mode.liquidType, speed: mode.speed };
}

// A transfer stage's current names.
function modes(source, destination) {
  return { sourceMode: source, destinationMode: destination, mixType: null };
}

describe("old-settings", () => {
  // --- "gpV1" ---

  test('"gpV1": each GP_V1_NAMES mode pair gives that mode at every end it suits, with matching mixes', () => {
    for (const pair of FORMER_NAMES.GP_V1_NAMES.filter((candidate) => Object.hasOwn(candidate, "mode"))) {
      const mix = pair.mixes ? A_MIX : null;
      const other = gpV1PairFor(modesAt("source")[0].name, false);
      const otherDestination = gpV1PairFor(modesAt("destination")[0].name, false);
      if (modesAt("source").some((mode) => mode.name === pair.mode)) {
        const result = toCurrentSettings(
          gpV1Settings([pair.technique, pair.liquidType], [otherDestination.technique, otherDestination.liquidType], mix),
          "gpV1",
        );
        assert.deepEqual(result, { ...modes(pair.mode, otherDestination.mode), sourceMix: mix, destinationMix: null });
      }
      if (modesAt("destination").some((mode) => mode.name === pair.mode)) {
        const result = toCurrentSettings(
          gpV1Settings([other.technique, other.liquidType], [pair.technique, pair.liquidType], null, mix),
          "gpV1",
        );
        assert.deepEqual(result, { ...modes(other.mode, pair.mode), sourceMix: null, destinationMix: mix });
      }
    }
  });

  test('"gpV1": the two ends are translated independently, and the MixOnly2 pair gives a mix step, mixes kept', () => {
    const result = toCurrentSettings(
      gpV1Settings(["OperationMix", "Slow"], ["NonContact", "Medium"], A_MIX),
      "gpV1",
    );
    assert.deepEqual(result, { ...modes("Slow", "Non-Contact"), sourceMix: A_MIX, destinationMix: null });
    const mixPair = FORMER_NAMES.GP_V1_NAMES.find((pair) => Object.hasOwn(pair, "mixType"));
    const ends = [mixPair.technique, mixPair.liquidType];
    assert.deepEqual(toCurrentSettings(gpV1Settings(ends, ends, null, A_MIX), "gpV1"), {
      sourceMode: null,
      destinationMode: null,
      mixType: mixPair.mixType,
      sourceMix: null,
      destinationMix: A_MIX,
    });
  });

  test('"gpV1": OperationMix with no mix, and Operation with a mix, match nothing', () => {
    assert.throws(() => toCurrentSettings(gpV1Settings(["OperationMix", "Medium"], ["Operation", "Medium"]), "gpV1"), {
      message: /^The source's settings from an older version \(technique "OperationMix", liquid type "Medium", not mixing\) match no pipetting mode for the source/,
    });
    assert.throws(
      () => toCurrentSettings(gpV1Settings(["Operation", "Medium"], ["Operation", "Medium"], A_MIX), "gpV1"),
      { message: /^The source's settings from an older version \(technique "Operation", liquid type "Medium", mixing\)/ },
    );
  });

  test('"gpV1": pairs not in the table, NonContact at the source, a technique that isn\'t text and a missing liquid type match nothing', () => {
    const medium = ["Operation", "Medium"];
    const sourceModes = modesAt("source").map((mode) => `"${mode.name}"`).join(", ");
    assert.throws(() => toCurrentSettings(gpV1Settings(["Aspirate_Slow", "Cells"], medium), "gpV1"), {
      message:
        `The source's settings from an older version (technique "Aspirate_Slow", liquid type "Cells", not mixing) ` +
        `match no pipetting mode for the source, so the plan can't be opened as it is. The modes for the source are ` +
        `${sourceModes}; a stage needing another would need it added to config/pipetting-modes.js.`,
    });
    for (const source of [["NonContact", "Medium"], ["Operation", "Fluids"], [5, "Medium"]]) {
      assert.throws(() => toCurrentSettings(gpV1Settings(source, medium), "gpV1"), {
        message: /^The source's settings from an older version/,
      });
    }
    const missingLiquidType = gpV1Settings(medium, medium);
    delete missingLiquidType.sourceLiquidType;
    assert.throws(() => toCurrentSettings(missingLiquidType, "gpV1"), {
      message: /\(technique "Operation", liquid type missing, not mixing\)/,
    });
  });

  test('"gpV1": MixOnly2 with Medium at the source only matches no type', () => {
    assert.throws(() => toCurrentSettings(gpV1Settings(["MixOnly2", "Medium"], ["Operation", "Medium"]), "gpV1"), {
      message:
        'The settings from an older version use "MixOnly2" with "Medium" at the source and "Operation" with "Medium" at the destination, which match no type of mix: a mix step uses one type at both ends.',
    });
  });

  test('"gpV1": exactly GP_v1\'s six settings give exactly the five, in order', () => {
    const result = toCurrentSettings(gpV1Settings(["Operation", "Fast"], ["Operation", "Fast"]), "gpV1");
    assert.deepEqual(Object.keys(result), FIVE);
  });

  // --- "gpV2" ---

  test('"gpV2": every source and destination mode, with and without mixes, built from their own values (#160\'s form)', () => {
    for (const source of modesAt("source")) {
      for (const destination of modesAt("destination")) {
        for (const sourceMixes of [false, true]) {
          for (const destinationMixes of [false, true]) {
            if ((sourceMixes && source.mixingTechnique === null) || (destinationMixes && destination.mixingTechnique === null)) {
              continue;
            }
            const settings = gpV2Settings(
              ownValues(source, sourceMixes),
              ownValues(destination, destinationMixes),
              sourceMixes ? A_MIX : null,
              destinationMixes ? A_MIX : null,
            );
            const result = toCurrentSettings(settings, "gpV2");
            assert.equal(result.sourceMode, source.name);
            assert.equal(result.destinationMode, destination.name);
            assert.equal(result.mixType, null);
          }
        }
      }
    }
  });

  test('"gpV2": before a paired destination, the pair at the source gives the source mode (#161\'s form)', (context) => {
    const paired = modesAt("destination").filter((mode) => mode.pairedSource !== null);
    if (paired.length === 0) {
      context.skip("config/ has no destination mode with a pairedSource");
      return;
    }
    for (const destination of paired) {
      for (const source of modesAt("source")) {
        const plain = { technique: destination.pairedSource, liquidType: source.liquidType, speed: source.speed };
        assert.equal(toCurrentSettings(gpV2Settings(plain, ownValues(destination, false)), "gpV2").sourceMode, source.name);
        if (destination.pairedMixingSource !== null) {
          const mixing = { ...plain, technique: destination.pairedMixingSource };
          const result = toCurrentSettings(gpV2Settings(mixing, ownValues(destination, false), A_MIX), "gpV2");
          assert.equal(result.sourceMode, source.name);
        }
      }
    }
  });

  test('"gpV2": a former technique (from FORMER_TECHNIQUES) opens as the mode whose technique, or pair, it became', () => {
    for (const [former, current] of Object.entries(FORMER_NAMES.FORMER_TECHNIQUES)) {
      const destination = modesAt("destination").find((mode) => mode.technique === current);
      if (destination !== undefined) {
        const source = modesAt("source")[0];
        const settings = gpV2Settings(ownValues(source, false), { ...ownValues(destination, false), technique: former });
        assert.equal(toCurrentSettings(settings, "gpV2").destinationMode, destination.name);
      }
      const pairing = modesAt("destination").find((mode) => mode.pairedSource === current);
      if (pairing !== undefined) {
        const source = modesAt("source")[0];
        const settings = gpV2Settings({ ...ownValues(source, false), technique: former }, ownValues(pairing, false));
        assert.equal(toCurrentSettings(settings, "gpV2").sourceMode, source.name);
      }
    }
  });

  test('"gpV2": a former technique is shown with its current name, after (was …)', () => {
    const [former, current] = Object.entries(FORMER_NAMES.FORMER_TECHNIQUES)[0];
    const destination = modesAt("destination").find((mode) => mode.technique === current);
    const source = modesAt("source")[0];
    const settings = gpV2Settings(ownValues(source, false), { ...ownValues(destination, false), technique: former, speed: 9999 });
    assert.throws(() => toCurrentSettings(settings, "gpV2"), {
      message: new RegExp(`^The destination's settings from an older version \\(technique "${current}" \\(was "${former}"\\), liquid type "${destination.liquidType}", dispense speed 9999 µL/s, not mixing\\)`),
    });
  });

  test('"gpV2": a speed no mode has, a null speed, a liquid type no mode has, and a mixing technique with no mix match nothing', () => {
    const source = modesAt("source").find((mode) => mode.mixingTechnique !== null);
    const destination = modesAt("destination")[0];
    const largest = Math.max(...modesAt("source").map((mode) => mode.speed));
    const cases = [
      { ...ownValues(source, false), speed: largest + 1 },
      { ...ownValues(source, false), speed: null },
      { ...ownValues(source, false), liquidType: "No_such_liquid" },
      ownValues(source, true),
    ];
    for (const values of cases) {
      assert.throws(() => toCurrentSettings(gpV2Settings(values, ownValues(destination, false)), "gpV2"), {
        message: /^The source's settings from an older version/,
      });
    }
    assert.throws(
      () => toCurrentSettings(gpV2Settings({ ...ownValues(source, false), speed: largest + 1 }, ownValues(destination, false)), "gpV2"),
      { message: new RegExp(`aspirate speed ${largest + 1} µL/s, not mixing\\)`) },
    );
  });

  test('"gpV2": mix steps: each type\'s technique gives that type; a type without a mix loses its mixes; Standard keeps its mix', () => {
    for (const type of MIX_STEP_TYPES) {
      const end = { technique: type.technique, liquidType: MIX_STEP_LIQUID_TYPE, speed: null };
      const result = toCurrentSettings(gpV2Settings(end, end, null, A_MIX), "gpV2");
      assert.equal(result.mixType, type.name);
      assert.equal(result.sourceMode, null);
      assert.equal(result.destinationMode, null);
      assert.equal(result.sourceMix, null);
      assert.deepEqual(result.destinationMix, type.usesMix ? A_MIX : null);
    }
  });

  test('"gpV2": two types\' techniques, or a type\'s with a mode\'s, match no type', () => {
    const [first, second] = MIX_STEP_TYPES;
    // One end's old values for a mix step of `type`.
    const end = (type) => ({ technique: type.technique, liquidType: MIX_STEP_LIQUID_TYPE, speed: null });
    assert.throws(() => toCurrentSettings(gpV2Settings(end(first), end(second)), "gpV2"), {
      message: `The settings from an older version use "${first.technique}" at the source and "${second.technique}" at the destination, which match no type of mix: a mix step uses one type at both ends.`,
    });
    assert.throws(() => toCurrentSettings(gpV2Settings(end(first), ownValues(modesAt("destination")[0], false)), "gpV2"), {
      message: /which match no type of mix/,
    });
  });

  test('"gpV2": exactly the eight settings of 2026-12-15 give exactly the five, in order', () => {
    const mode = modesAt("source").find((candidate) => candidate.ends.includes("destination"));
    assert.deepEqual(Object.keys(toCurrentSettings(gpV2Settings(ownValues(mode, false), ownValues(mode, false)), "gpV2")), FIVE);
  });

  // --- "current" ---

  test('"current": settings already current come back equal, with nothing changed', () => {
    const settings = { ...modes(modesAt("source")[0].name, modesAt("destination")[0].name), sourceMix: A_MIX, destinationMix: null };
    assert.deepEqual(toCurrentSettings(settings, "current"), settings);
  });

  test('"current": own keys only: "toString", "__proto__" and "constructor" aren\'t former names', () => {
    const settings = { sourceMode: "toString", destinationMode: "__proto__", mixType: "constructor", sourceMix: null, destinationMix: null };
    const testNames = { ...FORMER_NAMES, FORMER_MODE_NAMES: { Old_mode: "Slow" }, FORMER_MIX_TYPE_NAMES: { Old_type: "T1" } };
    assert.deepEqual(toCurrentSettings(settings, "current"), settings);
    assert.deepEqual(toCurrentSettingsWith(settings, "current", testNames), settings);
    const source = modesAt("source")[0];
    const gpV2 = gpV2Settings({ ...ownValues(source, false), technique: "toString" }, ownValues(modesAt("destination")[0], false));
    assert.throws(() => toCurrentSettings(gpV2, "gpV2"), { message: /technique "toString"/ });
  });

  test('"current": an own __proto__ property is kept as an own property, with a name replaced and without', () => {
    const modeName = modesAt("source")[0].name;
    const text = `{"sourceMode":"Old_mode","destinationMode":"${modesAt("destination")[0].name}","mixType":null,"sourceMix":null,"destinationMix":null,"__proto__":{}}`;
    const testNames = { ...FORMER_NAMES, FORMER_MODE_NAMES: { Old_mode: modeName } };
    const replaced = toCurrentSettingsWith(JSON.parse(text), "current", testNames);
    assert.equal(replaced.sourceMode, modeName);
    assert.deepEqual(Object.keys(replaced), [...FIVE, "__proto__"]);
    assert.equal(Object.getPrototypeOf(replaced), Object.prototype);
    const unchanged = toCurrentSettings(JSON.parse(text), "current");
    assert.deepEqual(Object.keys(unchanged), [...FIVE, "__proto__"]);
    assert.equal(Object.getPrototypeOf(unchanged), Object.prototype);
  });

  test("former mode and type names are replaced (with a test map), and a renamed GP_V1_NAMES mode gives its current name", () => {
    const modeName = modesAt("source")[0].name;
    const typeName = MIX_STEP_TYPES[0].name;
    const testNames = {
      ...FORMER_NAMES,
      FORMER_MODE_NAMES: { Old_mode: modeName },
      FORMER_MIX_TYPE_NAMES: { Old_type: typeName },
    };
    const transfer = { ...modes("Old_mode", "Old_mode"), sourceMix: null, destinationMix: null };
    assert.deepEqual(toCurrentSettingsWith(transfer, "current", testNames), { ...transfer, sourceMode: modeName, destinationMode: modeName });
    const mixStep = { sourceMode: null, destinationMode: null, mixType: "Old_type", sourceMix: null, destinationMix: null };
    assert.equal(toCurrentSettingsWith(mixStep, "current", testNames).mixType, typeName);
    const renamedTable = {
      ...testNames,
      GP_V1_NAMES: [{ technique: "Operation", liquidType: "Old", mode: "Old_mode", mixes: false }],
    };
    const both = modesAt("source").find((mode) => mode.name === modeName && mode.ends.includes("destination"));
    if (both !== undefined) {
      const result = toCurrentSettingsWith(gpV1Settings(["Operation", "Old"], ["Operation", "Old"]), "gpV1", renamedTable);
      assert.equal(result.sourceMode, modeName);
    }
  });

  // --- Everything else is kept ---

  test("settings that aren't an object come back as the same value, in every form", () => {
    for (const form of SETTINGS_FORMS) {
      for (const value of [null, 5, "x"]) {
        assert.equal(toCurrentSettings(value, form), value);
      }
      const list = [];
      assert.equal(toCurrentSettings(list, form), list);
    }
  });

  test('"gpV1": an extra probes is kept after the five; a missing sourceMix stays missing; __proto__ stays an own property; speeds are kept as extras', () => {
    const base = gpV1Settings(["Operation", "Medium"], ["Operation", "Medium"]);
    const withProbes = toCurrentSettings({ ...base, probes: [1, 2] }, "gpV1");
    assert.deepEqual(Object.keys(withProbes), [...FIVE, "probes"]);
    const noSourceMix = { ...base };
    delete noSourceMix.sourceMix;
    const withoutMix = toCurrentSettings(noSourceMix, "gpV1");
    assert.equal(Object.hasOwn(withoutMix, "sourceMix"), false);
    const proto = toCurrentSettings(JSON.parse(JSON.stringify(base).replace(/}$/, ',"__proto__":{}}')), "gpV1");
    assert.deepEqual(Object.keys(proto), [...FIVE, "__proto__"]);
    assert.equal(Object.getPrototypeOf(proto), Object.prototype);
    const withSpeed = toCurrentSettings({ ...base, sourceAspirateSpeed: 150 }, "gpV1");
    assert.deepEqual(Object.keys(withSpeed), [...FIVE, "sourceAspirateSpeed"]);
  });

  test("the given settings and their mixes are unchanged after every call", () => {
    const given = [
      [gpV1Settings(["OperationMix", "Slow"], ["NonContact", "Medium"], { ...A_MIX }), "gpV1"],
      [gpV2Settings(ownValues(modesAt("source")[0], false), ownValues(modesAt("destination")[0], false)), "gpV2"],
      [{ ...modes(modesAt("source")[0].name, modesAt("destination")[0].name), sourceMix: { ...A_MIX }, destinationMix: null }, "current"],
    ];
    for (const [settings, form] of given) {
      const copy = structuredClone(settings);
      toCurrentSettings(settings, form);
      assert.deepEqual(settings, copy);
    }
  });

  // --- Errors ---

  test("both ends matching nothing report the destination", () => {
    assert.throws(() => toCurrentSettings(gpV1Settings(["Bad", "Bad"], ["Bad", "Bad"]), "gpV1"), {
      message: /^The destination's settings from an older version \(technique "Bad", liquid type "Bad", not mixing\) match no pipetting mode for the destination/,
    });
  });

  test('a form "v15", undefined or 5 throws the form message', () => {
    for (const [form, shown] of [["v15", '"v15"'], [undefined, "undefined"], [5, "5"]]) {
      assert.throws(() => toCurrentSettings({}, form), {
        message: `The form of the settings must be one of "gpV1", "gpV2", "current", but got ${shown}.`,
      });
    }
  });

  test("SETTINGS_FORMS is the three forms, frozen", () => {
    assert.deepEqual(SETTINGS_FORMS, ["gpV1", "gpV2", "current"]);
    assert.ok(Object.isFrozen(SETTINGS_FORMS));
  });
});
