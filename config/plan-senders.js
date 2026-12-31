// plan-senders.js — the apps the transfer designer knows by name when they hand it a plan, and how
// long it waits for one.
//
// A plan may come from any address (Andy, 2026-12-31; ADR 0028). PLAN_SENDERS lists the apps whose
// plans open without a question about who sent them, each with its `name`, as messages show it, and its
// `origin`: the start of the address it runs at (scheme, host and port), exactly as the browser gives
// it, with no "/" at the end. http://127.0.0.1:3000 isn't http://localhost:3000. For a plan from any
// other address, the page shows the address and asks first. Passager is Andy's cell passaging app,
// which runs on his own computer (Andy, 2026-12-31).
// PLAN_WAIT_MS is how long, in milliseconds, the page waits for a plan before saying none arrived.
// Claude's choice (2026-12-31): a local app answers in well under a second, and 10 seconds allows for
// a slow computer. It must be a whole number of at least 1.
// The plan-handover module's tests check this file (plan-handover.md, section 5). Data only (ADR 0009).

export const PLAN_SENDERS = [{ name: "Passager", origin: "http://localhost:3000" }];

export const PLAN_WAIT_MS = 10000;
