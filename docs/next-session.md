> Update at the end of any session that changed state. Keep it lean.

# Earth Through Time: next session

## Status
- Status: In review
- Updated: 2026-12-29
- 29 Dec (builder, Inbox 549): with a phone's text turned up (150% and more) on a 360px screen the page grew past the screen (its grid let the widest word set the width), and at 200% the time readout, slider, period bands and scale ran off the edge. Fixed in src/style.css (minmax(0, 1fr), the scale wraps, a block for very large text at the end); test e2e/text-size.spec.ts. Reading-help spacing at 320px and a Tab / Shift+Tab walk: fine. 46 unit, 60 e2e.
- 27 Dec (builder, Inbox 399): with a Windows contrast theme on, the chosen moment, the plate-boundaries switch and the chosen logo size looked like the rest, and the coloured geologic timeline was gone; redrawn with the theme's own colours at the end of src/style.css and src/brand/logo.css (test in e2e/logo.spec.ts). Anything new that is only a background or a shadow needs a line there.
- This session (23 Dec, builder, second bug-hunt pass on the same draft #17): a link with an unknown `?place=` or an unreadable or off-plate `?pin=` opened Singapore but kept the bad value in the address, so the next shared link carried it; the address now says what the page shows. `?pin=1,2,3` is no longer read as 1,2. The latitude chart also stops scrubbing if the browser takes its pointer away (lostpointercapture). 46 unit, 56 e2e. Also (25 Dec): the README opens with where to run it, the stage and a picture. The site's headers ask browsers to always use HTTPS.
- 22 Dec night (builder, Builder Inbox Order 127): the address bar stopped following the slider on a fast drag in Safari (it throws after 100 history.replaceState calls in 30 s; every input event wrote one). URL updates are now coalesced (first at once, then at most every 350 ms, last always lands, flushed on pagehide): `urlWriter` in `src/url.ts`, `tests/url.test.ts`, a new e2e. Pipeline read: no findings. Demo GIF was already in main.
- Earlier: `.devpulse.json` gives the DevPulse hub a cover picture (an existing README screenshot). Earlier today every open PR was merged into `main`, so the code is complete.
- Next step: nothing in code. Done when needs only the live URL (Cloudflare Pages).
- Waiting on Vin: Cloudflare Pages (HANDOVER.md, Cloudflare Pages step); decide whether `dependabot.yml` stays (CLAUDE.md says no Dependabot).

## Before anything
1. Read this file, `docs/HANDOVER.md` (owner steps, Actions status) and `docs/PLAN.md`.
2. `npm ci --ignore-scripts`, then the checks below.

## How to work here
- Checks: `npm run typecheck && npm run lint && npm test && npm run build && PW_CHROMIUM=/opt/pw-browsers/chromium npm run test:e2e` (add `--timeout=150000` under load). If no Chromium is preinstalled, `npm i @sparticuz/chromium playwright-core --ignore-scripts` in a folder outside the repo gives one (`executablePath()` unpacks it to /tmp/chromium).
- Data: `pipeline/README.md`. Never hand-edit `public/frames/`.
- One branch and one PR per milestone; self-merge via `gh api` (see CLAUDE.md).

## Current state
- Milestone 1 (MVP) merged to `main` (#4).
- Milestone 2 (plate boundaries: `boundaries.bin`, toggle + legend, `?b=1`) merged to `main` (#6).
- Milestone 3 (pins anywhere: place picker, tap-to-drop at Today, `lookup.bin`) merged to `main` (#7).

- Vin's Atelier logo + studio credits are on `main` (`src/brand/`, `e2e/logo.spec.ts`).
- UX pass (draft PR, 2026-12-14): pure helpers in `src/data/latitude.ts` (chart), `src/data/loader.ts` (progress), `src/keys.ts` (shortcuts), `src/prefs.ts` (localStorage; key `theme` must never change, new keys use `ett.`). Tests: `tests/ux.test.ts`, `tests/prefs.test.ts`.

## Known gaps
1. Owner: connect Cloudflare Pages (HANDOVER.md).
2. Done when still needs the live URL and a demo GIF (README has screenshots). No new milestones: the project stops at Done when.
- Rule conflict for the owner: CLAUDE.md says zero Actions / no Dependabot, but main has `dependabot.yml` and an inlined CI that runs. Not touched; owner to decide.
- CI: `.github/workflows/ci.yml` is inlined and passes (last runs 2026-12-11). `dependabot.yml` exists and opened PR #10.
- 2026-11-17 hygiene sweep: qa-output/ gitignored, dependabot added.
- 2026-11-17: logo spec waits for the --logo-x transition before measuring (15s polls).
- 2026-11-18: re-copied kit tokens.css per UPGRADING.md (credits.css still older kit; needs markup change). e2e needs --timeout=150000 under load: software-GL axe/logo specs exceed 30s. 2026-11-18: credits.css re-copied + inline firefly styles removed (UPGRADING step 6).
