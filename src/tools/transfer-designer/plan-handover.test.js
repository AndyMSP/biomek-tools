// Unit tests for plan-handover.js, and for config/plan-senders.js, which it's used with (ADR 0009).
// Each test comes from the "Tests" section of plan-handover.md. Origins are taken from PLAN_SENDERS,
// or from a list of senders made here, so changing config/ doesn't break the tests.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { PLAN_SENDERS, PLAN_WAIT_MS } from "../../../config/plan-senders.js";
import { describeValue } from "../../shared/error-messages/error-messages.js";
import { checkName } from "../../shared/input-checks/input-checks.js";
import { deleteTestPlan } from "../../../tests/fixtures/delete-test-plan.js";
import { planToText, planFromText } from "./plan-file.js";
import {
  RECEIVE_PLAN_MARK,
  READY_TYPE,
  PLAN_TYPE,
  readyMessage,
  planMessage,
  readPlanMessage,
} from "./plan-handover.js";

// A list of senders of the tests' own, for the checks of how exactly an origin must match.
const SENDERS = [
  { name: "First app", origin: "http://localhost:4100" },
  { name: "Second app", origin: "https://example.org" },
];

// An origin that isn't in SENDERS.
const UNKNOWN_ORIGIN = "https://passager.example.org";

// A known and an unknown origin, for what doesn't depend on who sent the message.
const BOTH_ORIGINS = [SENDERS[0].origin, UNKNOWN_ORIGIN];

// Names planMessage and readPlanMessage refuse, each with the message checkName gives for it.
const BAD_NAMES = [
  [undefined, `The name of the plan handed over must be text, but got ${describeValue(undefined)}.`],
  [12, `The name of the plan handed over must be text, but got ${describeValue(12)}.`],
  ["  ", "The name of the plan handed over is blank. Give it at least one character that isn't a space."],
  [
    "Passage 12 ",
    `The name of the plan handed over ${describeValue("Passage 12 ")} has spaces at the start or end. Remove them.`,
  ],
];

// Texts both functions refuse.
const BAD_TEXTS = [undefined, null, 12, { format: "a plan" }];

// Runs `check(action)` for both functions that check a name and a text: planMessage, and
// readPlanMessage for a plan message, from a known and an unknown origin.
function forBothFunctions(name, text, check) {
  check(() => planMessage(name, text));
  for (const origin of BOTH_ORIGINS) {
    check(() => readPlanMessage({ type: PLAN_TYPE, name, text }, origin, SENDERS));
  }
}

describe("plan-handover", () => {
  test("the mark and the messages' types are exactly those another app relies on", () => {
    assert.equal(RECEIVE_PLAN_MARK, "#receive-plan");
    assert.equal(READY_TYPE, "biomek-tools transfer designer: ready for a plan");
    assert.equal(PLAN_TYPE, "biomek-tools transfer designer: plan");
  });

  test("readyMessage and planMessage give exactly the messages of the specification", () => {
    assert.deepEqual(readyMessage(), { type: READY_TYPE });
    assert.deepEqual(planMessage("Passage 12", "the text"), {
      type: PLAN_TYPE,
      name: "Passage 12",
      text: "the text",
    });
  });

  test("a plan message is read back from each known sender's origin", () => {
    for (const senders of [PLAN_SENDERS, SENDERS]) {
      for (const { name: sender, origin } of senders) {
        assert.deepEqual(readPlanMessage(planMessage("Passage 12", "the text"), origin, senders), {
          sender,
          isKnown: true,
          name: "Passage 12",
          text: "the text",
        });
      }
    }
  });

  test("a real plan handed over opens as the same plan", () => {
    // Opening a plan file numbers its stages again, so the plan is one already opened once.
    const plan = planFromText(planToText(deleteTestPlan(), "plan-handover test"));
    const text = planToText(plan, "plan-handover test");
    const received = readPlanMessage(planMessage("Passage 12", text), SENDERS[0].origin, SENDERS);
    assert.equal(planToText(planFromText(received.text), "plan-handover test"), text);
  });

  test("from an origin that isn't exactly a known one, the sender is the origin and isn't known", () => {
    const message = planMessage("Passage 12", "the text");
    const cases = [
      [UNKNOWN_ORIGIN, SENDERS],
      ["http://localhost:4101", SENDERS],
      ["https://localhost:4100", SENDERS],
      ["http://localhost:4100/", SENDERS],
      ["http://example.org", SENDERS],
      [SENDERS[0].origin, []],
    ];
    for (const [origin, senders] of cases) {
      assert.deepEqual(readPlanMessage(message, origin, senders), {
        sender: origin,
        isKnown: false,
        name: "Passage 12",
        text: "the text",
      });
    }
  });

  test('from the origin "null", the sender is a page with no address', () => {
    assert.deepEqual(readPlanMessage(planMessage("Passage 12", "the text"), "null", SENDERS), {
      sender: "a page with no address",
      isKnown: false,
      name: "Passage 12",
      text: "the text",
    });
  });

  test("data that isn't a plan message gives null", () => {
    const others = [
      null,
      undefined,
      PLAN_TYPE,
      12,
      [PLAN_TYPE],
      { name: "Passage 12", text: "the text" },
      { type: READY_TYPE, name: "Passage 12", text: "the text" },
    ];
    for (const data of others) {
      for (const origin of BOTH_ORIGINS) {
        assert.equal(readPlanMessage(data, origin, SENDERS), null, describeValue(data));
      }
    }
  });

  test("other properties of the message are ignored, a claimed sender among them", () => {
    const message = { ...planMessage("Passage 12", "the text"), sender: "Someone else", extra: 1 };
    assert.deepEqual(readPlanMessage({ ...message, isKnown: false }, SENDERS[1].origin, SENDERS), {
      sender: SENDERS[1].name,
      isKnown: true,
      name: "Passage 12",
      text: "the text",
    });
    assert.deepEqual(readPlanMessage({ ...message, isKnown: true }, UNKNOWN_ORIGIN, SENDERS), {
      sender: UNKNOWN_ORIGIN,
      isKnown: false,
      name: "Passage 12",
      text: "the text",
    });
  });

  test("a bad name is refused, before a bad text", () => {
    for (const [name, message] of BAD_NAMES) {
      forBothFunctions(name, "the text", (action) => assert.throws(action, { message }));
      forBothFunctions(name, null, (action) => assert.throws(action, { message }));
    }
  });

  test("a text that isn't text is refused", () => {
    for (const text of BAD_TEXTS) {
      const message = `The plan handed over must be text, but got ${describeValue(text)}.`;
      forBothFunctions("Passage 12", text, (action) => assert.throws(action, { message }));
    }
  });

  describe("config/plan-senders.js", () => {
    test("there's at least one sender, each with a name", () => {
      assert.ok(PLAN_SENDERS.length >= 1);
      for (const { name } of PLAN_SENDERS) {
        checkName(name, "sender's name");
      }
    });

    test("each origin is one, exactly as a browser gives it", () => {
      for (const { origin } of PLAN_SENDERS) {
        assert.equal(new URL(origin).origin, origin);
        assert.match(origin, /^https?:\/\//);
      }
    });

    test("no name or origin is repeated", () => {
      for (const property of ["name", "origin"]) {
        const values = PLAN_SENDERS.map((sender) => sender[property]);
        assert.equal(new Set(values).size, values.length, `a sender's ${property} is repeated`);
      }
    });

    test("PLAN_WAIT_MS is a whole number of at least 1", () => {
      assert.ok(Number.isInteger(PLAN_WAIT_MS), `${PLAN_WAIT_MS} isn't a whole number`);
      assert.ok(PLAN_WAIT_MS >= 1);
    });
  });
});
