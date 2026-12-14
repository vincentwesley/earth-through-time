> Update at the end of any session that changed state. Keep it lean.

# Earth Through Time: next session

## Status
- Status: In review
- Updated: 2026-12-14
- This session: UX and design pass (Vin asked to go past Done when), draft PR on branch `claude/project-thread-clp19n` (stacked on the docs PR #11): loading progress + retry, geologic timeline strip, era and period span, 10 Myr steps, speed, active jump point with a note, latitude chart (PLAN #4), first-run hint, keyboard shortcuts and a keyboard-usable globe, screen-reader announcements. typecheck, lint, 39 unit tests, build pass; e2e (3 new tests) and screenshots not run: no browser in the cloud.
- Next step: run the e2e suite and look at the page in a browser (dark, light, 375px) before merging the UX PR.
- Waiting on Vin: look over and merge the UX draft PR (it includes #11); Cloudflare Pages (HANDOVER.md step 1); merge or close Dependabot PR #10; decide whether `dependabot.yml` stays (CLAUDE.md says no Dependabot).

## Before anything
1. Read this file, `docs/HANDOVER.md` (owner steps, Actions status) and `docs/PLAN.md`.
2. `npm ci --ignore-scripts`, then the checks below.

## How to work here
- Checks: `npm run typecheck && npm run lint && npm test && npm run build && PW_CHROMIUM=/opt/pw-browsers/chromium npm run test:e2e`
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
