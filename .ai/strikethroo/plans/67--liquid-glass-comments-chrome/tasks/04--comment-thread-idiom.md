---
id: 4
group: "commenting"
dependencies: [2]
status: "completed"
created: 2026-12-17
skills:
  - react
  - tailwindcss
complexity_score: 5
execution_profile: "standard-implementation"
---
# Comment threads in the glass idiom

## Objective
Restyle saved comment threads and the inline comment slot so threads stay solid content (no glass) but follow the glass idiom: inset cards with concentric radii, no hard `border-y` hairlines, tinted category chips, capsule actions and a rounded suggestion block.

## Skills Required
React components and Tailwind CSS tokens.

## Acceptance Criteria
- [x] `DiffViewer/InlineCommentSlot.tsx`: both branches (thread slot and composer slot, lines ~36 and ~43) drop `border-y border-separator`. The slot gives the composer card room to float (inset padding) and renders the thread as an inset solid card with a concentric radius.
- [x] The thread card's surface stays distinct from `guide-note` and from context lines; the existing distance check in `styles.tokens.test.ts` passes (update the pair if the thread surface token changes).
- [x] Thread cards have `backdrop-filter: none` (no glass in the content layer).
- [x] `Comments/CommentDisplay.tsx`, `ReplyDisplay.tsx`: replies separated by space or a soft inset divider, no full-width `border-t border-separator`; the reply composer area (line ~128) has no hard border.
- [x] `Comments/CommentHeader.tsx`: category label is a tinted chip (no outline); edit/delete/reply controls are glass capsules from task 2.
- [x] `Comments/SuggestionBlock.tsx`: rounded inset (`rounded-xl` or concentric with the card), no `border` outline and no `border-b` header bar; the "Suggested change" label is a quiet caption.
- [x] `Comments/SuggestionApplyControl.tsx`: Apply uses the capsule buttons.
- [x] All `data-testid`s (`comment-*`, `thread-*`, …), roles and ARIA unchanged.
- [x] Touched unit tests and `npm run test:unit --workspace @self-review/react` exit 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Do not edit composer files owned by task 3 (`ComposerCore`, `CommentInput`, `ComposerActions`, `CategorySelector`, `ReplyInput`, `SuggestionPanel`).
- Consume task 1/2 tokens and controls; do not add tokens unless the thread surface truly needs one (then add its contrast pairs).
- Thread text keeps page tokens (content layer).

## Input Dependencies
Tasks 1 and 2.

## Output Artifacts
Idiom-styled threads and slot, used by e2e/visual tasks.

## Implementation Notes
<details>
<summary>Detailed guidance</summary>

1. Read the listed files and the `bg-window/60` thread surface note in `packages/react/AGENTS.md` (inline guide notes section: notes must stay distinct from context lines and comment threads `window/60`). If you change the thread surface from `window/60`, update that pair in `styles.tokens.test.ts` and keep the distance check passing.
2. The slot spans the diff row grid; keep `indentClass` behaviour so cards align with the code column.
3. Category colors: reuse the chip approach from task 1.
4. Visual check with Playwright screenshots light/dark of a thread with a reply and a suggestion (webapp harness, `categories=commenting`). Do not regenerate baselines.
5. Do not commit. Format changed files.
</details>
