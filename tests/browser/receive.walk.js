// receive.walk.js — the browser walk-through of receiving a plan from another app
// (transfer-designer-page.md, section 16, "Receiving a plan in the browser"; plan-handover.md), run by
// `npm run test:browser`, not by `npm test`.
//
// With Playwright, against the built Transfer Designer in dist/ (built first if there's none), in
// Chrome if it's installed, otherwise Playwright's own Chromium. It serves two pages itself, each from
// a port of its own: the Transfer Designer, and a small stand-in for the sending app, whose button does
// what plan-handover.md, section 2, "For the app that sends", shows. Requests to the first known
// sender's origin are answered with the stand-in, so the browser sees it there without that port being
// free; the unknown stand-in is at the port it's served from. Each check starts in a fresh browser
// context, so with no browser copy, and presses the stand-in's real button. It fails if either page
// throws an error.
//
// Run it with: npm run test:browser   (with the other walk-throughs)
//              node tests/browser/receive.walk.js
//              node tests/browser/receive.walk.js --only "the same plan"   (only the checks so named)
//              node tests/browser/receive.walk.js --shots   (also saves pictures of the dialog in
//              dist/walk-shots/)

import { chromium } from "playwright";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { DEFAULT_TRANSFER_VOLUME } from "../../config/default-volumes.js";
import { PLAN_SENDERS, PLAN_WAIT_MS } from "../../config/plan-senders.js";
import { deleteTestPlan, mixingBoxTestPlan } from "../fixtures/delete-test-plan.js";
import { planToText, planFromText } from "../../src/tools/transfer-designer/plan-file.js";
import { emptyTrash, trashToText } from "../../src/tools/transfer-designer/trash.js";
import {
  RECEIVE_PLAN_MARK,
  planMessage,
  readyMessage,
} from "../../src/tools/transfer-designer/plan-handover.js";
import { columnBoxes, emptyPlan, setExperimentName } from "../../src/tools/transfer-designer/transfer-designer.js";

// The project's folder, dist/, and where --shots saves its pictures.
const PROJECT_FOLDER = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const DIST = resolve(PROJECT_FOLDER, "dist");
const SHOTS = resolve(DIST, "walk-shots");

// The window size the walk-through runs at.
const SIZE = { width: 1500, height: 950 };

// Only the checks whose names hold this text (from the command line: --only "waiting"), or all.
const ONLY = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;

// Whether to save pictures of the dialog.
const TAKES_SHOTS = process.argv.includes("--shots");

// The storage name of the designer's browser copy (section 5).
const PLAN_KEY = "biomek-tools transfer designer: plan";

// The storage name of the designer's trash (section 7).
const TRASH_KEY = "biomek-tools transfer designer: trash";

// How long to wait before checking that something did NOT happen, in milliseconds: a message between
// tabs arrives in a few.
const NOTHING_HAPPENS_MS = 400;

// The known sender the walk stands in for.
const SENDER = PLAN_SENDERS[0];

// What the walk's plans say saved them.
const SAVED_BY = "receive walk";

// Two different plans and one with no experiment name, each { name, plan, text }: what the sender
// calls it, the plan as opening its file gives it, and the plan file's text.
const FIRST = handedPlan("Passage 12", deleteTestPlan());
const SECOND = handedPlan("Passage 13", setExperimentName(mixingBoxTestPlan(), "Exp99"));
const UNNAMED = handedPlan("Passage 14", setExperimentName(deleteTestPlan(), ""));

// A stored browser copy that can't be read.
const UNREADABLE = "{ not a plan";

// The page's messages and texts (section 5, "Receiving a plan").
const NO_PLAN_MESSAGE =
  "No plan arrived from the page that opened this tab, so nothing here has changed. " +
  "Go back and send it again, or save it there as a plan file and use Open.";
const WAITING_HEADING = "Waiting for the plan…";
const WAITING_TEXT = "The page that opened this tab is sending it.";

// A plan the stand-in hands over, called `name` there: { name, plan, text }.
function handedPlan(name, plan) {
  const opened = planFromText(planToText(plan, SAVED_BY));
  return { name, plan: opened, text: planToText(opened, SAVED_BY) };
}

// A plan as the page's messages name it, e.g. "Passage 12 from Passager"; `sender` is what the page
// calls whoever sent it.
function labelOf({ name }, sender = SENDER.name) {
  return `${name} from ${sender}`;
}

// --- Checks ---

// A failure of the walk-through, with what was wrong.
class WalkFailure extends Error {}

// Throws a WalkFailure unless `condition` holds.
function check(condition, message) {
  if (!condition) {
    throw new WalkFailure(message);
  }
}

// Throws unless `actual` and `expected` are the same as JSON, saying both.
function checkSame(actual, expected, what) {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
  check(a === e, `${what}:\n  got      ${a}\n  expected ${e}`);
}

// --- The two pages, served ---

// The stand-in for the sending app. Its first button does what plan-handover.md, section 2, "For the
// app that sends", shows, with `toSend` ({ name, text }, set by the walk) as the plan. Its second opens
// the Transfer Designer and sends nothing by itself; the walk then sends what it likes through
// `openedTab`. `received` is every message the page got. `designerAddress` is where the Transfer
// Designer is, without the mark; `mark` can be emptied by the walk.
function standInHtml(designerAddress) {
  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Stand-in app</title><link rel="icon" href="data:," /></head>
  <body>
    <button id="send">Open in the Transfer Designer</button>
    <button id="open-only">Open it and send nothing</button>
    <iframe id="frame" src="/frame"></iframe>
    <script>
      const DESIGNER = ${JSON.stringify(new URL(designerAddress).origin)};
      const received = [];
      let mark = ${JSON.stringify(RECEIVE_PLAN_MARK)};
      let toSend = null;
      let openedTab = null;
      window.addEventListener("message", (event) => received.push(event.data));
      // For the frame, which can call this page's functions but not read its variables.
      function tabOpened() {
        return openedTab;
      }

      function openInDesigner(name, planText) {
        const tab = window.open(${JSON.stringify(designerAddress)} + mark, "_blank");
        if (tab === null) {
          return;
        }
        window.addEventListener("message", function sendPlan(event) {
          if (event.source !== tab || event.origin !== DESIGNER) return;
          if (event.data?.type !== "biomek-tools transfer designer: ready for a plan") return;
          window.removeEventListener("message", sendPlan);
          tab.postMessage({ type: "biomek-tools transfer designer: plan", name, text: planText }, DESIGNER);
        });
      }

      document.getElementById("send").addEventListener("click", () => openInDesigner(toSend.name, toSend.text));
      document.getElementById("open-only").addEventListener("click", () => {
        openedTab = window.open(${JSON.stringify(designerAddress)} + mark, "_blank");
      });
    </script>
  </body>
</html>`;
}

// The page in the stand-in's iframe: its own button posts the message `toPost` (set by the walk) to
// the tab the stand-in opened, so the message comes from another window than the opener.
const FRAME_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Frame</title></head>
  <body>
    <button id="post">Post from the frame</button>
    <script>
      let toPost = null;
      document.getElementById("post").addEventListener("click", () => window.parent.tabOpened().postMessage(toPost, "*"));
    </script>
  </body>
</html>`;

// A page holding the stand-in in a sandboxed iframe, so the browser gives it no address of its own; the
// tab it opens isn't sandboxed.
const SANDBOX_HTML = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Sandbox</title><link rel="icon" href="data:," /></head>
  <body>
    <iframe name="app" src="/" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"></iframe>
  </body>
</html>`;

// Starts a server on a free port of this computer that answers each path with `htmlFor(path)`, and
// resolves to { origin, close }.
async function serve(htmlFor) {
  const server = createServer((request, response) => {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(htmlFor(new URL(request.url, "http://localhost").pathname));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

// The built Transfer Designer and tutorial files, building first if dist/ has none.
function builtFiles() {
  const find = (prefix) =>
    existsSync(DIST) ? readdirSync(DIST).find((name) => name.startsWith(prefix) && name.endsWith(".html")) : undefined;
  if (find("transfer-designer-v") === undefined) {
    console.log("No Transfer Designer in dist/: building it first.");
    execFileSync(process.execPath, [resolve(PROJECT_FOLDER, "scripts/build.js")], { stdio: "inherit", cwd: PROJECT_FOLDER });
  }
  return { designer: resolve(DIST, find("transfer-designer-v")), tutorial: resolve(DIST, find("transfer-designer-tutorial-v")) };
}

// Chrome if it's installed, otherwise Playwright's own Chromium.
async function launchBrowser() {
  try {
    return await chromium.launch({ channel: "chrome" });
  } catch {
    return chromium.launch();
  }
}

// --- Using the pages ---

// The stand-in, opened in `context` at `origin`: the known sender's unless another is given. It's
// given as the page's main frame, so a stand-in inside an iframe can be used in the same way.
async function openStandIn({ context, origin = SENDER.origin }) {
  const page = await context.newPage();
  await page.goto(`${origin}/`);
  return page.mainFrame();
}

// Presses the stand-in's button `selector` and gives the tab it opens, once the designer has started.
async function pressAndGetTab(standIn, selector) {
  const [tab] = await Promise.all([standIn.page().waitForEvent("popup"), standIn.click(selector)]);
  await tab.waitForLoadState("load");
  // The page's version is filled in as the page starts.
  await tab.waitForFunction(() => document.getElementById("page-version").textContent !== "");
  return tab;
}

// Hands `sent` ({ name, text }) over with the stand-in's real button, and gives the designer's tab.
async function handOver(standIn, sent) {
  await standIn.evaluate(({ name, text }) => {
    toSend = { name, text };
  }, sent);
  return pressAndGetTab(standIn, "#send");
}

// Posts `data` from the stand-in to the tab its second button opened.
async function postToTab(standIn, data) {
  await standIn.evaluate((message) => openedTab.postMessage(message, "*"), data);
}

// The message bar's { text, kind }, text "" while it's empty.
async function message(tab) {
  return tab.evaluate(() => {
    const bar = document.getElementById("message-bar");
    return {
      text: bar.querySelector(".message-text")?.textContent ?? "",
      kind: ["ok", "note", "error"].find((kind) => bar.classList.contains(kind)) ?? null,
    };
  });
}

// The lines the message bar shows after its message.
async function messageLines(tab) {
  return tab.locator("#message-bar .message-line").allTextContents();
}

// Waits for the dialog to close, then checks the message's text and kind.
async function checkMessage(tab, text, kind) {
  await tab.waitForFunction(() => !document.getElementById("receive-dialog").open);
  checkSame(await message(tab), { text, kind }, "The message");
}

// The dialog as shown: { heading, paragraphs, buttons, focused }, or null while it's closed.
async function dialog(tab) {
  return tab.evaluate(() => {
    const element = document.getElementById("receive-dialog");
    if (!element.open) {
      return null;
    }
    const shown = (selector) =>
      [...element.querySelectorAll(selector)].filter((part) => part.checkVisibility()).map((part) => part.textContent);
    return {
      heading: shown("h3")[0],
      paragraphs: shown("p"),
      buttons: shown("button"),
      focused: document.activeElement.textContent,
    };
  });
}

// Checks that the tab shows the waiting dialog and nothing has ended it.
async function checkWaiting(tab) {
  checkSame(
    await dialog(tab),
    { heading: WAITING_HEADING, paragraphs: [WAITING_TEXT], buttons: ["Stop waiting"], focused: "Stop waiting" },
    "The waiting dialog",
  );
  check(new URL(tab.url()).hash === RECEIVE_PLAN_MARK, "The mark isn't in the address while waiting.");
}

// Waits for the question to show, then checks its heading, paragraphs, buttons and focus. `sender` is
// what the page calls the sender: for any but the known one, a last paragraph names it, in bold.
async function checkQuestion(tab, { heading, paragraphs, sender, mainButton = "Replace" }) {
  await tab.waitForSelector("#receive-replace", { state: "visible" });
  const isKnown = sender === SENDER.name;
  const senderParagraph = `It came from ${sender}. Open it only if you just sent it from there.`;
  checkSame(
    await dialog(tab),
    {
      heading,
      paragraphs: isKnown ? paragraphs : [...paragraphs, senderParagraph],
      buttons: ["Cancel", mainButton],
      focused: "Cancel",
    },
    "The question",
  );
  checkSame(await tab.locator("#receive-dialog strong").allTextContents(), isKnown ? [] : [sender], "The words in bold");
}

// Checks the question asked before `sent` replaces a plan whose experiment is shown as `shownName`.
async function checkReplaceQuestion(tab, shownName, sent, sender = SENDER.name) {
  await checkQuestion(tab, {
    heading: "Replace the plan you have open?",
    paragraphs: [
      `This browser has a plan open, ${shownName}. Opening ${labelOf(sent, sender)} replaces it.`,
      `Undo brings it back until this tab is closed or reloaded. To keep it for good, press Cancel, Save it, then send ${sent.name} again.`,
    ],
    sender,
  });
}

// Checks the question asked before `sent`, from an unknown `sender`, opens in an empty designer.
async function checkOpenQuestion(tab, sent, sender) {
  await checkQuestion(tab, {
    heading: "Open this plan?",
    paragraphs: [`${sent.name} was sent from an address this page doesn't know.`],
    sender,
    mainButton: "Open",
  });
}

// Puts `text` in the designer's local storage under `key`, before a check opens the designer.
async function storeBeforehand({ context, designer }, key, text) {
  const page = await context.newPage();
  await page.goto(designer.address);
  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [key, text]);
  await page.close();
}

// The stored browser copy's text, or null.
async function storedText(tab) {
  return tab.evaluate((key) => localStorage.getItem(key), PLAN_KEY);
}

// Checks that the page shows `plan` (its experiment name and its tip groups' stages, in order; other
// boxes' stages show only while their box is open) and that the browser copy holds it.
async function checkHolds(tab, plan) {
  const heading = await tab.textContent("#experiment-heading");
  check(
    heading.includes(plan.experimentName),
    `The heading is ${JSON.stringify(heading)}, not ${plan.experimentName}.`,
  );
  const stagesShown = await tab.locator("#stages-list > .tip-group .entry-name").allTextContents();
  const stageNames = columnBoxes(plan)
    .filter((box) => box.kind === "tipGroup")
    .flatMap((box) => box.stages.map((id) => plan.stageList.get(id).name));
  checkSame(stagesShown, stageNames, "The tip groups' stages shown");
  const copy = planFromText(await storedText(tab));
  checkSame(planToText(copy, SAVED_BY), planToText(plan, SAVED_BY), "The browser copy");
}

// Checks that the mark is out of the address and nothing else of it changed.
function checkMarkGone(tab, designer) {
  checkSame(tab.url(), designer.address, "The address");
}

// Checks that there's nothing to undo.
async function checkNothingToUndo(tab) {
  check(await tab.isDisabled("#undo"), "There's something to undo.");
}

// Saves a picture of the tab as dist/walk-shots/receive-<name>.png, with --shots.
async function shoot(tab, name) {
  if (TAKES_SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await tab.screenshot({ path: resolve(SHOTS, `receive-${name}.png`) });
  }
}

// --- The checks (section 16) ---

// Into an empty designer: opened without asking, and Undo gives the empty plan.
async function checkIntoEmpty({ context, designer }) {
  const tab = await handOver(await openStandIn({ context }), FIRST);
  await checkMessage(tab, `Opened ${labelOf(FIRST)}.`, "ok");
  await checkHolds(tab, FIRST.plan);
  checkMarkGone(tab, designer);
  await tab.keyboard.press("Control+z");
  checkSame((await message(tab)).text, "Undone.", "The message after Undo");
  await checkHolds(tab, emptyPlan().plan);
  await checkNothingToUndo(tab);
}

// Over another plan: Replace opens it, and Undo brings the first back.
async function checkReplace({ context, designer }) {
  const standIn = await openStandIn({ context });
  await checkMessage(await handOver(standIn, FIRST), `Opened ${labelOf(FIRST)}.`, "ok");
  const tab = await handOver(standIn, SECOND);
  await checkReplaceQuestion(tab, FIRST.plan.experimentName, SECOND);
  await shoot(tab, "question");
  // The waiting is over, so a reload now would bring back the browser copy.
  checkMarkGone(tab, designer);
  await tab.click("#receive-replace");
  await checkMessage(tab, `Opened ${labelOf(SECOND)}. Undo brings back the plan you had before.`, "ok");
  await checkHolds(tab, SECOND.plan);
  await tab.keyboard.press("Control+z");
  await checkHolds(tab, FIRST.plan);
}

// Over another plan: Cancel, and Escape, keep the first.
async function checkCancel({ context }) {
  const standIn = await openStandIn({ context });
  await checkMessage(await handOver(standIn, FIRST), `Opened ${labelOf(FIRST)}.`, "ok");
  for (const cancel of [(tab) => tab.click("#receive-cancel"), (tab) => tab.keyboard.press("Escape")]) {
    const tab = await handOver(standIn, SECOND);
    await checkReplaceQuestion(tab, FIRST.plan.experimentName, SECOND);
    await cancel(tab);
    await checkMessage(tab, `Kept the plan you had. ${labelOf(SECOND)} wasn't opened.`, "note");
    await checkHolds(tab, FIRST.plan);
    await checkNothingToUndo(tab);
  }
}

// Over a plan with no experiment name, the question says so.
async function checkOverUnnamed({ context }) {
  const standIn = await openStandIn({ context });
  await checkMessage(await handOver(standIn, UNNAMED), `Opened ${labelOf(UNNAMED)}.`, "ok");
  const tab = await handOver(standIn, FIRST);
  await checkReplaceQuestion(tab, "with no experiment name", FIRST);
}

// Over the same plan: no question, nothing to undo.
async function checkSamePlan({ context, designer }) {
  const standIn = await openStandIn({ context });
  await checkMessage(await handOver(standIn, FIRST), `Opened ${labelOf(FIRST)}.`, "ok");
  const tab = await handOver(standIn, FIRST);
  await checkMessage(tab, `${labelOf(FIRST)} is the plan already here.`, "note");
  await checkHolds(tab, FIRST.plan);
  await checkNothingToUndo(tab);
  checkMarkGone(tab, designer);
}

// A file that isn't a plan, and a message with no name: their messages, and nothing changed.
async function checkCantOpen({ context, designer }) {
  const standIn = await openStandIn({ context });
  await checkMessage(await handOver(standIn, FIRST), `Opened ${labelOf(FIRST)}.`, "ok");
  const cases = [
    [{ name: "Notes", text: "not a plan" }, `Notes from ${SENDER.name}: ${messageOf(() => planFromText("not a plan"))}`],
    [{ text: SECOND.text }, `The plan sent to this tab can't be opened: ${messageOf(() => planMessage(undefined, ""))}`],
  ];
  for (const [sent, expected] of cases) {
    const tab = await handOver(standIn, sent);
    await checkMessage(tab, expected, "error");
    await checkHolds(tab, FIRST.plan);
    await checkNothingToUndo(tab);
    checkMarkGone(tab, designer);
  }
}

// The message of the error `action` throws.
function messageOf(action) {
  try {
    action();
  } catch (error) {
    return error.message;
  }
  throw new WalkFailure("Nothing was thrown.");
}

// While waiting: the dialog, no key reaching the page, Stop waiting and Escape.
async function checkWaitingDialog({ context, designer }) {
  const standIn = await openStandIn({ context });
  await checkMessage(await handOver(standIn, FIRST), `Opened ${labelOf(FIRST)}.`, "ok");
  for (const stop of [(tab) => tab.click("#receive-stop"), (tab) => tab.keyboard.press("Escape")]) {
    await standIn.evaluate(() => received.splice(0));
    const tab = await pressAndGetTab(standIn, "#open-only");
    await checkWaiting(tab);
    await shoot(tab, "waiting");
    // One ready message arrives: those addressed to other origins aren't delivered.
    await standIn.waitForFunction(() => received.length > 0);
    checkSame(await standIn.evaluate(() => received), [readyMessage()], "What the stand-in received");
    const before = await message(tab);
    await tab.keyboard.press("7");
    await tab.keyboard.press("Control+z");
    // A press on the backdrop does nothing either.
    await tab.mouse.click(5, 5);
    await checkWaiting(tab);
    checkSame(await message(tab), before, "The message after keys pressed while waiting");
    await stop(tab);
    await checkMessage(tab, NO_PLAN_MESSAGE, "error");
    await checkHolds(tab, FIRST.plan);
    checkMarkGone(tab, designer);
    await checkTypedDigitLost(tab);
  }
}

// Checks that the next transfer's volume, on the cursor's label over a well, is still the default one
// after a 7 typed while waiting, and that a 7 typed now does change it.
async function checkTypedDigitLost(tab) {
  await tab.locator("#labware-area .well").first().hover();
  const label = () => tab.textContent("#cursor-label");
  check((await label()).includes(String(DEFAULT_TRANSFER_VOLUME)), `A digit typed while waiting reached the page: ${await label()}.`);
  await tab.keyboard.press("7");
  check(!(await label()).includes(String(DEFAULT_TRANSFER_VOLUME)), "A digit typed after waiting didn't reach the page.");
}

// Reloaded while waiting, the page waits again; the first plan counts, and a second does nothing.
async function checkReloadAndSecondPlan({ context }) {
  const standIn = await openStandIn({ context });
  const tab = await pressAndGetTab(standIn, "#open-only");
  await tab.reload();
  await checkWaiting(tab);
  await postToTab(standIn, planMessage(FIRST.name, FIRST.text));
  await postToTab(standIn, planMessage(SECOND.name, SECOND.text));
  await checkMessage(tab, `Opened ${labelOf(FIRST)}.`, "ok");
  await tab.waitForTimeout(NOTHING_HAPPENS_MS);
  check((await dialog(tab)) === null, "A second plan was acted on.");
  await checkHolds(tab, FIRST.plan);
}

// With no plan by PLAN_WAIT_MS: the message, and a plan sent after that is ignored.
async function checkTimeOut({ context, designer }) {
  const standIn = await openStandIn({ context });
  const tab = await pressAndGetTab(standIn, "#open-only");
  await checkWaiting(tab);
  await tab.waitForTimeout(PLAN_WAIT_MS / 2);
  await checkWaiting(tab);
  await tab.waitForFunction(() => !document.getElementById("receive-dialog").open, null, { timeout: PLAN_WAIT_MS + 5000 });
  await checkMessage(tab, NO_PLAN_MESSAGE, "error");
  checkMarkGone(tab, designer);
  await postToTab(standIn, planMessage(FIRST.name, FIRST.text));
  await checkIgnored(tab, NO_PLAN_MESSAGE);
}

// Checks that nothing came of a plan just sent: after a moment, no dialog, the message still `text`,
// and no browser copy stored.
async function checkIgnored(tab, text) {
  await tab.waitForTimeout(NOTHING_HAPPENS_MS);
  check((await dialog(tab)) === null, "The dialog opened.");
  checkSame((await message(tab)).text, text, "The message after a plan that should be ignored");
  checkSame(await storedText(tab), null, "The browser copy after a plan that should be ignored");
}

// From an unknown origin into an empty designer: the page asks, giving the address the browser gives,
// whatever the message claims. Cancel leaves the plan empty; Open opens it.
async function checkUnknownIntoEmpty({ context, designer, unknownOrigin }) {
  const standIn = await openStandIn({ context, origin: unknownOrigin });
  const cancelled = await pressAndGetTab(standIn, "#open-only");
  await standIn.waitForFunction(() => received.length > 0);
  checkSame(await standIn.evaluate(() => received), [readyMessage()], "What the unknown stand-in received");
  await postToTab(standIn, { ...planMessage(FIRST.name, FIRST.text), sender: SENDER.name, isKnown: true });
  await checkOpenQuestion(cancelled, FIRST, unknownOrigin);
  await shoot(cancelled, "unknown");
  checkMarkGone(cancelled, designer);
  await cancelled.click("#receive-cancel");
  await checkMessage(cancelled, `${labelOf(FIRST, unknownOrigin)} wasn't opened.`, "note");
  await checkNothingToUndo(cancelled);
  checkSame(await storedText(cancelled), null, "The browser copy after Cancel");

  const opened = await handOver(standIn, FIRST);
  await checkOpenQuestion(opened, FIRST, unknownOrigin);
  await opened.click("#receive-replace");
  await checkMessage(opened, `Opened ${labelOf(FIRST, unknownOrigin)}.`, "ok");
  await checkHolds(opened, FIRST.plan);
}

// From an unknown origin over the same plan: no question. Over another: the question, saying where the
// plan came from.
async function checkUnknownOverPlan({ context, unknownOrigin }) {
  await checkMessage(await handOver(await openStandIn({ context }), FIRST), `Opened ${labelOf(FIRST)}.`, "ok");
  const standIn = await openStandIn({ context, origin: unknownOrigin });
  const same = await handOver(standIn, FIRST);
  await checkMessage(same, `${labelOf(FIRST, unknownOrigin)} is the plan already here.`, "note");
  await checkNothingToUndo(same);

  const other = await handOver(standIn, SECOND);
  await checkReplaceQuestion(other, FIRST.plan.experimentName, SECOND, unknownOrigin);
  await other.click("#receive-replace");
  await checkMessage(other, `Opened ${labelOf(SECOND, unknownOrigin)}. Undo brings back the plan you had before.`, "ok");
  await checkHolds(other, SECOND.plan);
}

// From an unknown origin over a browser copy that can't be read: that question, saying where the plan
// came from.
async function checkUnknownOverUnreadable({ context, designer, unknownOrigin }) {
  await storeBeforehand({ context, designer }, PLAN_KEY, UNREADABLE);
  const tab = await handOver(await openStandIn({ context, origin: unknownOrigin }), FIRST);
  await checkUnreadableQuestion(tab, messageOf(() => planFromText(UNREADABLE)), FIRST, unknownOrigin);
  await tab.click("#receive-cancel");
  await checkMessage(tab, `${labelOf(FIRST, unknownOrigin)} wasn't opened.`, "note");
  checkSame(await storedText(tab), UNREADABLE, "The stored copy after Cancel");
}

// From a page with no address (the stand-in in a sandboxed iframe): the question says so.
async function checkNoAddress({ context, unknownOrigin }) {
  const page = await context.newPage();
  await page.goto(`${unknownOrigin}/sandbox`);
  const standIn = page.frame({ name: "app" });
  await standIn.waitForSelector("#send");
  checkSame(await standIn.evaluate(() => window.origin), "null", "The sandboxed stand-in's origin");
  const tab = await handOver(standIn, FIRST);
  await checkOpenQuestion(tab, FIRST, "a page with no address");
  await tab.click("#receive-replace");
  await checkMessage(tab, `Opened ${labelOf(FIRST, "a page with no address")}.`, "ok");
  await checkHolds(tab, FIRST.plan);
}

// A good plan from another window than the opener, at the known origin, is ignored, and the
// opener's is accepted after it.
async function checkOtherWindow({ context }) {
  const standIn = await openStandIn({ context });
  const tab = await pressAndGetTab(standIn, "#open-only");
  await checkWaiting(tab);
  const frame = standIn.frameLocator("#frame");
  await frame.locator("#post").evaluate((_button, data) => {
    toPost = data;
  }, planMessage(SECOND.name, SECOND.text));
  // Notes what reaches the tab, to be sure the frame's message did.
  await tab.evaluate(() => {
    window.messagesSeen = [];
    window.addEventListener("message", (event) => window.messagesSeen.push(event.origin));
  });
  await frame.locator("#post").click();
  await tab.waitForFunction(() => window.messagesSeen.length > 0);
  checkSame(await tab.evaluate(() => window.messagesSeen), [SENDER.origin], "Where the frame's message came from");
  await checkWaiting(tab);
  await postToTab(standIn, planMessage(FIRST.name, FIRST.text));
  await checkMessage(tab, `Opened ${labelOf(FIRST)}.`, "ok");
  await checkHolds(tab, FIRST.plan);
}

// Over a browser copy that can't be read: Cancel and no plan leave it as it was; Replace opens the
// plan.
async function checkUnreadableCopy({ context, designer }) {
  const reason = messageOf(() => planFromText(UNREADABLE));
  const warning = `The plan kept in this browser couldn't be brought back, so here's an empty plan instead. (${reason})`;
  await storeBeforehand({ context, designer }, PLAN_KEY, UNREADABLE);
  const standIn = await openStandIn({ context });

  const stopped = await pressAndGetTab(standIn, "#open-only");
  await stopped.click("#receive-stop");
  await checkMessage(stopped, NO_PLAN_MESSAGE, "error");
  checkSame(await messageLines(stopped), [warning], "The lines after the no-plan message");
  checkSame(await storedText(stopped), UNREADABLE, "The stored copy after no plan arrived");

  // An empty plan too: this question comes before the comparisons of plans.
  const empty = handedPlan("Empty", emptyPlan().plan);
  for (const sent of [empty, FIRST]) {
    const cancelled = await handOver(standIn, sent);
    await checkUnreadableQuestion(cancelled, reason, sent);
    await shoot(cancelled, "unreadable");
    await cancelled.click("#receive-cancel");
    await checkMessage(cancelled, `${labelOf(sent)} wasn't opened.`, "note");
    checkSame(await messageLines(cancelled), [warning], "The lines after Cancel's message");
    checkSame(await storedText(cancelled), UNREADABLE, "The stored copy after Cancel");
  }

  const replaced = await handOver(standIn, FIRST);
  await checkUnreadableQuestion(replaced, reason, FIRST);
  await replaced.click("#receive-replace");
  await checkMessage(replaced, `Opened ${labelOf(FIRST)}.`, "ok");
  checkSame(await messageLines(replaced), [], "The lines after Replace's message");
  await checkHolds(replaced, FIRST.plan);
}

// Over a stored trash of a newer version: its note is still shown, on a line after the message.
async function checkNewerTrash({ context, designer }) {
  const newer = JSON.stringify({ ...JSON.parse(trashToText(emptyTrash())), version: 999 });
  await storeBeforehand({ context, designer }, TRASH_KEY, newer);
  const tab = await handOver(await openStandIn({ context }), FIRST);
  await checkMessage(tab, `Opened ${labelOf(FIRST)}.`, "ok");
  const lines = await messageLines(tab);
  check(lines.length === 1 && lines[0].includes("newer version"), `The trash's note isn't shown: ${lines}`);
}

// Checks the question asked before `sent` overwrites a browser copy unreadable for `reason`.
async function checkUnreadableQuestion(tab, reason, sent, sender = SENDER.name) {
  await checkQuestion(tab, {
    heading: "Replace the plan kept in this browser?",
    paragraphs: [
      `This browser keeps a plan that couldn't be brought back. (${reason}) Opening ${labelOf(sent, sender)} replaces it for good.`,
    ],
    sender,
  });
}

// Opened with the mark and no opener: the message at once, no dialog, the mark gone.
async function checkNoOpener({ context, designer }) {
  const tab = await context.newPage();
  await tab.goto(`${designer.address}${RECEIVE_PLAN_MARK}`);
  check((await dialog(tab)) === null, "The dialog opened.");
  checkSame(await message(tab), { text: NO_PLAN_MESSAGE, kind: "error" }, "The message");
  checkMarkGone(tab, designer);
}

// Opened by the stand-in without the mark: no ready message, and a plan sent is ignored.
async function checkNoMark({ context }) {
  const standIn = await openStandIn({ context });
  await standIn.evaluate(() => {
    mark = "";
  });
  const tab = await pressAndGetTab(standIn, "#open-only");
  await postToTab(standIn, planMessage(FIRST.name, FIRST.text));
  await checkIgnored(tab, "");
  checkSame(await standIn.evaluate(() => received), [], "What the stand-in received");
}

// The tutorial ignores the mark and leaves the address as it is (section 17).
async function checkTutorial({ context, tutorialAddress }) {
  const standIn = await openStandIn({ context });
  const address = `${tutorialAddress}${RECEIVE_PLAN_MARK}`;
  const [tab] = await Promise.all([
    standIn.page().waitForEvent("popup"),
    standIn.evaluate((url) => {
      openedTab = window.open(url, "_blank");
    }, address),
  ]);
  await tab.waitForLoadState("load");
  await postToTab(standIn, planMessage(FIRST.name, FIRST.text));
  await tab.waitForTimeout(NOTHING_HAPPENS_MS);
  check((await dialog(tab)) === null, "The dialog opened in the tutorial.");
  checkSame(tab.url(), address, "The tutorial's address");
  checkSame(await standIn.evaluate(() => received), [], "What the stand-in received");
}

// --- Running ---

// Every check, by name.
const CHECKS = [
  ["into an empty designer", checkIntoEmpty],
  ["over another plan, Replace", checkReplace],
  ["over another plan, Cancel and Escape", checkCancel],
  ["over a plan with no experiment name", checkOverUnnamed],
  ["over the same plan", checkSamePlan],
  ["a file that isn't a plan, and no name", checkCantOpen],
  ["waiting, Stop waiting and Escape", checkWaitingDialog],
  ["a reload while waiting, and a second plan", checkReloadAndSecondPlan],
  ["no plan in time", checkTimeOut],
  ["an unknown app, into an empty designer", checkUnknownIntoEmpty],
  ["an unknown app, over a plan", checkUnknownOverPlan],
  ["an unknown app, over a browser copy that can't be read", checkUnknownOverUnreadable],
  ["a page with no address", checkNoAddress],
  ["another window than the opener", checkOtherWindow],
  ["a browser copy that can't be read", checkUnreadableCopy],
  ["a stored trash of a newer version", checkNewerTrash],
  ["the mark with no opener", checkNoOpener],
  ["no mark", checkNoMark],
  ["the tutorial", checkTutorial],
];

// Runs one check in a fresh context where the known origin is answered with the stand-in; throws if
// the check fails or a page throws an error.
async function runCheck(browser, run, pages) {
  const context = await browser.newContext({ viewport: SIZE });
  context.setDefaultTimeout(5000);
  const errors = [];
  context.on("weberror", (webError) => errors.push(webError.error().message));
  try {
    await context.route(`${SENDER.origin}/**`, (route) =>
      route.fulfill({ contentType: "text/html; charset=utf-8", body: pages.standInFor(new URL(route.request().url()).pathname) }),
    );
    await run({ context, ...pages });
    check(errors.length === 0, `A page threw: ${errors.join("; ")}`);
  } finally {
    await context.close();
  }
}

// Serves the pages, runs every check and reports; fails if any check fails or a page throws.
async function main() {
  const files = builtFiles();
  console.log(`Walking ${files.designer}`);
  const [designerHtml, tutorialHtml] = [files.designer, files.tutorial].map((file) => readFileSync(file, "utf8"));
  const designerServer = await serve((path) => (path === "/tutorial" ? tutorialHtml : designerHtml));
  // A path and a query, to see that taking the mark out leaves both.
  const designer = { address: `${designerServer.origin}/designer?from=walk` };
  const otherPages = { "/frame": FRAME_HTML, "/sandbox": SANDBOX_HTML };
  const standInFor = (path) => otherPages[path] ?? standInHtml(designer.address);
  const standInServer = await serve(standInFor);
  const pages = {
    designer,
    tutorialAddress: `${designerServer.origin}/tutorial`,
    unknownOrigin: standInServer.origin,
    standInFor,
  };
  const browser = await launchBrowser();
  console.log(`Browser: ${browser.browserType().name()} ${browser.version()}`);
  let failures = 0;
  try {
    for (const [name, run] of CHECKS.filter(([checkName]) => ONLY === null || checkName.includes(ONLY))) {
      try {
        await runCheck(browser, run, pages);
        console.log(`ok   ${name}`);
      } catch (error) {
        failures += 1;
        console.log(`FAIL ${name}: ${error.message}`);
      }
    }
  } finally {
    await browser.close();
    designerServer.close();
    standInServer.close();
  }
  console.log(`${failures === 0 ? "All" : failures} ${failures === 0 ? "checks passed" : "checks failed"}.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

await main();
