---
id: 5
group: "verification"
dependencies: [3, 4]
status: "completed"
created: 2026-12-17
skills:
  - playwright
  - visual-regression
complexity_score: 4
---
# Visual baselines and review screenshots

## Objective
Refresh the Docker visual baselines for the new sidebar after inspecting every changed image, make the webapp and serve e2e suites pass, and capture the light and dark review screenshots that the plan's Self Validation lists.

## Skills Required
Playwright (e2e and screenshots) and Docker visual regression.

## Acceptance Criteria
- [ ] `npm run test:e2e` and `npm run test:e2e:serve` pass (fix only selectors or steps that this plan's style changes broke; never weaken an assertion about behavior).
- [ ] `npm run test:visual:update` ran in Docker. Every changed PNG in `tests/visual/__screenshots__/` was opened and inspected in both themes; none shows clipped text, a missing rim, a visible 1 px separator, or a pane that overlaps the toolbar.
- [ ] `npm run test:visual` passes after the update.
- [ ] Review screenshots (1280×800, light and dark) are saved in `/home/e0ipso/.t3/worktrees/self-review/liquid-glass-sidebar/test-results/sidebar-glass/`: guided chapter 1, guided chapter 2, flat with a selected file, list scrolled under the header fade, collapsed sidebar, reduced transparency. A script, kept outside the repository's tracked files or in `test-results/`, produced them.
- [ ] In the same session, `document.querySelector('[data-variant="sidebar"]').dataset.glass` was `frosted` (normal) and `solid` (with `reducedTransparency: 'reduce'`), and the pane contained no `feDisplacementMap`.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
`tests/visual/visual.spec.ts`, `tests/visual/run-in-docker.mjs`, `tests/webapp/main.tsx` (the harness), `tests/webapp-features/`, `tests/webapp-steps/`, `playwright.config.ts`.

## Input Dependencies
Tasks 3 and 4.

## Output Artifacts
Updated baselines and screenshots for the PR and the final report.

## Implementation Notes
<details>
<summary>Details</summary>

Work in `/home/e0ipso/.t3/worktrees/self-review/liquid-glass-sidebar`. Do not commit.

1. Never run the `visual` project on the host; use only the npm scripts (Docker). Docker is rootless here.
2. For the review screenshots, start the webapp harness the way `playwright.config.ts` does (look at its `webServer` entry) and drive it with a small Playwright script (`@playwright/test` is installed; use `chromium.launch()` directly). The `guide-chapter` visual test shows how to load a guide fixture.
3. Test philosophy for any test changes: write a few tests, mostly integration; test behavior, not static styles; do not test framework functionality.
</details>
