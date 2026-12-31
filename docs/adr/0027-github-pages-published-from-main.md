# 27. GitHub Pages shows the latest Transfer Designer, published from main

Date: 2026-12-31

## Status
Proposed (Andy, 2026-12-31: asked in a chat for the page to always show the latest version of the
tool, and only ever from `main`). Accepted by merging its pull request.

## Context
GitHub Pages is GitHub's free web hosting for a repository. Until now
https://andymsp.github.io/biomek-tools/ showed the tutorial, from a file put on the `gh-pages` branch
by hand on 2026-11-18, so it stayed at that version while `main` moved on.

## Decision
**Every merge into `main` publishes the site**, by a GitHub Actions workflow (steps GitHub runs on
its own computers), `.github/workflows/publish-pages.yml`. It runs the tests, builds, and publishes:

| Address | Page |
|---|---|
| https://andymsp.github.io/biomek-tools/ | the Transfer Designer |
| https://andymsp.github.io/biomek-tools/tutorial/ | the Transfer Designer Tutorial |

**Only `main` is ever published:**
- only a push to `main` starts the workflow; it has no button to run it by hand, since that button
  lets any branch be picked;
- it always builds `main` as it is at that moment, so re-running an old run can't bring back an old
  version;
- in the repository's settings, the `github-pages` environment allows only `main` to publish. This
  is what stops a branch whose own copy of the workflow was changed.

"Latest" means the latest `main`, not the latest release: the only release so far, v0.1.0, has no
Transfer Designer. The page shows its version at the bottom right, as every build does (ADR 0015).

Having the workflow push to the `gh-pages` branch was considered and set aside: it would keep a copy
of every build in the repository's history, and any branch or person that can push could change it.

## Consequences
- A merge is live a few minutes later, for everyone with the link. Merging is now also publishing.
- If the tests or the build fail, nothing is published and the site keeps its last version. This
  includes the time after a release until `package.json` has the next version (ADR 0015).
- The old address now opens the tool, not the tutorial.
- The site is as public as the repository, which already holds all of its code.
- The files given to the lab still come from GitHub Releases.
- The `gh-pages` branch is no longer used once the new site is live.
