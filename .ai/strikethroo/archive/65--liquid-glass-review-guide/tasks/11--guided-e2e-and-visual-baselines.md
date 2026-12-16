---
id: 11
group: "e2e-visual"
dependencies: [7, 8, 9]
status: "completed"
created: 2026-12-16
skills:
  - playwright
  - testing
complexity_score: 6
complexity_notes: "Spans webapp, serve, and visual suites, but each change is a fixture or scenario update."
execution_profile: "standard-implementation"
---
# Update guided-mode e2e scenarios, fixtures, and visual baselines

## Objective
Move all e2e and visual fixtures to v2 guides and cover the new Guided mode end to end; refresh Docker visual baselines after inspection.

## Skills Required
Playwright/Cucumber; testing.

## Acceptance Criteria
- [ ] `tests/webapp/fixture-data.ts` guide fixture uses v2 with a file split across two chapters, an unclaimed hunk, and notes with checks. Other guide fixtures (`tests/screenshots`, `tests/ui-gallery`, `tests/recording`, `tests/serve`) use v2.
- [ ] `tests/webapp-features/10-guided-mode.feature` and its steps cover: chapter header (no overview panel, no status-bar HUD), next/prev via dock and ←/→, Partial file + Also in jump, Show full file toggle, inline note visible with distinct background, check toggling updates the counter, Journey/Checks sheet open/close with Esc, Everything else contains the unclaimed hunk.
- [ ] A scenario asserts the saved review.xml contains no check state.
- [ ] `14-color-contrast.feature` covers note and glass surfaces if it enumerates surfaces.
- [ ] `npm run test:e2e` and `npm run test:e2e:serve` exit 0.
- [ ] `npm run test:visual:update` run in Docker; every changed PNG inspected in light and dark; then `npm run test:visual` exits 0.

## Technical Requirements
Never run the `visual` project on the host. Use the Docker scripts.

## Input Dependencies
Tasks 7, 8, 9.

## Output Artifacts
Updated scenarios, fixtures, and baselines.

## Implementation Notes
<details>
Test philosophy: "write a few tests, mostly integration".
- Write tests for: custom business logic, critical user workflows, edge cases in core functionality, integration points, complex validation.
- Do not write tests for: third-party library behavior, simple CRUD, trivial getters/setters, obvious functionality.
- Combine related scenarios; favor critical-path coverage.

- Remove scenarios for deleted UI (overview panel, route HUD, overview dialog) rather than skipping them.
- If Chromium in CI/Docker takes the SVG glass path, check screenshots for rim aliasing and dark-mode halo; report problems back instead of masking them.
</details>
