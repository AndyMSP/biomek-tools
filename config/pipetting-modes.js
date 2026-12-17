// pipetting-modes.js — the pipetting modes the transfer designer offers, each standing for one
// Biomek technique, one liquid type and one speed (docs/glossary.md, "Pipetting mode").
//
// For each mode:
// - name: what the page's menus show, e.g. "Slow";
// - technique: exactly as in Biomek Software, or Biomek refuses the method ("Unable to find
//   technique", docs/domain/biomek.md); used when that end doesn't mix;
// - mixingTechnique: the technique used when that end mixes, exactly as in Biomek Software, or null
//   if the mode can't mix (transfer-designer.md, "Mixing"). Its liquid type is the same either way;
// - liquidType: exactly as in Biomek Software. Liquid type names may contain only letters, digits
//   and underscores, and must start with a letter (B56358AF, 9-4);
// - speed: the mode's speed in µL/s, a number above 0: the aspirate speed when the mode is used at
//   the sources, the dispense speed at the destinations (added 2026-12-15, ADR 0026). In GP_v2 the
//   lab's techniques read their speeds from the stage worklist (=SrcAspSpeed, =DestDispSpeed) and
//   every mode uses the one liquid type Fluids, so Slow, Medium and Fast differ only in speed;
// - ends: where the mode can be used, "source" (aspirating), "destination" (dispensing) or both;
// - touchesLiquid: true if pipetting in this mode touches the liquid in the well, false if not
//   (ADR 0021). The possible-contamination module reads it: a destination whose dispense doesn't
//   touch the liquid passes nothing on to the tips. A mode usable at the source must be true (a tip
//   draws from inside the liquid), and a mode that's false can't mix (mixingTechnique null), since
//   mixing touches the liquid. Non-Contact's false was verified on the instrument (Andy,
//   2026-11-08; docs/domain/biomek.md); the other modes' true is assumed ("Not yet known").
// DEFAULT_PIPETTING_MODE is the mode a new plan's stage uses at both ends; it must be usable at both.
// The menus list the modes in this order. Data only (ADR 0009). The transfer-designer module's tests
// check this file (transfer-designer.md, "Configuration").
//
// The lab's modes (Andy, 2026-10-27), with the names of the GP_v2 Biomek project (Andy, 2026-12-15;
// docs/domain/biomek.md, "Techniques and liquid types in GP_v2"). The technique names are written
// only here and in config/mixing.js, so a new version of a technique (_v2) is a change to config/
// alone. The speeds keep what GP_v1's liquid types Slow, Medium and Fast gave (Non-Contact used
// Medium's). Plans saved with GP_v1's names are translated when opened (transfer-designer.md, "Plans
// made for GP_v1"). Techniques aren't checked against tip types yet: choose one that suits the
// stage's tips (roadmap, "Technical debt").
// Slow, Medium and Fast mix with Transfer_Submerged_Mix_v1; Transfer_Above_v2 (Non-Contact) can't
// mix: it dispenses without touching the liquid (docs/domain/biomek.md, "Mixing").
// Transfer_Above_v2 replaced Transfer_Above_v1 on 2026-12-16 (Andy): it removes the pause between
// dispense and blowout, and must be used at both ends of a row (PAIRED_SOURCE_TECHNIQUES, below).

export const PIPETTING_MODES = [
  {
    name: "Slow",
    technique: "Transfer_Submerged_v1",
    mixingTechnique: "Transfer_Submerged_Mix_v1",
    liquidType: "Fluids",
    speed: 50,
    ends: ["source", "destination"],
    touchesLiquid: true,
  },
  {
    name: "Medium",
    technique: "Transfer_Submerged_v1",
    mixingTechnique: "Transfer_Submerged_Mix_v1",
    liquidType: "Fluids",
    speed: 150,
    ends: ["source", "destination"],
    touchesLiquid: true,
  },
  {
    name: "Fast",
    technique: "Transfer_Submerged_v1",
    mixingTechnique: "Transfer_Submerged_Mix_v1",
    liquidType: "Fluids",
    speed: 250,
    ends: ["source", "destination"],
    touchesLiquid: true,
  },
  // For dispensing only (docs/glossary.md, "Pipetting mode"); it can't mix.
  {
    name: "Non-Contact",
    technique: "Transfer_Above_v2",
    mixingTechnique: null,
    liquidType: "Fluids",
    speed: 150,
    ends: ["destination"],
    touchesLiquid: false,
  },
];

export const DEFAULT_PIPETTING_MODE = "Medium";

// QUICK CHANGE (Andy, 2026-12-16; roadmap, "Technical debt"): destination techniques that Biomek
// requires at the source of the same row too. When a stage's destination technique is a key here,
// the file writer writes, as the row's SrcTechnique, the value's `technique` when the stage's source
// doesn't mix and its `mixingTechnique` when it does, whatever the stage's own source technique; a
// `mixingTechnique` of null refuses a mixing source (file-writer.md, "Paired techniques"). The
// source still gives the row its speed (SrcAspSpeed) and its mix (SrcMix…). Andy, 2026-12-17:
// Temp_Transfer_Above_Mix_v2 aspirates as Transfer_Above_v2 does and mixes first, reading
// =SrcMixVolume, =SrcMixTimes and =SrcMixSpeed; the destination stays Transfer_Above_v2.
export const PAIRED_SOURCE_TECHNIQUES = {
  Transfer_Above_v2: { technique: "Transfer_Above_v2", mixingTechnique: "Temp_Transfer_Above_Mix_v2" },
};

// QUICK CHANGE (Andy, 2026-12-16): techniques renamed in Biomek, the old name deleted there. Opening
// a plan, at any format version, replaces an old name at either end with the new one
// (plan-file.md, "Former technique names"), so plans saved before the rename write names Biomek has.
export const FORMER_TECHNIQUES = { Transfer_Above_v1: "Transfer_Above_v2" };
