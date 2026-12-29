// pipetting-modes.js — the pipetting modes the transfer designer offers, each standing for one
// Biomek technique, one liquid type and one speed (docs/glossary.md, "Pipetting mode").
//
// A stage stores each end's mode by name (stage-list.md; option C, 2026-12-28, ADR 0026), never these
// values: the technique, liquid type and speed each end uses are worked out from this file when
// they're needed (src/shared/biomek-settings), so a change here changes every plan that uses the
// mode. To change what a mode does while old plans keep the old behavior, make a new mode with a new
// name; renaming a mode needs its old name in config/former-names.js.
//
// For each mode:
// - name: what the page's menus show, e.g. "Slow";
// - technique: exactly as in Biomek Software, or Biomek refuses the method ("Unable to find
//   technique", docs/domain/biomek.md); used when that end doesn't mix;
// - mixingTechnique: the technique used when that end mixes, exactly as in Biomek Software, or null
//   if the mode can't mix (transfer-designer.md, "Mixing"). Its liquid type is the same either way;
// - pairedSource and pairedMixingSource: the techniques a row dispensing in this mode must use at the
//   source, without and with a source mix, or null for no pair (added 2026-12-28, roadmap item 36,
//   decision 7a). The source keeps its own mode's liquid type and speed. Only a mode usable only at
//   the destination may have a pair; pairedMixingSource is null whenever pairedSource is (and may be
//   null on its own, if the pair can't mix); neither may be a technique or mixing technique of a mode
//   usable at the source;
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
// Medium's). Plans saved by older builds are translated when opened (transfer-designer.md,
// "Settings saved by older builds"; old-settings.md). Techniques aren't checked against tip types
// yet: choose one that suits the stage's tips (roadmap, "Technical debt").
// Slow, Medium and Fast mix with Transfer_Submerged_Mix_v1; Transfer_Above_v2 (Non-Contact) can't
// mix: it dispenses without touching the liquid (docs/domain/biomek.md, "Mixing"). Non-Contact's
// pair is why a Non-Contact row says Transfer_Above_v2 at both ends: the technique must be used at
// both ends of a row, or Temp_Transfer_Above_Mix_v2 at the source when the source mixes (it reads
// the source mix from the worklist; Andy, 2026-12-16 and 2026-12-28; docs/domain/biomek.md).
// Transfer_Above_v1, Non-Contact's technique until 2026-12-28, is being deleted; its former name is
// in config/former-names.js.

export const PIPETTING_MODES = [
  {
    name: "Slow",
    technique: "Transfer_Submerged_v1",
    mixingTechnique: "Transfer_Submerged_Mix_v1",
    pairedSource: null,
    pairedMixingSource: null,
    liquidType: "Fluids",
    speed: 50,
    ends: ["source", "destination"],
    touchesLiquid: true,
  },
  {
    name: "Medium",
    technique: "Transfer_Submerged_v1",
    mixingTechnique: "Transfer_Submerged_Mix_v1",
    pairedSource: null,
    pairedMixingSource: null,
    liquidType: "Fluids",
    speed: 150,
    ends: ["source", "destination"],
    touchesLiquid: true,
  },
  {
    name: "Fast",
    technique: "Transfer_Submerged_v1",
    mixingTechnique: "Transfer_Submerged_Mix_v1",
    pairedSource: null,
    pairedMixingSource: null,
    liquidType: "Fluids",
    speed: 250,
    ends: ["source", "destination"],
    touchesLiquid: true,
  },
  // For dispensing only (docs/glossary.md, "Pipetting mode"); it can't mix, and pairs the source.
  {
    name: "Non-Contact",
    technique: "Transfer_Above_v2",
    mixingTechnique: null,
    pairedSource: "Transfer_Above_v2",
    pairedMixingSource: "Temp_Transfer_Above_Mix_v2",
    liquidType: "Fluids",
    speed: 150,
    ends: ["destination"],
    touchesLiquid: false,
  },
];

export const DEFAULT_PIPETTING_MODE = "Medium";
