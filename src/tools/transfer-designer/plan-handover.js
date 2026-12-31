// plan-handover.js — how another app hands a plan to the Transfer Designer tab it opened (ADR 0028):
// the mark in the address, the two messages, which messages count, and who sent one.
//
// The app opens the Transfer Designer with RECEIVE_PLAN_MARK at the end of its address; the Transfer
// Designer sends readyMessage() to the page that opened it; the app answers with planMessage(…),
// which the Transfer Designer reads with readPlanMessage. The mark and the messages are a contract
// with another app: changing them means changing both, so they aren't in config/. This module holds
// no page code, and doesn't check that the text is a plan: the caller gives it to planFromText.
// Specification: plan-handover.md.

import { describeValue } from "../../shared/error-messages/error-messages.js";
import { checkName, isObject } from "../../shared/input-checks/input-checks.js";

// What the Transfer Designer's address ends in when it's opened to receive a plan.
export const RECEIVE_PLAN_MARK = "#receive-plan";

// The type of the message saying the Transfer Designer is ready for a plan.
export const READY_TYPE = "biomek-tools transfer designer: ready for a plan";

// The type of the message carrying a plan.
export const PLAN_TYPE = "biomek-tools transfer designer: plan";

// The message the Transfer Designer sends to the page that opened it, once it can take a plan.
export function readyMessage() {
  return { type: READY_TYPE };
}

// The message that hands over a plan: `name` is what the user knows the plan by, and `text` a plan
// file's text (planToText), e.g. planMessage("Passage 12", text) → { type: PLAN_TYPE, name, text }.
// Throws if the name isn't a name or the text isn't text.
export function planMessage(name, text) {
  checkNameAndText(name, text);
  return { type: PLAN_TYPE, name, text };
}

// What a plan message holds: { sender, isKnown, name, text }. `origin` is where the browser says the
// message came from, and `senders` the known senders (PLAN_SENDERS' form): `isKnown` is true if one of
// them has exactly that origin, and `sender` is then its name, otherwise the origin (unknownSenderName).
// Only the browser's word is used for who sent it, never the message's. Returns null if `data` isn't a
// plan message, since browser extensions and developer tools send messages of their own. Throws if a
// plan message has a bad name or text, e.g.
//   readPlanMessage(planMessage("Passage 12", text), "http://localhost:3000", PLAN_SENDERS)
//     → { sender: "Passager", isKnown: true, name: "Passage 12", text }
export function readPlanMessage(data, origin, senders) {
  if (!isObject(data) || data.type !== PLAN_TYPE) {
    return null;
  }
  const { name, text } = data;
  checkNameAndText(name, text);
  const known = senders.find((candidate) => candidate.origin === origin);
  if (known === undefined) {
    return { sender: unknownSenderName(origin), isKnown: false, name, text };
  }
  return { sender: known.name, isKnown: true, name, text };
}

// What a sender that isn't known is called: its origin, e.g. "https://passager.example.org", or words
// for the origin "null", which browsers give for a page opened from a file and some embedded pages.
function unknownSenderName(origin) {
  return origin === "null" ? "a page with no address" : origin;
}

// Throws on the first problem with a plan message's contents: `name` isn't a name (checkName), then
// `text` isn't text.
function checkNameAndText(name, text) {
  checkName(name, "name of the plan handed over");
  if (typeof text !== "string") {
    throw new Error(`The plan handed over must be text, but got ${describeValue(text)}.`);
  }
}
