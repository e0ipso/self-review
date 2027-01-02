# @self-review/react

Electron, the serve browser client and the webapp harness share this review UI. Start with
[ReviewPanel](src/ReviewPanel.tsx) or compose the exports in [src/index.ts](src/index.ts).

Evaluate my claims on their merits. Push back when the evidence warrants it, and explain why.

## Browser and host boundaries

- Route platform work (context expansion, images, output paths) through a stable host
  [ReviewAdapter](src/adapter.ts).
- Keep runtime code browser-safe. Use `@self-review/types`. Never import Node APIs or
  `@self-review/core`. Only `src/utils/guide-chapters.ts` and `src/utils/diff-path.ts` may access
  core source via tsup bundling. Before extending [architecture.test.ts](src/architecture.test.ts)'s
  allowlist, verify browser safety transitively.
- Keep the intentional copies of `file-type-utils.ts` in [React](src/utils/file-type-utils.ts) and
  [core](../core/src/file-type-utils.ts) in sync.
- React and core import [config](../config/src/index.ts) by relative source path so development
  needs no package build. Keep its defaults and factories pure and browser-safe.
  [ConfigProvider](src/context/ConfigContext.tsx) applies host overrides to fresh
  `createDefaultConfig()` values. Keep `defaultConfig` and the
  [compatibility exports](src/config-defaults.ts) separate from live configuration.
- Hosts pass `platform` (`darwin`, `linux` or `web`) to `ReviewPanel` or `ReviewProviders`. Use
  `usePlatform()` and `modKeyLabel(platform)`. Never read `navigator.platform`. Style
  `data-platform` on `.self-review` with `mac:`, `linux:`, `web:` or `desktop:`.

## Session changes

[ReviewProvider](src/ReviewSessionProvider.tsx) owns the visible session. Follow
[session transitions](src/context/review-session-transitions.ts).

- **Remount** on adapter replacement, static/adapter switch or static source identity change. Drop
  state, subscriptions and late results. [SingleFileReview](src/SingleFileReview.tsx) keys by path
  and source identity.
- **Replace in place** on pushed identity changes, even empty payloads. Match source kind plus
  repository and diff arguments (local git), path (file/directory) or forge and URL (remote git).
  Remote revisions identify snapshots.
- **Same identity** retains comments and viewed flags by path. Across remote snapshots
  [compare both diffs](src/context/reconcile-remote-feedback.ts). Keep anchors only for identical
  path, side, range and text. Otherwise show file-level feedback with a diagnostic and preserve
  suggestion code as text.
- Hydrate `initialComments` once at the first known real source, never on pushed replacement. Reject
  stale async results by `sessionId` and `snapshotId`, even within one remote review.

## CSS build and isolation

- Consumers import `@self-review/react/styles.css` (`dist/styles.css`). During development
  [desktop](../../src/index.css) and [webapp](../../tests/webapp/styles.css) import source styles
  and both scoped Prism themes directly.
- Keep Tailwind and typography dev-only. `npm run build` runs tsup then Tailwind.
  [build-styles.css](src/build-styles.css) is build-only. It imports Tailwind, typography,
  `styles.css` and both Prism themes and scans compiled JS via `@source "../dist"`.
- Keep `npm run dev` flags `--watch src` (CSS outside JS imports) and
  `--onSuccess "npm run build:css"` (tsup cleans `dist`).
- Scope resets, overrides and `dark` to `ConfigProvider`'s `.self-review` wrapper
  (`display: contents`). Ship scoped Prism CSS without runtime injection or theme CSS props.
- Pass `usePortalContainer()` to every Base UI portal in `src/components/ui` for theme inheritance.
  Keep the callback ref that replaces initial `null` on commit before paint.

## Component styling

Follow the macOS design and the [token contract](src/styles.css), including its role assignments,
sizes, aliases and fallbacks. Use tokens for both themes. No raw palettes, hex colors, paired
`dark:` colors, `text-xs`, `text-sm` or arbitrary type sizes.
[styles.usage.test.ts](src/styles.usage.test.ts) checks React and the desktop renderer. Keep it free
of exceptions.

- Register new type sizes in [cn()](src/lib/utils.ts) so size and color classes coexist. Use `h-7`,
  `h-6` or `h-5.5` for controls and match segmented controls to regular or small height. Reserve
  shadows for controls and floating surfaces. Give interactive elements `focus-ring` without
  `outline-none`.
- Use `scroll-edge-toolbar` under the toolbar, accessory row and notices, with `linux:bg-window` on
  the toolbar row. Use `stuck:material-header` without a bottom border for sticky file headers. Keep
  hunk and context expansion bars plain `bg-diff-hunk`.
- Give inline guide notes `bg-guide-note` and `border-guide-note-separator` hairlines. Keep them
  distinct from context (`content`) and threads (`window/60`).

### Glass and controls

Use [LiquidGlass](src/components/ui/liquid-glass.tsx) variants and utilities for tints, rims and
shadows. Use opaque `glass-solid` for reduced transparency or missing backdrop filters,
`glass-frosted` for missing SVG filtering alone.

- Over code use `glass-label`, `glass-label-secondary` and `glass-link`. Tint docks with
  `glass-tint` and Liquid Glass sheets with `glass-tint-dense`.
- Use nonrefracting `glass-overlay` for menus, popovers, tooltips, dialogs, standard sheets, undo
  notices, drafts and emoji autocomplete. Status, InfoBar and desktop FindBar use dense
  `glass-strip` without rims or shadows.
- Sidebar and `variant='composer'` use page text and frosted glass without refraction or
  displacement maps. Hosts pad the `CommentThreads` stack of inset
  `comment-thread-card rounded-2xl bg-window/60` cards without glass or hairlines.
- On glass and in threads use glass Button, Input and Textarea variants and ToggleGroup
  `appearance='glass'`. Keep the `bg-glass-control` hover and pressed states, primary labels only
  (`label` or `glass-label` on overlays), and `glass-lens` with `control-border` for selected
  segments.
- Default and prominent buttons use `glass-action` with solid tint under reduced transparency or
  increased contrast. Finish Review switches from `prominent` to `glass` while a composer or dialog
  is open.
- Use outline-free `tinted-chip` with `text-status-*` for status. For categories set
  `--sr-chip-color` inline and keep `text-label`.

### Sidebar and navigation

- Use `variant='sidebar'`, `rounded-3xl` and the `glass-sidebar` tint with a clearer, text-free
  title strip. Keep the solid fallback hairline. Place `sidebar-ambient` under the glass in
  [Layout](src/components/Layout.tsx). Use the active Guided chapter's
  [getGuideAccentColor](src/utils/guide-accents.ts) or `tint` otherwise. Keep the 120 px fade from
  `--sr-sidebar-ambient-peak` within `--sr-sidebar-ambient` under text.
- Use `rounded-xl` rows, `bg-current/6` hover and 10% status fills for badges. Reserve `glass-lens`
  for the selected file even without focus. Mark the active chapter with `GuideAccent.halo` and a
  solid route segment. Keep rows clear of the line.
- Keep `file-search` a borderless glass capsule. Preserve the
  [field contrast alternatives](../../tests/webapp-features/14-color-contrast.feature) using painted
  colors. A 3:1 border against both fill and backdrop or a 3:1 fill against the backdrop qualifies,
  as does a visible icon or shown placeholder at 4.5:1 with a 2 px, 3:1 focus outline.
- Pad `scroll-edge-soft` scrollers so the 12 px fades never obscure resting rows. Disable the mask
  under reduced transparency.
- Use Layout's `--sr-content-inset-top` for resting offset, scroll padding and sticky headers, and
  `--sr-content-inset-bottom` for the status bar spacer, scroll padding and sticky dock position.
  Measure the visible diff with [diff-viewport.ts](src/utils/diff-viewport.ts), including
  `diffViewportBottom()`.
- Keep DockLayer with ReviewDock (Flat) or GuideDock (Guided). Give focusable diff content
  `--sr-dock-inset` bottom scroll margin. Scroll padding moves the diff on dock focus. Both docks
  open `ReviewCommentsSheet` for threads and inline feedback by file. Generate new comment test IDs
  with [useSurfaceTestId()](src/context/CommentSurfaceContext.ts) to distinguish sheet IDs.

## Verification

- Run colocated jsdom tests from the root (`npm run test:unit --workspace @self-review/react`) plus
  desktop renderer tests (`npx vitest run --config vitest.config.renderer.ts`).
- Extend [styles.tokens.test.ts](src/styles.tokens.test.ts) for every new text/background pair in
  both themes. Check AA contrast across diff surfaces and fallbacks, guide note separation, sidebar
  text on every ambient color and solid fill, and strip and toolbar text plus the toolbar lens
  boundary over black and white images.
- Sync changes to `--sr-window`, `--sr-label` and `--sr-toolbar-height` with
  [window-chrome.ts](../../src/main/window-chrome.ts) and its
  [token test](../../src/main/window-chrome.tokens.test.ts).
- For visual changes follow the [root Docker workflow](../../AGENTS.md) for `npm run test:visual`.
  Use `npm run test:visual:update` only for intentional changes and inspect images before
  committing. Add scenario state through URL parameters documented in
  [the harness](../../tests/webapp/main.tsx) such as `?comments=resumed`.
