# kenkeep Index: engineering / testing

↑ Parent: [engineering](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Both e2e projects run in the dev container; the Electron tier needs two apt packages**](practice-run-the-webapp-e2e-project-in-the-dev-container.md) to learn about: npm run test:e2e and npm run test:e2e:electron both pass in the container once xauth and libgtk-3-0 are installed. #testing #e2e #playwright #devcontainer
- Open [**Fix the root cause in tests, never write test-specific code in production**](practice-fix-the-root-cause-in-tests-never-write-test-specific-code-in-production.md) to learn about: No environment detection, no conditional test bypasses; green tests must mean the code actually works. #strikethroo #testing #root-cause
- Open [**Drive resizable panels through the imperative handle in jsdom**](practice-drive-resizable-panels-through-the-imperative-handle-in-jsdom.md) to learn about: react-resizable-panels needs a ResizeObserver stub under jsdom and never fires onResize there. #testing #jsdom #react #panels
- Open [**Install Playwright's Chromium and its system libraries before the first e2e run**](practice-install-playwright-chromium-and-its-system-libraries-before-the-first-e2e-run.md) to learn about: A fresh container needs npx playwright install chromium plus sudo npx playwright install-deps chromium, or Chromium fails on libnspr4.so. #testing #e2e #playwright #devcontainer #setup
- Open [**Scrub git's repository env vars before spawning git in tests**](practice-scrub-git-repository-env-vars-before-spawning-git-in-tests.md) to learn about: Git's hook environment outranks cwd and git -C; packages/core/vitest.setup.ts strips it so suites stay hermetic. #testing #git #hooks #hermetic-tests

## Components (what exists)
- Open [**Testing layers (unit + e2e)**](map-testing-layers-unit-e2e.md) to learn about: Vitest unit suites for main, renderer, core and serve; Playwright webapp and serve e2e on every CI run; Electron e2e only on pushes to main and manual dispatch. #strikethroo #testing #layers
- Open [**Color-contrast BDD feature runs axe in a real browser**](map-color-contrast-bdd-feature-runs-axe-in-a-real-browser.md) to learn about: tests/webapp-features/14-color-contrast.feature enforces WCAG AA text contrast in both themes; the jsdom axe tests disable that rule. #accessibility #contrast #e2e #axe #theming

## By topic

### #testing
- Open [**Both e2e projects run in the dev container; the Electron tier needs two apt packages**](practice-run-the-webapp-e2e-project-in-the-dev-container.md) — npm run test:e2e and npm run test:e2e:electron both pass in the container once xauth and libgtk-3-0 are installed.
- Open [**Install Playwright's Chromium and its system libraries before the first e2e run**](practice-install-playwright-chromium-and-its-system-libraries-before-the-first-e2e-run.md) — A fresh container needs npx playwright install chromium plus sudo npx playwright install-deps chromium, or Chromium fails on libnspr4.so.
- Open [**Testing layers (unit + e2e)**](map-testing-layers-unit-e2e.md) — Vitest unit suites for main, renderer, core and serve; Playwright webapp and serve e2e on every CI run; Electron e2e only on pushes to main and manual dispatch.
### #e2e
- Open [**Both e2e projects run in the dev container; the Electron tier needs two apt packages**](practice-run-the-webapp-e2e-project-in-the-dev-container.md) — npm run test:e2e and npm run test:e2e:electron both pass in the container once xauth and libgtk-3-0 are installed.
- Open [**Install Playwright's Chromium and its system libraries before the first e2e run**](practice-install-playwright-chromium-and-its-system-libraries-before-the-first-e2e-run.md) — A fresh container needs npx playwright install chromium plus sudo npx playwright install-deps chromium, or Chromium fails on libnspr4.so.
- Open [**Color-contrast BDD feature runs axe in a real browser**](map-color-contrast-bdd-feature-runs-axe-in-a-real-browser.md) — tests/webapp-features/14-color-contrast.feature enforces WCAG AA text contrast in both themes; the jsdom axe tests disable that rule.
### #devcontainer
- Open [**Both e2e projects run in the dev container; the Electron tier needs two apt packages**](practice-run-the-webapp-e2e-project-in-the-dev-container.md) — npm run test:e2e and npm run test:e2e:electron both pass in the container once xauth and libgtk-3-0 are installed.
- Open [**Install Playwright's Chromium and its system libraries before the first e2e run**](practice-install-playwright-chromium-and-its-system-libraries-before-the-first-e2e-run.md) — A fresh container needs npx playwright install chromium plus sudo npx playwright install-deps chromium, or Chromium fails on libnspr4.so.
- Open [**Install libgtk-3-0, never libgtk-3-0t64**](../build-and-release/practice-install-libgtk-3-0-never-libgtk-3-0t64.md) — libgtk-3-0 is virtual on the Ubuntu 26.04 CI runner but installs through Provides; the t64 spelling breaks the Debian 12 dev container.
### #playwright
- Open [**Both e2e projects run in the dev container; the Electron tier needs two apt packages**](practice-run-the-webapp-e2e-project-in-the-dev-container.md) — npm run test:e2e and npm run test:e2e:electron both pass in the container once xauth and libgtk-3-0 are installed.
- Open [**Install Playwright's Chromium and its system libraries before the first e2e run**](practice-install-playwright-chromium-and-its-system-libraries-before-the-first-e2e-run.md) — A fresh container needs npx playwright install chromium plus sudo npx playwright install-deps chromium, or Chromium fails on libnspr4.so.
### #strikethroo
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**POST_PLAN hook**](../../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.
### #accessibility
- Open [**Color-contrast BDD feature runs axe in a real browser**](map-color-contrast-bdd-feature-runs-axe-in-a-real-browser.md) — tests/webapp-features/14-color-contrast.feature enforces WCAG AA text contrast in both themes; the jsdom axe tests disable that rule.
### #axe
- Open [**Color-contrast BDD feature runs axe in a real browser**](map-color-contrast-bdd-feature-runs-axe-in-a-real-browser.md) — tests/webapp-features/14-color-contrast.feature enforces WCAG AA text contrast in both themes; the jsdom axe tests disable that rule.
### #contrast
- Open [**Color-contrast BDD feature runs axe in a real browser**](map-color-contrast-bdd-feature-runs-axe-in-a-real-browser.md) — tests/webapp-features/14-color-contrast.feature enforces WCAG AA text contrast in both themes; the jsdom axe tests disable that rule.
### #git
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](../git-workflow/practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Commitlint rejects agent attribution in the message and the author email**](../git-workflow/practice-strip-agent-attribution-from-commit-messages.md) — Any Co-authored-by trailer or AI tool attribution fails commit-msg; so does an author email carrying an assistant keyword.
- Open [**Scrub git's repository env vars before spawning git in tests**](practice-scrub-git-repository-env-vars-before-spawning-git-in-tests.md) — Git's hook environment outranks cwd and git -C; packages/core/vitest.setup.ts strips it so suites stay hermetic.
### #hermetic-tests
- Open [**Scrub git's repository env vars before spawning git in tests**](practice-scrub-git-repository-env-vars-before-spawning-git-in-tests.md) — Git's hook environment outranks cwd and git -C; packages/core/vitest.setup.ts strips it so suites stay hermetic.
### #hooks
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**PRE_TASK_ASSIGNMENT hook**](../../planning/assignment/map-pre-task-assignment-hook.md) — Match task skills and domain to available agents in the active harness.
### #jsdom
- Open [**Drive resizable panels through the imperative handle in jsdom**](practice-drive-resizable-panels-through-the-imperative-handle-in-jsdom.md) — react-resizable-panels needs a ResizeObserver stub under jsdom and never fires onResize there.
### #layers
- Open [**Testing layers (unit + e2e)**](map-testing-layers-unit-e2e.md) — Vitest unit suites for main, renderer, core and serve; Playwright webapp and serve e2e on every CI run; Electron e2e only on pushes to main and manual dispatch.
### #panels
- Open [**Restore collapsed panels inside flushSync**](../../app/ui/interactions/practice-restore-collapsed-panels-inside-flushsync.md) — react-resizable-panels' expand() only writes to its store; flush the render before measuring rects.
- Open [**Drive resizable panels through the imperative handle in jsdom**](practice-drive-resizable-panels-through-the-imperative-handle-in-jsdom.md) — react-resizable-panels needs a ResizeObserver stub under jsdom and never fires onResize there.
### #react
- Open [**Restore collapsed panels inside flushSync**](../../app/ui/interactions/practice-restore-collapsed-panels-inside-flushsync.md) — react-resizable-panels' expand() only writes to its store; flush the render before measuring rects.
- Open [**Drive resizable panels through the imperative handle in jsdom**](practice-drive-resizable-panels-through-the-imperative-handle-in-jsdom.md) — react-resizable-panels needs a ResizeObserver stub under jsdom and never fires onResize there.
- Open [**@self-review/react package**](../../packages/architecture/boundaries/map-self-review-react-package.md) — Embeddable React UI layer: diff viewer, file tree, commenting, syntax highlighting.
### #root-cause
- Open [**Fix the root cause in tests, never write test-specific code in production**](practice-fix-the-root-cause-in-tests-never-write-test-specific-code-in-production.md) — No environment detection, no conditional test bypasses; green tests must mean the code actually works.
### #setup
- Open [**Install Playwright's Chromium and its system libraries before the first e2e run**](practice-install-playwright-chromium-and-its-system-libraries-before-the-first-e2e-run.md) — A fresh container needs npx playwright install chromium plus sudo npx playwright install-deps chromium, or Chromium fails on libnspr4.so.
### #theming
- Open [**Scope styles and dark mode via the .self-review wrapper div**](../../packages/styling/practice-scope-styles-and-dark-mode-via-the-self-review-wrapper-div.md) — All overrides are prefixed .self-review; dark class toggles on the wrapper, not html.
- Open [**Pass portalContainer to all Radix/shadcn portal components**](../../packages/styling/practice-pass-portalcontainer-to-all-radix-shadcn-portal-components.md) — Portals must render inside the .self-review subtree to inherit dark-mode variables; read the container with usePortalContainer().
- Open [**Color-contrast BDD feature runs axe in a real browser**](map-color-contrast-bdd-feature-runs-axe-in-a-real-browser.md) — tests/webapp-features/14-color-contrast.feature enforces WCAG AA text contrast in both themes; the jsdom axe tests disable that rule.