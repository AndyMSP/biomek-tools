# plan-handover — specification

> **Draft (2026-12-31).** Written for roadmap item 39 (ADR 0028) in the hands-off workflow (CLAUDE.md,
> "Workflows"), so the choices made for Andy are listed in its pull request. It becomes Final once
> built and tested by Andy.

## 1. Purpose
`plan-handover.js` defines **how another app hands a plan to the Transfer Designer tab it opened**
(ADR 0028): the mark in the address, the two messages, and which messages count. It holds no page
code; `transfer-designer-page.md`, section 5, "Receiving a plan", says what the page does with it. An
app that uses the transfer designer's logic can import it to build its message.

## 2. The handover
1. The app opens the Transfer Designer in a new tab with `RECEIVE_PLAN_MARK` at the end of the
   address, keeping the tab `window.open` returns.
2. The Transfer Designer, once it has started, sends `readyMessage()` to the page that opened it.
3. The app answers with `planMessage(name, text)`, addressed to the Transfer Designer's origin.
4. The Transfer Designer reads it with `readPlanMessage`.

An **origin** is the start of an address: the scheme, the host and the port, e.g.
`http://localhost:3000`.

### For the app that sends
```js
const DESIGNER = "https://andymsp.github.io";

// Call it straight from the button's click, or the browser blocks the new tab.
function openInDesigner(name, planText) {
  const tab = window.open(`${DESIGNER}/biomek-tools/#receive-plan`, "_blank");
  if (tab === null) {
    return; // The browser blocked the tab: tell the user.
  }
  window.addEventListener("message", function sendPlan(event) {
    if (event.source !== tab || event.origin !== DESIGNER) return;
    if (event.data?.type !== "biomek-tools transfer designer: ready for a plan") return;
    window.removeEventListener("message", sendPlan);
    tab.postMessage({ type: "biomek-tools transfer designer: plan", name, text: planText }, DESIGNER);
  });
}
```
- `planText` is a plan file's text, as `planToText` gives it (`plan-file.md`); `name` is what the user
  knows the plan by, e.g. `Passage 12`. Both must be ready before the click.
- Don't open the tab with `noopener` or `noreferrer`, or from a page served with the header
  `Cross-Origin-Opener-Policy: same-origin`: they cut the connection between the tabs.
- The app may be at any address (Andy, 2026-12-31). One listed in `config/plan-senders.js`, exactly, is
  called by its name; for any other the caller learns the address, to ask the user
  (`transfer-designer-page.md`, section 5). `http://127.0.0.1:3000` isn't `http://localhost:3000`.

## 3. Interface
| Export | What it is |
|---|---|
| `RECEIVE_PLAN_MARK` | `"#receive-plan"` |
| `READY_TYPE` | `"biomek-tools transfer designer: ready for a plan"` |
| `PLAN_TYPE` | `"biomek-tools transfer designer: plan"` |
| `readyMessage()` | `{ type: READY_TYPE }` |
| `planMessage(name, text)` | `{ type: PLAN_TYPE, name, text }`, after the checks of section 4 |
| `readPlanMessage(data, origin, senders)` | the plan message's contents, or `null` if the message isn't one (below) |

`readPlanMessage` takes a message's data, the origin the browser says it came from, and the list of
known senders (`PLAN_SENDERS`' form). It returns:
- `null`, if `data` isn't an object, or its `type` isn't `PLAN_TYPE`: the message isn't for it. Browser
  extensions and developer tools send messages of their own, so this isn't an error;
- otherwise `{ sender, isKnown, name, text }`, after the checks of section 4. If a known sender has
  exactly that `origin`, `isKnown` is `true` and `sender` its `name`. Otherwise `isKnown` is `false` and
  `sender` is the origin itself, e.g. `https://passager.example.org`, or `a page with no address` for
  the origin `"null"`, which is what browsers give for a page opened from a file and some embedded
  pages. Only the browser's word is used for who sent it: other properties of `data`, such as a
  sender's name, are ignored.

It doesn't check that `text` is a plan: the caller gives it to `planFromText`. It can't see which
window sent the message, so the caller checks that itself.

### Configuration
`config/plan-senders.js` (data only, ADR 0009) exports:
- `PLAN_SENDERS`: the apps known by name, whose plans open without a question about who sent them, each `{ name, origin }`:
  `{ name: "Passager", origin: "http://localhost:3000" }` (Andy, 2026-12-31).
- `PLAN_WAIT_MS` (`10000`): how long, in milliseconds, the page waits for a plan. Claude's choice: a
  local app answers in well under a second, and 10 seconds allows for a slow computer.

### The REPL
`scripts/repl.js` gains a topic, `plan-handover`, with the module's functions, `PLAN_SENDERS`, and
examples: a plan message built, read from Passager's origin, and read from an unknown one.

## 4. Validation and errors
`planMessage`, and `readPlanMessage` for a plan message, throw on the first
problem, in this order:
1. `name` fails `checkName(name, "name of the plan handed over")` (`input-checks.md`): its message.
2. `text` isn't text (a string): `The plan handed over must be text, but got <the value>.`, the value
   shown with `describeValue` (`input-checks.md`).

## 5. Tests
In `plan-handover.test.js`, inside `describe("plan-handover", …)`:
- the three constants' exact values, since another app relies on them;
- `readyMessage()` and `planMessage(…)`: exactly the objects above;
- a `planMessage` read back from each known sender's origin gives its `sender`, `name` and `text`, and
  `isKnown` `true`;
- read from an unknown origin, `isKnown` is `false` and `sender` the origin: another site; a known origin
  with another port, `https` for `http`, or a `/` at the end; any origin with an empty list; and
  `"null"`, giving `a page with no address`;
- a real plan's `planToText` handed over and opened with `planFromText` gives the same `planToText`;
- `null`, from a known and an unknown origin, for: data that's `null`, `undefined`, text, a number or a list; no `type`; and
  `READY_TYPE`;
- extra properties are ignored, `sender` and `isKnown` in the data among them;
- each error of section 4, from both functions, and a bad `name` reported before a bad `text`, from
  a known and an unknown origin;
- `config/plan-senders.js`: at least one sender; each `name` passes `checkName`; each `origin` equals
  `new URL(origin).origin` and starts with `http://` or `https://`; no origin or name repeated;
  `PLAN_WAIT_MS` a whole number of at least 1.
