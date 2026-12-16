---
id: 2
group: "window-chrome"
dependencies: []
status: "completed"
created: 2026-12-17
skills:
  - electron
complexity_score: 3
---
# Opaque macOS window without the legacy sidebar vibrancy

## Objective
Remove `vibrancy: 'sidebar'` and the clear background from the macOS window options, so the window paints the opaque palette background on every platform and the in-window glass replaces the legacy sidebar material (WWDC25: "the legacy sidebar material is no longer necessary").

## Skills Required
Electron `BrowserWindow` options and their Vitest unit tests.

## Acceptance Criteria
- [ ] `windowChromeOptions('darwin', dark)` returns `titleBarStyle: 'hiddenInset'`, the same `trafficLightPosition`, no `vibrancy`, and `backgroundColor` equal to `chromePalette(dark).background`.
- [ ] The theme-change path (around the comment "The window stays clear for vibrancy") sets the macOS background color to the palette background, as for Linux, and does not touch the title bar overlay on macOS.
- [ ] Doc comments in `src/main/window-chrome.ts` no longer describe vibrancy or a clear window.
- [ ] `src/main/window-chrome.test.ts` asserts the new macOS options and theme update.
- [ ] Verification: `npx vitest run --config vitest.config.main.ts src/main/window-chrome.test.ts src/main/window-chrome.tokens.test.ts` exits 0, and `npm run typecheck` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
`src/main/window-chrome.ts`, `src/main/window-chrome.test.ts`. Search `src/` for other uses of `CLEAR_BACKGROUND` or vibrancy with `grep -rn "vibrancy\|CLEAR_BACKGROUND" src`.

## Input Dependencies
None.

## Output Artifacts
An opaque macOS window. Task 3 removes `mac:bg-transparent` and `mac:material` from `Layout.tsx`, which relied on the clear window.

## Implementation Notes
<details>
<summary>Details</summary>

Work in `/home/e0ipso/.t3/worktrees/self-review/liquid-glass-sidebar`. Do not commit. Format only changed files.

1. TDD: change the existing macOS expectations in `window-chrome.test.ts` first (the test at "expect(options.vibrancy).toBe('sidebar')" and the one commented "An opaque background would cover the sidebar vibrancy"), run them, see them fail, then change the code.
2. Delete `CLEAR_BACKGROUND` if nothing uses it after the change.
3. Do not change `TOOLBAR_HEIGHT`, `CHROME_PALETTE` or Linux behavior.
4. This cannot be run on macOS here; the unit tests are the evidence.
</details>
