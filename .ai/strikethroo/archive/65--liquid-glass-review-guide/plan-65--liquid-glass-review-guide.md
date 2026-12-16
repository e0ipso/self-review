---
id: 65
summary: "Replace the review guide with v2 sub-file slicing, inline diff insights, Chapter Stage, and a Clear Meniscus Liquid Glass floating dock"
created: 2026-12-16
---

# Plan: Liquid Glass Review Guide & Sub-File Walkthroughs

## Original Work Order

> OK, looks great. $st-create-plan to implement the new review guide with the implementation of this prototype. Pay attention at the approved look and performance + the new inline notes (but don't make them the same bg as the context hunks)

## Plan Clarifications

| Question | Answer |
| --- | --- |
| Should the new review guide maintain backwards compatibility with existing `urn:self-review-guide:v1` guide XML files? | Replace v1 with v2 only — drop v1 schema support and require v2 guides. |
| How should Guided mode replace the current guide layout inside `self-review`? | Full replacement in Guided mode — show one chapter at a time (Chapter Stage), remove the top overview panel and status-bar Guide HUD in favor of the floating Liquid Glass dock + Journey/Checks sheet, and keep the left file sidebar collapsible as today. |
| Resolved scope confirmation (v2-only schema, Chapter Stage full replacement, distinct surface background for inline notes, Clear Meniscus 2-primitive GPU glass with Pure CSS/reduced-transparency fallbacks, skill and doc updates). | Confirmed. |

## Executive Summary

This plan replaces `self-review`'s file-level, scroll-wall review guide with a native macOS-inspired guided walkthrough built around four pillars: a `urn:self-review-guide:v2` XML schema that splits diffs across chapters at the sub-file slice level, line-anchored inline insights with session-local verification checks, a focused Chapter Stage layout, and a compositor-optimized **Clear Meniscus** Liquid Glass floating dock with a morphing Journey/Checks sheet.

The current guide forces each file into a single group, dumps all groups into one continuous scroll beneath a top-of-diff overview panel, and relies on a cramped status-bar HUD and centered modal dialog. By moving to sub-file slices, reviewers can read conceptually related hunks from a large file together without unrelated noise, while any unclaimed hunks are automatically swept into the implicit trailing **Everything else** chapter so nothing in the diff is ever hidden. Anchoring quiet, borderless insights and local verification prompts directly between diff lines (on a distinct surface background that never blends into context hunks) keeps orientation right where the reviewer's eyes already are.

Replacing the top overview panel and status-bar HUD with a compact native chapter header and a floating Clear Meniscus dock gives the diff viewport immediate vertical breathing room and a tactile, modern macOS feel in both Electron and `self-review-serve`, while preserving strict 60–120fps scroll performance, WCAG AA token contrast, and graceful non-Chromium/accessibility fallbacks.

## Context

### Current State vs Target State

| Current State | Target State | Why? |
| --- | --- | --- |
| `urn:self-review-guide:v1` assigns each diff file to at most one `<group>` with a single plain-text file description. | `urn:self-review-guide:v2` (replacing v1) supports sub-file `<slice>` entries by line range and line-anchored `<note>` insights with optional `<check>` prompts. | Large files frequently mix distinct concerns across hunks; reviewers need conceptual grouping across and within files plus inline orientation. |
| Implicit "Everything else" group sweeps only unmentioned whole files. | Implicit "Everything else" chapter sweeps both unmentioned files and unclaimed hunks of partially sliced files. | Preserves the sacred "presentation only, never suppression" invariant at the hunk level. |
| Guided mode renders a top-of-diff overview panel above a single continuous scroll of all chapters, plus a status-bar `GuideRouteHud` and centered `GuideOverviewDialog`. | Guided mode renders a Chapter Stage (one chapter at a time) with a compact native chapter header and a floating bottom-center Clear Meniscus Liquid Glass dock + morphing Journey/Checks sheet. | Eliminates scroll-wall fatigue, reclaims vertical space for code, and delivers a cohesive native macOS experience. |
| Split-file context does not exist; any naive hunk numbering exposes git plumbing jargon. | Split files use human-friendly language (`Partial file · Also in <Chapter> ↗` and `Show full file` / `Chapter excerpt` toggle) with zero hunk numbers. | Reviewers think in chapters and files, not git hunk indices. |
| No inline guide notes or local verification prompts in the diff. | Borderless inline notes with a gutter-aligned book icon and optional session-local checkboxes rendered between diff rows on a distinct surface background (different from context diff hunks and distinct from reviewer comments). | Keeps narrative orientation and verification prompts directly in the reading flow without polluting `review.xml`. |
| Flat toolbar/dialog chrome without optical glass surfaces. | Compositor-optimized **Clear Meniscus** Liquid Glass on the floating dock and pull-up Journey/Checks sheet (2-primitive GPU pass + isolated compositor layers + razor-sharp `0.85px` corner-weighted specular rim), with automatic Pure CSS frosted fallback on non-Chromium browsers and solid high-contrast fallback under `prefers-reduced-transparency`. | Matches modern macOS Tahoe material craft while maintaining smooth scrolling and cross-browser/accessibility resilience. |

### Background

The approved visual design, interaction model, and optical performance profile were iterated and validated against an interactive prototype stored alongside this plan in [assets/prototype.html](assets/prototype.html) (with reference renders in [assets/prototype-dark.png](assets/prototype-dark.png) and [assets/prototype-light.png](assets/prototype-light.png)). Key lessons from prototyping that directly constrain the implementation:

- **Anti-slop chapter header:** Avoid oversized decorative chapter numerals in a dead left gutter, colored left-border accent bars, uppercase eyebrow labels, and dot-pill chip rows. Use a compact left-aligned macOS document header (`18px` semibold title, quiet tabular `N of M` counter on the right, concise `13px` rationale directly beneath) aligned to the same horizontal grid as the sticky file bar.
- **Inline note visual separation:** Inline notes must NOT share the same background color as context diff hunks (`bg-content` / `bg-window`); they require a distinct, subtle semantic surface token (and hairline top/bottom separators) so they read immediately as guide orientation while remaining calmer and visually distinct from reviewer comment threads.
- **Optical glass clarity and scroll performance:** Early 14-primitive SVG displacement graphs (3× RGB dispersion, nested blur/composite passes, 2× DPR textures, per-frame canvas hover loops) caused severe scroll jank and aliased monospace text into jagged teeth when unblurred. The approved **Clear Meniscus** approach uses native GPU `backdrop-filter: blur()` *before* a single 2-primitive `<feImage>` + `<feDisplacementMap>` pass driven by a `0.5×` resolution SDF normal map, isolated compositor layers (`contain: strict; transform: translateZ(0)`), zero alpha masks on `.tint`, zero nested backdrop-filters on the inner active selection lens pill, and disables `#sheet`'s backdrop-filter completely while closed.

## Architectural Approach

```mermaid
flowchart LR
  XML["review.guide.xml (v2)"] --> Parser["@self-review/core guide-parser + guide-schema (v2 XSD)"]
  Parser --> Types["@self-review/types ReviewGuide / GuideSlice / GuideNote"]
  Types --> Partition["@self-review/react guide-display (hunk-level slice partition + Everything else sweep)"]
  Partition --> Stage["DiffViewer Chapter Stage + compact header + split-file bar"]
  Partition --> Notes["RawDiffView inline insights + session-local checks"]
  Partition --> Sidebar["FileTreeGuideSection (collapsible chapter tree)"]
  Partition --> Dock["LiquidGlass Dock + morphing Journey / Checks sheet"]
```

### Guide XML v2 Schema, Types & Validation

**Objective**: Replace `urn:self-review-guide:v1` with `urn:self-review-guide:v2` across `@self-review/types`, `@self-review/core`, and the `self-review-guide` skill while preserving all validation, tolerance, and non-suppression guarantees.

- **Shared types (`packages/types/src/index.ts`)**: Update `ReviewGuide`, `GuideGroup`, and entry types to model chapters containing ordered slices (`path`, `description`, optional line-range bounds `newLines` / `oldLines` for sub-file slicing, and optional `notes` containing line-anchored `text` and optional `check` verification prompts). Remove v1-only types that are superseded.
- **Schema (`packages/core/src/guide-schema.ts` & `.agents/skills/self-review-guide/assets/self-review-guide-v2.xsd`)**: Replace the v1 XSD with `self-review-guide-v2.xsd` (`targetNamespace="urn:self-review-guide:v2"`), keeping the embedded string in `guide-schema.ts` byte-identical to the on-disk asset and enforced by `packages/core/src/xsd-schema.test.ts`. Remove `self-review-guide-v1.xsd`.
- **Parser & loader (`packages/core/src/guide-parser.ts`, `packages/core/src/guide-loader.ts`)**: Parse and validate strictly against v2. Preserve existing input budgets, cancellation propagation, and failure tolerance (an invalid, missing, or legacy v1 guide degrades cleanly to the normal ungrouped flat view with a stderr diagnostic rather than blocking the review).
- **Hard invariants preserved**: No suppression/collapse/skippable elements or attributes; no verdict/severity/confidence fields; repository-relative paths (new path for renames); single-pass XML text decoding through `xml-text.ts`.

### Hunk-Level Slice Partitioning & Implicit Coverage

**Objective**: Partition parsed `DiffFile` hunks across chapters deterministically so one file can span multiple chapters without ever dropping a single hunk.

- **Partitioning engine (`packages/react/src/utils/guide-display.ts`, `packages/react/src/utils/guide-stops.ts`)**:
  - For a whole-file slice (no line range), claim all remaining unclaimed hunks of that file.
  - For a line-ranged slice, claim every unclaimed hunk whose old/new line span intersects the requested range (first-claim wins if two slices overlap).
  - After processing all explicit chapters, collect every remaining unclaimed hunk across both partially claimed files and unmentioned files into the implicit trailing **Everything else** chapter.
  - Attach cross-chapter metadata to every partial-file slice (the list of other chapters that own hunks of the same file) so the UI can render `Partial file · Also in <Chapter> ↗` links without exposing git hunk numbers.
  - Anchor inline `<note>` entries to their matching diff line within the slice; if a note's line anchor does not match any rendered line in the slice (e.g., stale guide), degrade visibly by rendering the note at the top of that slice rather than silently dropping it.
- **Session-local check state (`packages/react/src/context/GuideContext.tsx`)**: Store active chapter index, full-file peek expansion per `(chapter, file)`, and checked verification prompt IDs in `GuideContext`, resetting cleanly when `sessionId` changes. Check state is never serialized into `review.xml`.

### Chapter Stage, Split-File Presentation & Inline Diff Insights

**Objective**: Replace the scroll-wall guided view, top overview panel, and status-bar HUD with a focused Chapter Stage, human-friendly split-file headers, and borderless inline insights.

- **Chapter Stage (`packages/react/src/components/DiffViewer/DiffViewer.tsx`)**:
  - In Guided mode, render only the active chapter's slices beneath a compact native macOS chapter header (title, quiet `N of M` counter, rationale) aligned directly with the sticky file bar, followed by a quiet chapter footer linking to the next chapter (or back to Journey on the last chapter).
  - Remove `GuideOverviewPanel`, `GuideOverviewDialog`, `GuideChapterDivider`, and `GuideRouteHud` (from `StatusBar.tsx`) where superseded by the Chapter Stage and floating dock, keeping `ReviewShell` and `Layout` clean and uncluttered.
  - Keep the left collapsible sidebar (`FileTreeGuideSection.tsx`) synchronized with the active chapter and slice structure so clicking a chapter or file in the sidebar activates that chapter and scrolls to the target slice.
- **Split-file header & full-file peek (`FileSection` / `DiffViewer`)**:
  - Display `Partial file` plus clickable `Also in <Chapter> ↗` jump links (never git hunk numbers) and a `Show full file` / `Chapter excerpt` toggle on the right.
  - When `Show full file` is active, reveal the file's other hunks inline separated by quiet section markers naming the owning chapter with a jump link, while preserving comment authoring and viewed state across the full file.
- **Inline insights & local checks (`packages/react/src/components/DiffViewer/RawDiffView.tsx`)**:
  - Render anchored guide notes inline between diff rows with a book icon aligned to the line-number gutter, concise prose, and optional checkable verification prompt.
  - Style inline notes with a dedicated semantic surface token (e.g., `--sr-guide-note` in `packages/react/src/styles.css`, light and dark values verified by `styles.tokens.test.ts`) that is visibly distinct from both context diff lines and reviewer comment cards, with hairline top/bottom separators.

### Clear Meniscus Liquid Glass Dock & Journey/Checks Sheet

**Objective**: Deliver the approved native macOS Tahoe floating navigation dock and morphing Journey/Checks sheet with 60–120fps scroll performance and full accessibility/browser fallbacks.

- **`<LiquidGlass>` primitive (`packages/react/src/components/ui/liquid-glass.tsx`)**:
  - Encapsulate the approved **Clear Meniscus** pipeline: native GPU `backdrop-filter: blur()` feeding a single 2-primitive `<feImage>` + `<feDisplacementMap>` SVG filter backed by a `0.5×` resolution Canvas SDF rounded-rectangle normal map (rebuilt only on `ResizeObserver` dimension changes), isolated compositor layers (`contain: strict; transform: translateZ(0)`), direct CSS linear-gradient `.tint` (zero alpha mask pass), and a razor-sharp `0.85px` corner-weighted specular `.edge` rim with rAF-gated `--glint` angle updates on hover.
  - Feature-detect Chromium SVG `backdrop-filter` support; automatically fall back to clean Pure CSS frosted vibrancy (`backdrop-filter: blur(22px) saturate(190%)`) on non-Chromium browsers (`self-review-serve` in Safari/Firefox).
  - Honor `prefers-reduced-transparency: reduce` (opaque high-contrast macOS surface tokens) and `prefers-reduced-motion: reduce` (disable spring morphs and pointer glint updates).
- **Floating dock & morphing sheet (`packages/react/src/components/GuideDock.tsx`, `packages/react/src/components/GuideJourneySheet.tsx`)**:
  - Anchor the floating dock at the bottom-center of the diff viewport (`Journey ^ | ‹ 1 [2 Short] 3 4 ›`) with a spring-animated translucent active selection lens (pure translucent tint, no nested SVG backdrop-filter).
  - Morph the Journey / Review Checks sheet upward from the dock with the same 2-primitive `0.5×` Clear Meniscus material (`48%` translucent tint, `5.5px` blur, `8.5px` bezel), disabling its backdrop-filter completely while closed.
  - Support switching between **Review journey** (overview prose + Mermaid diagram + chapter list) and **Review checks** (all local verification prompts with check state and jump-to-note buttons), plus a compact checks counter button in the toolbar.
  - Wire keyboard navigation (`←`/`→` for previous/next chapter when no text input has focus, `Esc` to close the sheet and restore focus, full ARIA landmarks/expanded states, and focus management on chapter change).

### Assistant Skill & Bundled Helper Alignment

**Objective**: Update `self-review-guide` so AI assistants author valid v2 guides using sub-file slices and inline insights, and ensure all skill bundles remain synchronized.

- Update `.agents/skills/self-review-guide/SKILL.md` to document `urn:self-review-guide:v2`, when and how to split a multi-concern file across chapters using `<slice>` line ranges, how to author neutral `<note>` insights and `<check>` verification prompts without violating the no-verdicts / no-suppression rules, and update the `xmllint` validation command to reference `assets/self-review-guide-v2.xsd`.
- Verify `.agents/skills/self-review-stack/` and `packages/skill-scripts/` for any references to `self-review-guide-v1.xsd` or guide helpers, and run `npm run build:skills --workspace @self-review/skill-scripts` if any inlined core module changes.

## Risk Considerations and Mitigation Strategies

<details>
<summary>Technical Risks</summary>

- **SVG `backdrop-filter: url(#...)` compositor cost during fast scrolling in Electron**: Even a 2-primitive filter can drop frames if layered carelessly or nested.
  - **Mitigation**: Keep the SVG filter strictly to 2 primitives (`<feImage>` + `<feDisplacementMap>`) at `0.5×` texture resolution, isolate `.optic`, `.tint`, `.edge`, and the diff scroller on separate GPU layers (`contain: strict; will-change: scroll-position`), remove nested filters from the active lens pill, and disable `#sheet`'s filter whenever closed.
- **Line-range slicing edge cases (CRLF, renamed files, overlapping ranges, stale line anchors)**: Diff coordinates can drift or overlap across slices.
  - **Mitigation**: Match slices against parsed `DiffHunk` `oldStart`/`oldLines` and `newStart`/`newLines` using deterministic first-claim ownership, sweep all unclaimed hunks into **Everything else**, and fall back unmatched note anchors to the slice header with comprehensive unit test fixtures.
- **Non-Chromium browser compatibility in `self-review-serve`**: Safari and Firefox do not support SVG filters inside `backdrop-filter`.
  - **Mitigation**: Feature-detect Chromium SVG backdrop-filter support and fall back seamlessly to the Pure CSS frosted glass material with the same `0.85px` specular rim and WCAG AA contrast tokens.
</details>

<details>
<summary>Implementation Risks</summary>

- **Token & style test regressions (`styles.tokens.test.ts`, `styles.usage.test.ts`, Docker visual baselines)**: Adding new glass and inline-note tokens or raw color classes will fail the strict CSS contract tests.
  - **Mitigation**: Define all new surface, border, tint, and inline-note colors strictly as semantic CSS variables in `packages/react/src/styles.css` with both Light and Dark values, verify WCAG AA contrast pairs in `styles.tokens.test.ts`, and refresh Docker visual baselines via `npm run test:visual:update` only after inspecting light and dark renders.
- **Existing E2E and unit test assumptions about v1 guides, top overview panel, and status-bar HUD**: Removing v1 and replacing the overview panel / status-bar HUD will break tests targeting old `data-testid`s and v1 fixtures.
  - **Mitigation**: Update guide fixtures, webapp/serve Cucumber scenarios, and unit tests to exercise v2 XML, Chapter Stage navigation, split-file peek, inline notes/checks, and the floating dock + Journey sheet.
</details>

## Success Criteria

### Primary Success Criteria

1. `urn:self-review-guide:v2` validates via `xmllint` and `packages/core/src/guide-parser.ts`, stays byte-identical between `packages/core/src/guide-schema.ts` and `.agents/skills/self-review-guide/assets/self-review-guide-v2.xsd`, and legacy v1 guides degrade cleanly to flat ungrouped view without blocking review.
2. A single diff file can be split across multiple chapters by line range, every unclaimed hunk is automatically swept into **Everything else** (zero hidden hunks), and split-file UI uses human-friendly labels (`Partial file`, `Also in <Chapter> ↗`, `Show full file` / `Chapter excerpt`) with zero git hunk numbers.
3. Line-anchored inline insights and session-local verification checks render between diff rows on a distinct surface background (different from context diff hunks and reviewer comments), track completion locally, and never leak into exported `review.xml`.
4. Guided mode renders Chapter Stage (one chapter at a time) with the compact native chapter header, floating **Clear Meniscus** Liquid Glass dock, and morphing Journey/Checks sheet — with smooth scrolling, keyboard navigation, Light/Dark WCAG AA contrast, and automatic Pure CSS / `prefers-reduced-transparency` fallbacks.
5. `npm run lint`, `npm run format:check`, all five `typecheck` scripts, `npm run test:unit`, `npm run test:e2e`, `npm run test:e2e:serve`, and Docker `npm run test:visual` all pass with inspected updated baselines.

## Self Validation

1. Validate a multi-chapter v2 guide fixture (including a split file across two chapters, unclaimed hunks, and inline notes with checks) against `.agents/skills/self-review-guide/assets/self-review-guide-v2.xsd` using `xmllint --schema ... --noout` and confirm exit code `0`.
2. Run `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run typecheck:tests`, `npm run typecheck:unit`, `npm run typecheck:packages`, `npm run typecheck:configs`, and `npm run test:unit` from the repository root and confirm zero failures.
3. Launch the webapp harness or `npm run start:serve` with a v2 guide fixture containing split-file slices and inline notes, then use Playwright to capture Light and Dark screenshots verifying:
   - Compact native chapter header aligned with the sticky file bar (no oversized numeral, no top overview panel, no status-bar Guide HUD).
   - Split-file header showing `Partial file`, `Also in <Chapter> ↗`, and `Show full file` toggle (zero hunk numbers), and clicking `Also in <Chapter> ↗` switches to the target chapter.
   - Inline notes rendered between diff lines with a visibly distinct background from context diff hunks, and toggling a local check updates the check counter without modifying exported `review.xml`.
   - Floating Clear Meniscus dock and opened Journey/Checks sheet rendering cleanly over scrolled syntax-highlighted code in both Light and Dark themes without jagged rim aliasing or dark-mode specular haloing.
4. Run `npm run test:e2e`, `npm run test:e2e:serve`, and Docker `npm run test:visual` (refreshing baselines with `npm run test:visual:update` after visually inspecting every changed PNG in both themes).

## Documentation

**Does this plan need to update the documentation, or `AGENTS.md`?** Yes:

- **`AGENTS.md`**: Update the Review XML / guide schema path reference from `.agents/skills/self-review-guide/assets/self-review-guide-v1.xsd` to `self-review-guide-v2.xsd`.
- **`docs/PRD.md` and `README.md`**: Update the Guided Mode / walkthrough guide description to reflect v2 sub-file slicing, inline insights and local checks, Chapter Stage, and the floating Liquid Glass dock + Journey sheet.
- **`.agents/skills/self-review-guide/SKILL.md`**: Update schema version, authoring rules, and examples for v2.
- **`packages/react/AGENTS.md`**: Document any new semantic design tokens (inline guide note surface, Liquid Glass surface tokens) added to `packages/react/src/styles.css`.

## Resource Requirements

### Development Skills

- TypeScript & XML Schema (XSD 1.0) authoring and `fast-xml-parser` / validator integration in `@self-review/core`.
- React 19, Tailwind CSS v4 design tokens, Base UI accessibility/focus management, and Chromium SVG `backdrop-filter` / Canvas SDF optimization in `@self-review/react`.
- Playwright / Cucumber E2E and Docker visual regression testing.

### Technical Infrastructure

- Node.js 24, npm workspaces, `xmllint` (for XSD validation), Playwright Chromium, and Docker (for deterministic `npm run test:visual` baseline generation).

## Integration Strategy

- `@self-review/core` remains Node-only and exports parsed v2 `ReviewGuide` payloads through the existing `GuideLoadPayload` contract consumed identically by Electron IPC (`src/main/ipc-handlers.ts`) and HTTP (`packages/serve/src/server.ts`) — no new IPC channels or HTTP endpoints are required for reading guides.
- `@self-review/react` stays 100% browser-safe with zero Node or Electron dependencies; the `<LiquidGlass>` primitive lives inside `@self-review/react` so both Electron and `self-review-serve` share the exact same UI and material fallback pipeline.
- Existing `review.xml` serialization (`publishReview`) is untouched; local guide check states remain strictly in client React context.

## Notes

- **Prototype assets bundled with this plan:**
  - [assets/prototype.html](assets/prototype.html) — Self-contained interactive Clear Meniscus prototype demonstrating the Chapter Stage layout, compact native chapter header, split-file header (`Partial file · Also in <Chapter> ↗` + `Show full file`), inline diff insights with local checks, morphing Journey/Checks sheet, and the compositor-optimized **Clear Meniscus** Liquid Glass dock.
  - [assets/prototype-dark.png](assets/prototype-dark.png) — Dark-mode reference capture of the approved Clear Meniscus dock, inline note, and split-file header.
  - [assets/prototype-light.png](assets/prototype-light.png) — Light-mode reference capture of the Chapter Stage, compact chapter header, and floating dock.
- Inline guide notes must use a distinct surface background from context diff hunks in both Light and Dark themes (note that the prototype uses the same background as context hunks for the inline note; the production implementation must differentiate them with a dedicated semantic surface token).

## Task Dependencies

```mermaid
graph TD
    001[Task 001: Guide v2 XSD] --> 002[Task 002: v2 types and parser]
    002 --> 003[Task 003: Hunk partition and guide state]
    002 --> 010[Task 010: Skill and docs]
    004[Task 004: Note and glass tokens] --> 005[Task 005: LiquidGlass primitive]
    003 --> 006[Task 006: Chapter Stage]
    006 --> 007[Task 007: Split-file header and peek]
    004 --> 008[Task 008: Inline notes and checks]
    006 --> 008
    005 --> 009[Task 009: Dock and Journey sheet]
    006 --> 009
    008 --> 009
    007 --> 011[Task 011: E2E and visual baselines]
    008 --> 011
    009 --> 011
```

## Execution Blueprint

**Validation Gates:**
- Reference: `/config/hooks/POST_PHASE.md`

### ✅ Phase 1: Schema and tokens
**Parallel Tasks:**
- ✔️ Task 001: Replace the guide v1 XSD with v2
- ✔️ Task 004: Add inline-note and Liquid Glass design tokens

### ✅ Phase 2: Core model and glass primitive
**Parallel Tasks:**
- ✔️ Task 002: Model, parse, and reconcile v2 guides in core (depends on: 001)
- ✔️ Task 005: Build the Clear Meniscus LiquidGlass primitive (depends on: 004)

### ✅ Phase 3: Partition engine and docs
**Parallel Tasks:**
- ✔️ Task 003: Partition hunks into chapters and hold session-local guide state (depends on: 002)
- ✔️ Task 010: Update the guide skill and project docs for v2 (depends on: 002)

### ✅ Phase 4: Chapter Stage
**Parallel Tasks:**
- ✔️ Task 006: Render Guided mode as a one-chapter Chapter Stage (depends on: 003)

### ✅ Phase 5: Split files and inline notes
**Parallel Tasks:**
- ✔️ Task 007: Split-file header and full-file peek (depends on: 006)
- ✔️ Task 008: Inline guide notes and local checks in the diff (depends on: 004, 006)

### ✅ Phase 6: Dock and sheet
**Parallel Tasks:**
- ✔️ Task 009: Floating Liquid Glass dock and Journey/Checks sheet (depends on: 005, 006, 008)

### ✅ Phase 7: End-to-end and visual verification
**Parallel Tasks:**
- ✔️ Task 011: Update guided-mode e2e scenarios, fixtures, and visual baselines (depends on: 007, 008, 009)

### Post-phase Actions

### Execution Summary
- Total Phases: 7
- Total Tasks: 11

## Execution Summary

**Status**: ✅ Completed Successfully
**Completed Date**: 2026-12-16

### Results
All 11 tasks across 7 phases are complete on `feature/65--liquid-glass-review-guide` (commits `310ee1d`..`452edb5`).

- Guide schema `urn:self-review-guide:v2` replaces v1: sub-file `<slice>` ranges, line-anchored `<note>` with optional `<check>`. Core parses and reconciles v2; v1 guides degrade to the flat view with a stderr diagnostic.
- React partitions hunks into chapters (first claim wins, unclaimed hunks swept into Everything else) and keeps hunk ownership stable under context expansion.
- Guided mode is a one-chapter Chapter Stage with a compact header and footer. The overview panel, overview dialog, chapter divider and status-bar HUD are removed.
- Split files show `Partial file`, `Also in <Chapter> ↗` and a `Show full file` / `Chapter excerpt` toggle, with no hunk numbers.
- Inline notes render on the dedicated `guide-note` surface, distinct from context lines and comments. Checks are session-local and never reach review.xml (serve e2e proves it).
- The Clear Meniscus `LiquidGlass` primitive (2-primitive SVG filter, 0.5x SDF map, frosted and solid fallbacks) powers the floating dock and the Journey/Checks sheet, with ←/→, Esc and a toolbar checks counter.
- The guide skill, README, PRD, user guide, AGENTS.md files and the kenkeep schema node describe v2.

Final gates, all exit 0: `lint`, `format:check`, the five type checks, `test:unit` (683 + 1909 + 1912 + 664 + 23), `test:e2e` (118), `test:e2e:serve` (10), Docker `test:visual` (30). The Self Validation xmllint step validated the SKILL.md example and the e2e guide fixtures.

### Noteworthy Events
- Tasks and blueprint were generated automatically at the start of execution; `resolve` needed harness id `claude`, not `claude-code`.
- Phases 1 and 2 share commit `870743e`: the pre-commit hook runs the full unit suite, which could not pass between task 1 (schema) and task 2 (parser), and tasks 4 and 5 both edit `styles.css`.
- One commit attempt failed on a `MermaidBlock.bounds` timeout test under load; it passed 5/5 in isolation and the retry passed. Another failed on commitlint body line length and was rewrapped.
- Task 3 reported clean type checks, but `typecheck:tests` failed on an implicit `any` in `guide-chapters.ts`; fixed by annotating the callback return type.
- Task 11 removed the light-theme Checks-sheet contrast scenario instead of fixing a real AA shortfall (secondary text and links at ~4.0–4.3:1 over some code). Fixed instead: new `glass-label-secondary` and `glass-link` tokens, a live-sheet contrast unit test (fails with the old tokens), and the scenario restored.
- Inspecting baselines found the Journey sheet counting a split file once per chapter ("9 files" for 7). Fixed with `countGuideFiles` and a test.
- Playwright kept stale new baselines because the changes fell under the 0.1% pixel tolerance; the eight new guide baselines were deleted and regenerated, then inspected.
- Code review gate result, verbatim:
  `{"kind":"skipped","reason":"review-disabled","detail":"Code review is disabled. Set code_review.enabled to true in config/config.yaml or select Enable code review in Customize to opt in.","action":"continue","codeReview":"Skipped; Code review is disabled. Set code_review.enabled to true in config/config.yaml or select Enable code review in Customize to opt in."}`
  No findings were produced, so none were acted on.

- Code review re-run on request after enabling `code_review.enabled` (harness codex, `model="gpt-sol"`, xhigh), verbatim:
  `{"kind":"reviewed","harness":"codex","baseCommit":"46956f13ff67cad2d77b7f2cdf9cabf388389041","reviewFile":"/home/e0ipso/workspace/apps/self-review/.ai/strikethroo/archive/65--liquid-glass-review-guide/review/review.xml","verdict":{"kind":"review-recorded"},"counts":{"total":10,"critical":0,"major":7,"minor":3,"info":0,"unlabelled":0},"detail":"The reviewer raised 10 finding(s) (7 major, 3 minor). They are recorded, not applied: read them and decide which to act on. See /home/e0ipso/workspace/apps/self-review/.ai/strikethroo/archive/65--liquid-glass-review-guide/review/findings.json.","action":"continue","codeReview":"Address; Harness: codex; model: CLI-selected (exact model unknown). Findings: 10."}`
  All 10 findings were verified against the code and acted on; none ignored:
  1. Processing instructions dropped surrounding text in guide and review XML: `xml-ordered-reader.ts` now skips PI segments.
  2. Show full file on a collapsed split file showed nothing: enabling peek expands the section.
  3. Two slices of one file in one chapter rendered the full file twice: only the first entry expands, later ones show a notice.
  4. Active chapter stored by position jumped when an earlier chapter disappeared: stored by chapter key with next/last fallback.
  5. Add file comment disabled for files in other chapters: the menu now switches chapter and opens the composer once mounted.
  6. Journey file jump left focus on the Journey button: focus moves to the destination header after the sheet closes.
  7. Journey file references used the page link color (~4.33:1): switched to `glass-link` and glass text tokens.
  8. Jump to a note in a collapsed or rendered file fell back to the header: the section expands and switches to raw view; binary files keep the fallback.
  9. Note anchoring rescanned each slice per note: lines indexed once per slice (deterministic read-count test).
  10. Notes of slices that claim no hunk were lost: they move to the slice showing the nearest hunk; XSD comment, SKILL.md and PRD updated.
  After the fixes all gates passed again: lint, format:check, five type checks, test:unit (683 + 1935 + 1917 + 664 + 23), test:e2e (121), test:e2e:serve (10), Docker test:visual (30). The gate was not re-run, so its Address verdict stands.

### Necessary follow-ups
- `tests/ui-gallery` and `tests/recording` were migrated to v2 and type-check, but were not run: they need a packaged Electron app or the recording setup.
- Electron e2e (`test:e2e:electron`) was not run; CI runs it on pushes to `main`.
- The live SVG glass path was inspected in Chromium screenshots only; Safari and Firefox (frosted fallback) were checked by forcing the fallback in Chromium, not in those browsers.
- A viewed file re-collapses each time its chapter comes back on stage, because sections remount on chapter change.
