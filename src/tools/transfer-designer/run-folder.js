// run-folder.js — works out everything a run's folder holds for a transfer designer plan: the files
// the Biomek reads and, in its Records folder, the files for people (ADR 0020), so every tool that
// builds its plans with the transfer designer's logic writes the same folder for the same plan.
//
// It makes none of the files' contents itself: it decides which files there are, what they're
// called, where they go and in what order, and refuses a plan with a part that's out of date. The
// contents come from the file writer, the labware sheet, the plan file and the well maps. It sits
// beside those that read the transfer designer's plan, rather than in the file writer or src/shared/,
// so that no two modules import each other and no shared module depends on a tool.
//
// It never reads the clock and saves nothing: the caller gives the moment and saves the files.
// Specification: run-folder.md.

import { RECORDS_FOLDER, PLAN_FILE_SUFFIX } from "../../../config/records.js";
import { writeRunFiles } from "../../shared/file-writer/file-writer.js";
import { labwareSheet } from "./labware-sheet.js";
import { planToText } from "./plan-file.js";
import { wellMaps } from "./well-maps.js";
import {
  columnBoxes,
  isRandomizationOutOfDate,
  isTransferTableOutOfDate,
  isMixingBoxOutOfDate,
  stageNamedInText,
} from "./transfer-designer.js";

// The kinds of box in the column that can be out of date, by columnBoxes' name for each: what a
// message calls it, and the transfer designer's check. An ordinary tip group can't be.
const CHECKED_KINDS = {
  randomization: { words: "A randomization", isOutOfDate: isRandomizationOutOfDate },
  transferTable: { words: "A transfer table", isOutOfDate: isTransferTableOutOfDate },
  mixingBox: { words: "A mixing box", isOutOfDate: isMixingBoxOutOfDate },
};

// Everything the folder of a run of `plan` holds: { folderName, files, records, entries }, `files`
// the Biomek's and `records` the files for people, each { name, text }, and `entries` all of them
// named with their paths, as zipFiles and writeIntoFolder take them. `timestamp` is the moment the
// files are made (a Date) and `savedBy` names the tool and its version in the plan file. New each
// time; the plan isn't changed. Throws, in this order, if a part of the plan is out of date, or as
// writeRunFiles does, or if `savedBy` isn't a name.
// e.g. runFolder(plan, new Date(), "transfer designer v0.2.0") →
//      { folderName: "2026-11-08_134118_Exp36", files: [{ name: "Setup.csv", text: "…" }, …],
//        records: [{ name: "Labware sheet.pdf", text: "…" }, …],
//        entries: [{ name: "2026-11-08_134118_Exp36/Setup.csv", text: "…" }, …] }
export function runFolder(plan, timestamp, savedBy) {
  // First, since the file writer reads only the stages these parts made, so it can't tell, and a
  // well map is right only when its randomization's stages match its sources.
  checkNothingOutOfDate(plan);
  const { folderName, files } = writeRunFiles(plan, timestamp);
  // The run's fixed files first, then the list that varies with the plan.
  const records = [
    labwareSheet(plan, folderName, timestamp),
    planFileFor(plan, folderName, savedBy),
    ...wellMaps(plan),
  ];
  const entries = [
    ...entriesIn(folderName, files),
    ...entriesIn(`${folderName}/${RECORDS_FOLDER}`, records),
  ];
  return { folderName, files, records, entries };
}

// Throws if a randomization, transfer table or mixing box of `plan` is out of date, naming the first
// in the column's order by its first stage, e.g. 'A transfer table (at stage 3, “Media”) is out of
// date: open it and press Update.'
function checkNothingOutOfDate(plan) {
  const box = columnBoxes(plan).find((candidate) => isBoxOutOfDate(plan, candidate));
  if (box === undefined) {
    return;
  }
  // A box out of date always has stages: a randomization that hasn't run is never out of date.
  const firstStage = box.tipGroups[0].stages[0];
  throw new Error(
    `${CHECKED_KINDS[box.kind].words} (at ${stageNamedInText(plan, firstStage)}) is out of date: ` +
      "open it and press Update.",
  );
}

// True if `box`, one of columnBoxes(plan), is a randomization, transfer table or mixing box that's
// out of date; false for an ordinary tip group.
function isBoxOutOfDate(plan, box) {
  return Object.hasOwn(CHECKED_KINDS, box.kind) && CHECKED_KINDS[box.kind].isOutOfDate(plan, box.id);
}

// The plan file for the Records folder, { name, text }: its text is what planToText gives, so opening
// it gives the plan back, and its name starts with the run's folder name, so a copy taken out of the
// folder still says which run it was, e.g. "2026-11-08_134118_Exp36 plan.json".
function planFileFor(plan, folderName, savedBy) {
  return { name: `${folderName}${PLAN_FILE_SUFFIX}`, text: planToText(plan, savedBy) };
}

// `files` as entries inside the folder at `path`, in order, each { name, text } named with its path,
// e.g. entriesIn("Run1/Records", [{ name: "Labware sheet.pdf", text }]) →
// [{ name: "Run1/Records/Labware sheet.pdf", text }].
function entriesIn(path, files) {
  return files.map((file) => ({ name: `${path}/${file.name}`, text: file.text }));
}
