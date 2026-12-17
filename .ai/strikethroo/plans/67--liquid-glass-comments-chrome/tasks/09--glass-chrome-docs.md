---
id: 9
group: "documentation"
dependencies: [3, 4, 5, 6, 7, 8]
status: "completed"
created: 2026-12-17
skills:
  - technical-writing
  - markdown
complexity_score: 3
execution_profile: "docs-and-config"
---
# Document the glass commenting and chrome

## Objective
Update the package and product docs to describe the new materials, tokens, layout inset and the relaxed field rule, and remove statements that are no longer true.

## Skills Required
Technical writing in Markdown and CSS comments.

## Acceptance Criteria
- [ ] `packages/react/AGENTS.md` (Design tokens and platform section) documents: the `glass-overlay` material and its text rule (glass label tokens, floats over code); the `composer` variant of `LiquidGlass` and its page-token text exception; the capsule control and chip tokens; the glass segmented control and capsule button variants; the toolbar strip, status strip and bottom content inset (next to the `--sr-content-inset-top` paragraph); the file header / hunk separator idiom; the relaxed field-boundary rule (replace the sentence saying the search field keeps its `control-border`); and removes mentions of any material or shadow token that tasks 5–7 deleted.
- [ ] The token contract comment at the top of `packages/react/src/styles.css` lists every token and utility added or removed by this plan.
- [ ] `docs/PRD.md`: one sentence in the UI description saying the comment composer, the chrome and the overlays use the same Liquid Glass material as the guide dock and sidebar, with frosted and solid fallbacks.
- [ ] Every token, utility, variant and file name the docs mention exists: `grep -n "<name>" packages/react/src/styles.css packages/react/src/components -r` finds each one (list the greps in your report).
- [ ] `npx prettier --check packages/react/AGENTS.md docs/PRD.md packages/react/src/styles.css` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Write in the existing style of `packages/react/AGENTS.md`: short, plain, actionable sentences; no historical notes, counts or line numbers.
- Do not edit the root `AGENTS.md`, README or Kenkeep-managed files.

## Input Dependencies
Tasks 3–8 (the implemented names).

## Output Artifacts
Updated docs.

## Implementation Notes
<details>
<summary>Detailed guidance</summary>

1. Run `git diff feature/66--liquid-glass-sidebar -- packages/react/src` to collect the actual new names (tokens, utilities, variants, CSS variables).
2. Verify each name before writing it. Report stale doc lines you removed.
3. No test task applies; this is documentation only.
4. Do not commit.
</details>
