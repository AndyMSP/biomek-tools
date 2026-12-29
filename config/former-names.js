// former-names.js — the names older plans, copies and browser copies may hold, and what each became,
// so a rename is a change to config/ only: the new name in pipetting-modes.js or mixing.js, the old
// one added here (Andy, 2026-12-28, roadmap item 36, decision 6). Read by the transfer designer's
// old-settings module, which translates older builds' settings on the way in (old-settings.md); the
// transfer-designer module's tests check this file (transfer-designer.md, "Configuration"), since it
// describes modes and types. Data only (ADR 0009).

// GP_v1's technique and liquid type pairs, each with what it stands for: a pipetting mode, mixing or
// not, or a mix step's type of mix. These are the names config/pipetting-modes.js and
// config/mixing.js held from 2026-10-28 to 2026-12-15 (the general-purpose method GP_v1 was built with
// them on 2026-10-27, docs/domain/biomek.md). Fixed history: never edit this table. It records what
// old files hold, which never changes. A mode or type it names that is later renamed is found
// through FORMER_MODE_NAMES or FORMER_MIX_TYPE_NAMES below.
export const GP_V1_NAMES = Object.freeze(
  [
    { technique: "Operation", liquidType: "Slow", mode: "Slow", mixes: false },
    { technique: "Operation", liquidType: "Medium", mode: "Medium", mixes: false },
    { technique: "Operation", liquidType: "Fast", mode: "Fast", mixes: false },
    { technique: "OperationMix", liquidType: "Slow", mode: "Slow", mixes: true },
    { technique: "OperationMix", liquidType: "Medium", mode: "Medium", mixes: true },
    { technique: "OperationMix", liquidType: "Fast", mode: "Fast", mixes: true },
    { technique: "NonContact", liquidType: "Medium", mode: "Non-Contact", mixes: false },
    { technique: "MixOnly2", liquidType: "Medium", mixType: "Standard" },
  ].map((pair) => Object.freeze(pair)),
);

// Each technique name a version 15 plan file (or version 7 copy) may hold that Biomek no longer has,
// with the current technique it became. Transfer_Above_v1 is being deleted, so plans naming it open
// with Transfer_Above_v2 (Andy, 2026-12-16 and 2026-12-28, decision 5).
export const FORMER_TECHNIQUES = Object.freeze({ Transfer_Above_v1: "Transfer_Above_v2" });

// Each former name of a pipetting mode, with its current name. Empty: no mode has been renamed.
export const FORMER_MODE_NAMES = Object.freeze({});

// Each former name of a type of mix, with its current name. Empty: no type has been renamed.
export const FORMER_MIX_TYPE_NAMES = Object.freeze({});
