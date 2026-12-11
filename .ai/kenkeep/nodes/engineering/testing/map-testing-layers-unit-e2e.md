---
type: map
title: Testing layers (unit + e2e)
description: >-
  Vitest unit suites for main, renderer, core and serve; Playwright webapp and
  serve e2e on every CI run; Electron e2e only on pushes to main and manual
  dispatch.
tags:
  - strikethroo
  - testing
  - layers
kk_schema_version: 3
kk_id: map-testing-layers-unit-e2e
kk_derived_from:
  - AGENTS.md
kk_relates_to:
  - map-self-review
kk_depends_on: []
kk_confidence: high
---
The app has two testing layers:

1. **Unit tests** (Vitest) — colocated `*.test.ts(x)` files. `npm run test:unit` runs four suites
   once: `vitest.config.main.ts` (Node, `src/main` and `src/preload`), `vitest.config.renderer.ts`
   (jsdom, `src/renderer` and `packages/react/src`), and the `test:unit` scripts of
   `@self-review/core` and `@self-review/serve`. `test:unit:main` and `test:unit:renderer` start
   watch mode. `test:coverage` collects v8 coverage for all four; no thresholds are configured.
2. **E2E tests** (Playwright) in three tiers:
   - **Webapp e2e** (Cucumber via playwright-bdd) — tests `@self-review/react` through a Vite dev
     server with fixtures. Run via `npm run test:e2e`. Runs in the CI `e2e` job on every CI run.
   - **Serve e2e** — Playwright specs in `tests/serve` against the built HTTP CLI. Run via
     `npm run test:e2e:serve`. Runs in the CI `e2e` job; the serve/desktop comparison skips there
     without a packaged app.
   - **Electron e2e** (Cucumber) — tests Electron-specific behavior (XML output, resume, error
     handling, welcome screen, expand context, find-in-page, quit and save recovery). Requires
     packaging + xvfb, and in the dev container the `xauth` and `libgtk-3-0` apt packages. Run via
     `npm run test:e2e:electron`. Runs in the CI `electron-e2e` job on pushes to `main` and
     `workflow_dispatch`, never on pull requests; that job also reruns the serve specs with
     `SELF_REVIEW_REQUIRE_DESKTOP=1`.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../../AGENTS.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review](../../app/map-self-review.md)
<!-- kk:related:end -->
