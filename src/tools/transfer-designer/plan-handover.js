// plan-handover.js — how another app hands a plan to the Transfer Designer tab it opened (ADR 0028):
// the mark in the address, the two messages, and which messages count.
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

// What a plan message holds: { sender, name, text }, `sender` being the name of the sender in
// `senders` (PLAN_SENDERS' form) whose origin is `origin`, where the browser says the message came
// from. Returns null if no sender has exactly that origin or `data` isn't a plan message, since
// browser extensions and developer tools send messages of their own. Throws if a listed sender's
// plan message has a bad name or text, e.g.
//   readPlanMessage(planMessage("Passage 12", text), "http://localhost:3000", PLAN_SENDERS)
//     → { sender: "Passager", name: "Passage 12", text }
export function readPlanMessage(data, origin, senders) {
  const sender = senders.find((candidate) => candidate.origin === origin);
  if (sender === undefined || !isObject(data) || data.type !== PLAN_TYPE) {
    return null;
  }
  const { name, text } = data;
  checkNameAndText(name, text);
  return { sender: sender.name, name, text };
}

// Throws on the first problem with a plan message's contents: `name` isn't a name (checkName), then
// `text` isn't text.
function checkNameAndText(name, text) {
  checkName(name, "name of the plan handed over");
  if (typeof text !== "string") {
    throw new Error(`The plan handed over must be text, but got ${describeValue(text)}.`);
  }
}
