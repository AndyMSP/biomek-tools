// mixing.js — how a stage mixes when mixing is switched on, how a mix step mixes, when a mix counts
// as short, the smallest mix that runs, and how close the volumes in one mixing box mix step must be.
//
// A tool offers mixing only as on or off (Andy, 2026-10-29), so switching it on gives an end
// DEFAULT_MIX (transfer-designer.md, "Mixing"). A mix step (docs/glossary.md) is a stage that only
// mixes: it uses MIX_STEP_MODE at both ends, and each well it mixes is a transfer from the well into
// itself of MIX_STEP_VOLUME (transfer-designer.md, "Mix steps"). A mix is short when it stirs less
// than SHORT_MIX_SHARE percent of what a well holds (mix-volumes.md, "How much of each well is
// mixed"); a short mix is a warning, not a problem. A mix volume under MIN_MIX_VOLUME is a mix
// problem (mix-volumes.md, "How much of each well is mixed"). A mixing box (docs/glossary.md) puts
// wells in one mix step only if they hold about the same volume, within MIX_VOLUME_TOLERANCE
// (transfer-designer.md, "About the same volume"), since a mix step mixes every well with one
// volume, worked out from its emptiest well. Data only (ADR 0009).
// Which tests check which value:
// - DEFAULT_MIX, MIX_STEP_MODE, MIX_STEP_VOLUME and MIX_VOLUME_TOLERANCE: the transfer-designer
//   module's tests (transfer-designer.md, "Configuration");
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

// QUICK CHANGE (Andy, 2026-12-17; roadmap, "Technical debt"): the types of mix a mix step can be,
// in the order the page's menus list them. Each writes its technique at both ends of the mix step's
// row, with MIX_STEP_MODE's liquid type. "Standard" is MIX_STEP_MODE's technique, the mix described
// above. T1 to T5 are Biomek techniques that aspirate and dispense with values fixed in the technique
// and read no worklist variables (Andy, 2026-12-17), so a T row's mix columns are written as for
// Standard but not read. Names exactly as in Biomek Software; no technique twice, and none a
// pipetting mode's technique or mixing technique.
export const MIX_STEP_TYPES = [
  { name: "Standard", technique: MIX_STEP_MODE.technique },
  { name: "T1", technique: "T1" },
  { name: "T2", technique: "T2" },
  { name: "T3", technique: "T3" },
  { name: "T4", technique: "T4" },
  { name: "T5", technique: "T5" },
];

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
