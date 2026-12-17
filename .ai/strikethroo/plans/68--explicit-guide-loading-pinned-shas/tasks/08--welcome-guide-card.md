---
id: 8
group: "desktop"
dependencies: [5]
status: "completed"
created: 2026-12-17
skills:
  - react
  - electron
complexity_score: 6
execution_profile: "standard-implementation"
---
# Welcome screen guide card with Browse…

## Objective
Replace the Git Mode card on the Welcome screen with a guide card whose Browse… button opens a native file dialog, and load the picked guide with the CLI's validation.

## Skills Required
React (shadcn/ui) and Electron IPC security.

## Acceptance Criteria
- [ ] `src/renderer/components/WelcomeScreen.tsx`: the Git Mode card is replaced by a guide card with a Browse… button (shadcn/ui), short explanatory text, and an inline error area. No drag-and-drop.
- [ ] New IPC channels in `src/shared/ipc-channels.ts` and preload methods in `src/preload/preload.ts`: one opens a native open-file dialog filtered to `.xml`; one starts the guide review. Main accepts only a path its own dialog returned (authorization record modeled on `DirectorySelection.authorize`) and keeps the IPC peer checks; any other path is rejected.
- [ ] Main runs the task-5 guide-open function and loads the review through the existing replacement-readiness path. Errors (`GuideModeError` messages) show on the card.
- [ ] English and Spanish strings (`src/shared/spanish-shell.ts`).
- [ ] `tests/features/11-welcome-screen.feature` and steps updated for the guide card; unit tests cover authorization rejection of a non-dialog path.
- [ ] ui-gallery welcome capture updated. If the visual suite covers the Welcome screen, refresh baselines only with `npm run test:visual:update` (Docker) and inspect the images.
- [ ] Verification: `npx vitest run --config vitest.config.main.ts src/main` and `npx vitest run --config vitest.config.renderer.ts` pass; `npm run typecheck` and `npm run lint` exit 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
No `nodeIntegration`, no renderer `require()`, no browser storage. Copy the directory flow: `DIALOG_PICK_DIRECTORY`, `DirectorySelection.authorize`, `REVIEW_START_DIRECTORY`.

## Input Dependencies
Task 5: the desktop guide-open function.

## Output Artifacts
Welcome guide card.

## Implementation Notes
<details>
<summary>Details</summary>

- Find the directory flow with `rg -n "DIALOG_PICK_DIRECTORY|REVIEW_START_DIRECTORY|DirectorySelection" src`. Mirror each piece: channel constants, preload bridge, main handler with dialog + authorization, start handler that consumes the authorization once.
- The renderer adapter type for `electronAPI` lives in `src/renderer` / `src/shared`; extend it.
- Keep the Remote and Directory cards unchanged.
- Feature file: replace Git Mode card assertions with guide card presence and Browse… button; Electron e2e may stub the dialog the way the directory scenario does.
</details>
