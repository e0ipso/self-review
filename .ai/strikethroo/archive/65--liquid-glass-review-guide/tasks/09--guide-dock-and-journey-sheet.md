---
id: 9
group: "guide-dock"
dependencies: [5, 6, 8]
status: "completed"
created: 2026-12-16
skills:
  - react
  - accessibility
complexity_score: 7
complexity_notes: "Dock, morphing sheet, toolbar counter and keyboard handling share one state machine; splitting would duplicate wiring."
execution_profile: "complex-architecture"
---
# Floating Liquid Glass dock and Journey/Checks sheet

## Objective
Add `GuideDock.tsx` and `GuideJourneySheet.tsx` in `packages/react/src/components/`: a bottom-center glass dock with chapter navigation and a sheet that morphs up showing Review journey or Review checks, plus a toolbar checks counter and keyboard navigation.

## Skills Required
React; accessibility and focus management.

## Acceptance Criteria
- [ ] Dock layout: `Journey ^ | ‹ 1 [2 Short] 3 4 ›`, bottom-center of the diff viewport, using `<LiquidGlass>`; active chapter lens is a plain translucent tint with spring transition (no nested filter).
- [ ] Sheet morphs from the dock using `<LiquidGlass>` (48% tint, 5.5px blur, 8.5px bezel) and passes `active={false}` when closed.
- [ ] Journey tab: overview Markdown + Mermaid (reuse `GuideOverviewContent`) and the chapter list; clicking a chapter activates it and closes the sheet.
- [ ] Checks tab: every check with its state, toggles, and a jump button that activates the chapter and scrolls/focuses the note row id from task 8.
- [ ] Toolbar shows a compact "checked/total" button that opens the Checks tab; hidden when the guide has no checks or mode is flat.
- [ ] Keyboard: ←/→ previous/next chapter when no text input/editable has focus; Esc closes the sheet and restores focus to the opener; `aria-expanded`, `aria-controls`, landmark/region labels present.
- [ ] Diff content is not hidden under the dock (bottom inset added to the scroller).
- [ ] Renderer tests cover open/close, tab switching, keyboard nav, and jump-to-note; renderer vitest run, lint and `npm run typecheck:packages` exit 0.

## Technical Requirements
Reduced motion disables spring morphs. Strings in localization files. Reuse existing review-shortcut suppression helpers for text inputs.

## Input Dependencies
Tasks 5, 6, 8 (and 3 for state).

## Output Artifacts
Dock and sheet components.

## Implementation Notes
<details>
- Mount the dock from the same component that renders the Chapter Stage so both Electron and serve get it.
- Toolbar file: `packages/react/src/components/Toolbar.tsx`.
- Reference: prototype.html dock/sheet markup and transitions; prototype-dark.png.
- Mermaid stays inside the existing isolated MermaidBlock; do not loosen its config.
</details>
