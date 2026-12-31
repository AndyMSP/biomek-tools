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

- **Only listed apps are listened to** (`config/plan-senders.js`), by the address the browser says
  a message came from, and only the page that opened the tab.
- **The app must address the plan to the Transfer Designer's website only**, so if another page is
  in the tab, the browser doesn't deliver it.
- **A plan already here is never replaced without asking.**
- **The mark makes a failure visible.** Without it, a plan that never arrived would leave the browser
  copy of an older plan on screen, easily taken for the one just sent.

## Consequences
- The plan isn't uploaded, saved as a file or kept in the browser's history. Once opened, it's in the
  Transfer Designer's browser copy, like any plan (ADR 0010).
- It doesn't work from a published preview of the app, whose address isn't listed and which the
  viewer doesn't let open a connected tab, nor with a Transfer Designer opened as a file on the
  computer.
- Listing `http://localhost:3000` trusts whatever runs at that address on the user's own computer.
  The most it could do is offer a plan, which is checked like any file.
- The messages are now a contract with another app: changing them means changing both.
- Changes made in the Transfer Designer don't go back to the app.
