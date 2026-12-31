# 28. Another app hands a plan to the Transfer Designer tab it opens

Date: 2026-12-31

## Status
Proposed (Andy, 2026-12-31: asked for a link in his Passager app that opens the Transfer Designer with
a plan loaded, and chose the window-to-window way; written in the hands-off workflow, so it stands
as a proposal until he merges its pull request).

## Context
Passager, Andy's separate cell passaging app, builds plans with the transfer designer's logic. Until
now the only way to look at one in the Transfer Designer was to save it as a plan file and open it.
Passager runs on Andy's computer (`http://localhost:3000`); the Transfer Designer is a public website
(ADR 0027). A plan can hold unpublished experiment details.

Two ways were compared:
- **Inside the link:** the plan, compressed, after the `#` of the address. That part of an address
  isn't sent to the website, and it works from anywhere. But the whole address, plan included, stays
  in the browser's history even after the page removes it from the address bar (tested in Chromium,
  2026-12-31), and history may be synced to the user's browser account.
- **Window to window:** a page may send data to a tab it opened itself (the browser's
  `postMessage`). The plan goes from one tab's memory to the other's.

## Decision
**Window to window** (Andy, 2026-12-31). The app opens the Transfer Designer at an address ending in a
mark, `#receive-plan`; the Transfer Designer says it's ready; the app sends the plan as a plan
file's text (ADR 0010), which is checked as an opened file is. `plan-handover.md` gives the messages.

- **An app may be at any address** (Andy, 2026-12-31: "I'd like it to work from anywhere"), but only the
  page that opened the tab is listened to. Known apps (`config/plan-senders.js`; Passager at
  `http://localhost:3000`) are called by name, and any other by the address the browser says the plan
  came from, so the message on opening a plan shows where it came from. Two safeguards were specified first and
  dropped (Andy, 2026-12-31): accepting only listed addresses, since each new one would need a merge, and
  a question before opening a plan from an unknown one, since the risk is too small for it (below).
- **The app must address the plan to the Transfer Designer's website only**, so if another page is
  in the tab, the browser doesn't deliver it.
- **A plan already here is never replaced without asking.**
- **The mark makes a failure visible.** Without it, a plan that never arrived would leave the browser
  copy of an older plan on screen, easily taken for the one just sent.

## Consequences
- The plan isn't uploaded, saved as a file or kept in the browser's history. Once opened, it's in the
  Transfer Designer's browser copy, like any plan (ADR 0010).
- It needs a browser that lets the app open a tab connected to it. A claude.ai artifact's viewer isn't
  expected to: its guide says `window.open` fails for most viewers. There, the plan file and Open remain.
- Any website can open the Transfer Designer and offer it a plan. It can't read
  anything, the plan is checked like any file, and one already open isn't replaced without asking. What's left
  is a user taking such a plan for their own, which the address in the message guards against (not perfectly: the plan's
  name before it is the sender's own text).
- The messages are now a contract with another app: changing them means changing both.
- Changes made in the Transfer Designer don't go back to the app.
