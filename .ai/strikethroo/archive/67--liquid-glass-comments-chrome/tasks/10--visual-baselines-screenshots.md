---
id: 10
group: "verification"
dependencies: [3, 4, 5, 6, 7, 8]
status: "completed"
created: 2026-12-17
skills:
  - playwright
  - docker
complexity_score: 4
execution_profile: "standard-implementation"
---
# Refresh visual baselines and capture review screenshots

## Objective
Regenerate the Docker visual baselines for the new look, inspect every changed image, and capture the light/dark (and reduced-transparency) screenshots the plan's Self Validation asks for.

## Skills Required
Playwright and Docker.

## Acceptance Criteria
- [x] `npm run test:visual:update` ran in Docker (never on the host) and every changed PNG in `tests/visual/__screenshots__/` was opened and inspected in both themes; the report lists each changed file with a one-line note of what changed and confirms nothing unrelated changed.
- [x] `npm run test:visual` exits 0 afterwards.
- [x] Screenshots saved under `.ai/strikethroo/plans/67--liquid-glass-comments-chrome/assets/` (light and dark): composer draft open with category picker and actions; thread with a reply and suggestion; appearance menu and file-tree context menu over code; status-bar keyboard shortcuts popover; a discard dialog or alert sheet; diff scrolled under toolbar and status strip with a stuck file header; and the same set (or a representative subset: composer, menu, toolbar/status) with `prefers-reduced-transparency: reduce` emulated via CDP `Emulation.setEmulatedMedia`.
- [x] A Playwright check records `getComputedStyle(...).backdropFilter === 'none'` on a saved thread card and `data-glass='frosted'` on the composer card in Chromium.
- [x] Any defect found (illegible text, aliased rim, content hidden under a strip) is reported with the screenshot path, not silently fixed in an unrelated way.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Follow the root `AGENTS.md` rules for the visual suite (Docker image matching `@playwright/test`).
- Use the webapp harness (`tests/webapp-steps/app.ts` `launchWebapp` options such as `theme`, `view`, `categories=commenting`, `guide=walkthrough`) or `npm run start:serve` for screenshots. Write any throwaway capture script to the session scratchpad, not the repo.

## Input Dependencies
Tasks 3–8.

## Output Artifacts
Refreshed baselines; screenshots in the plan's `assets/`.

## Implementation Notes
<details>
<summary>Detailed guidance</summary>

1. Build first: `npm run build:packages` if the visual scripts need built packages (check `package.json` `test:visual*`).
2. Compare old/new pairs with `git diff --stat tests/visual/__screenshots__` and open each changed image with the Read tool.
3. Test philosophy for this plan: write a few tests, mostly integration; no new tests for framework behaviour. This task adds no unit tests.
4. Do not commit.
</details>
