// mixing.js — how a stage mixes when mixing is switched on, how a mix step mixes, when a mix counts
// as short, the smallest mix that runs, and how close the volumes in one mixing box mix step must be.
//
// A tool offers mixing only as on or off (Andy, 2026-10-29), so switching it on gives an end
// DEFAULT_MIX (transfer-designer.md, "Mixing"). A mix step (docs/glossary.md) is a stage that only
// mixes: it has a type of mix, one of MIX_STEP_TYPES, whose technique it uses at both ends with
// MIX_STEP_LIQUID_TYPE, and each well it mixes is a transfer from the well into itself of
// MIX_STEP_VOLUME (transfer-designer.md, "Mix steps"). A new mix step with none to copy, and a
// mixing box whose draft names no type, are of DEFAULT_MIX_STEP_TYPE. A mix is short when it stirs less
// than SHORT_MIX_SHARE percent of what a well holds (mix-volumes.md, "How much of each well is
// mixed"); a short mix is a warning, not a problem. A mix volume under MIN_MIX_VOLUME is a mix
// problem (mix-volumes.md, "How much of each well is mixed"). A mixing box (docs/glossary.md) puts
// wells in one mix step only if they hold about the same volume, within MIX_VOLUME_TOLERANCE
// (transfer-designer.md, "About the same volume"), since a mix step mixes every well with one
// volume, worked out from its emptiest well. Data only (ADR 0009).
// Which tests check which value:
// - DEFAULT_MIX, MIX_STEP_TYPES, MIX_STEP_LIQUID_TYPE, DEFAULT_MIX_STEP_TYPE, MIX_STEP_VOLUME and
//   MIX_VOLUME_TOLERANCE: the transfer-designer module's tests (transfer-designer.md, "Configuration");
// - SHORT_MIX_SHARE and MIN_MIX_VOLUME: the mix-volumes module's tests (mix-volumes.md,
//   "Configuration").

// The mix an end gets when mixing is switched on: 90% of the well, 3 times, at 400 µL/s
// (Andy, 2026-10-29). It must be a mix the stage list accepts (stage-list.md).
export const DEFAULT_MIX = { share: 90, times: 3, speed: 400 };

// The technique and liquid type of a mix step, at both ends: Mix_Only_v1, GP_v2's technique that only
// mixes, at the dispense end (ADR 0007, "Mixing"; formerly MixOnly2 with Medium, renamed in the GP_v2
// Biomek project, Andy, 2026-12-15). Its liquid type doesn't matter, since every mix speed comes from
// the worklist and its other speeds are fixed in the technique (Andy, 2026-10-29 and 2026-12-15), so
// a mix step gives no aspirate or dispense speed. Both are names, exactly as in Biomek Software;
// the liquid type follows Biomek's rule (letters, digits and underscores, starting with a letter;
// B56358AF, 9-4); and the technique is none of the pipetting modes' techniques or mixing techniques
// (config/pipetting-modes.js), so a mix step is never read as a mode.
export const MIX_STEP_MODE = { technique: "Mix_Only_v1", liquidType: "Fluids" };

// The types of mix a mix step can have, in the order a menu lists them (Andy, 2026-12-17 and
// 2026-12-28, roadmap item 36, decision 7d; docs/domain/biomek.md). For each type:
// - name: what a menu shows and a mix step stores (stage-list.md, mixType);
// - technique: the Biomek technique at both ends of its rows, exactly as in Biomek Software;
// - usesMix: whether it reads the destination mix from the worklist. Standard (Mix_Only_v1) does;
//   T1 to T5 mix as set in Biomek and read no worklist variables, so a mix step of a T type has no
//   mixes and its rows leave the mix columns empty.
// Names and techniques are unique among the types, and no type's technique is any pipetting mode's
// technique, mixing technique or pair (config/pipetting-modes.js), so a mix step's row is never read
// as a transfer stage's, and a stage saved by an older build can be told apart (old-settings.md).
export const MIX_STEP_TYPES = [
  { name: "Standard", technique: "Mix_Only_v1", usesMix: true },
  { name: "T1", technique: "T1", usesMix: false },
  { name: "T2", technique: "T2", usesMix: false },
  { name: "T3", technique: "T3", usesMix: false },
  { name: "T4", technique: "T4", usesMix: false },
  { name: "T5", technique: "T5", usesMix: false },
];

// The liquid type of every mix step's rows, at both ends. It doesn't matter, since each type's
// technique has fixed speeds and Standard's mix speed comes from the worklist (Andy, 2026-10-29 and
// 2026-12-15). It follows Biomek's rule (letters, digits and underscores, starting with a letter;
// B56358AF, 9-4).
export const MIX_STEP_LIQUID_TYPE = "Fluids";

// The type of a new mix step with none to copy, and of a mixing box whose draft gives none. It must
// be a type whose usesMix is true, so a new mix step mixes with DEFAULT_MIX.
export const DEFAULT_MIX_STEP_TYPE = "Standard";

// A mixed well's transfer volume, in µL: each well a mix step mixes is a transfer from the well into
// itself of this volume, since a worklist row needs a transfer to mix at. A placeholder: 1 (Andy,
// 2026-10-30); whether the volume matters is to be checked at the Biomek (ADR 0007, "Mixing").
// A number above 0.
export const MIX_STEP_VOLUME = 1;

// The mixed share, in percent, below which a mix is short: 40 (Andy, 2026-10-29). A number above 0
// and at most 100.
export const SHORT_MIX_SHARE = 40;

// The smallest mix volume allowed, in µL: 1 (Andy, 2026-10-30, rather than 1.1, for a round limit;
// how the Biomek handles 1 µL is to be checked at the instrument). Mix volumes needn't be accurate,
// only possible. A number above 0.
export const MIN_MIX_VOLUME = 1;

// How far apart the volumes of the wells in one mixing box mix step may be, in percent of the
// smallest: the largest may be at most this much above the smallest, judged on the whole mix step
// (Andy, 2026-11-11, decision A; transfer-designer.md, "About the same volume"). 10 (Andy,
// 2026-11-11). A number above 0 and below 100, so a well holding twice another's volume is always
// out of tolerance with it.
export const MIX_VOLUME_TOLERANCE = 10;
