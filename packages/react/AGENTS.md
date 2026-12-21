# @self-review/react

Embeddable React components for code review UI: diff viewer, file tree, commenting, and syntax
highlighting.

## Purpose

Reusable UI layer consumed by the Electron renderer, the serve browser client
(`packages/serve/src/client/`) and the webapp e2e test harness. Provides `ReviewPanel` as the main
entry point and exports individual components for custom composition.

## Constraints

- **Browser-only.** No Node.js APIs (`fs`, `child_process`, `path`). This package runs in renderer
  processes and browser environments.
- **No imports from `@self-review/core`.** Core has Node-only dependencies. Importing from it, even
  a single function, risks pulling Node code into the browser bundle. Use `@self-review/types` for
  shared type definitions.
- **Browser-safe core modules by source path.** The guide chapter partition
  (`packages/core/src/guide-chapters.ts`) and its `diffFilePath` helper
  (`packages/core/src/diff-path.ts`) live in core, so every core consumer uses the same partition.
  This package imports them by relative source path, as it does `packages/config`, and tsup bundles
  them into `dist`. `src/architecture.test.ts` lists them and checks their own imports. Add a core
  module to that list only when it and its imports are browser-safe.
- **`file-type-utils.ts` is duplicated from `@self-review/core`.** The file at
  `src/utils/file-type-utils.ts` is an intentional copy of `packages/core/src/file-type-utils.ts`.
  Both copies must be kept in sync. See the comment in the file for rationale.
- **Adapter pattern for platform integration.** The `ReviewAdapter` interface abstracts
  platform-specific operations (expand context, load images, change output path). The Electron app,
  the serve client and the webapp e2e harness each provide their own adapter implementation.

## Review session semantics

`ReviewProvider` (`src/ReviewSessionProvider.tsx`, re-exported from `src/context/ReviewContext.tsx`)
exports exactly the session on screen. Its JSDoc is the contract; in short:

- **Identity** is the adapter object plus `reviewSessionIdentity(source, remote)`: source kind,
  repository and diff arguments or source path, and remote URL.
- **Replacement.** A new adapter object (or a different static `initialSource`) remounts the session
  through a React `key`, so the old state is discarded and the old adapter's late results and
  subscriptions are dropped. A pushed payload with a different identity replaces the session in
  place, including an empty one. Hosts must keep the adapter identity stable.
- **Update.** A pushed payload with the same identity keeps comments and viewed flags by path.
- `initialComments` hydrate once per session, after its files are known, and never again.
- `SingleFileReview` keys its session on the file path and source, so a different file never
  inherits the previous file's comments or source.
- `sessionId` on the context changes on every replacement, for async work that must discard a stale
  result.

## Structure

```
src/
├── index.ts              # Barrel export
├── ReviewPanel.tsx        # Main entry component
├── SingleFileReview.tsx   # Single-file review component
├── adapter.ts             # ReviewAdapter interface
├── styles.css             # Tailwind styles
├── components/
│   ├── ReviewShell.tsx    # Window shared by hosts: layout, toolbar, notices, status bar
│   ├── Layout.tsx         # Full-height sidebar + content pane with toolbar row and slots
│   ├── FileTree.tsx       # File list, search, viewed checkboxes
│   ├── Toolbar.tsx        # Title, view controls, appearance, Finish Review
│   ├── StatusBar.tsx      # Totals, progress, drafts, output path, save state
│   ├── FileTreeEntry.tsx  # Per-file row
│   ├── DiffViewer/        # Diff rendering components
│   └── Comments/          # Comment input, display, suggestions
├── context/               # React context providers
├── hooks/                 # Shared hooks
└── utils/                 # Pure utility functions (browser-safe)
```

## CSS Build & Theming

### Compiled CSS output

`npm run build` runs `tsup && npm run build:css`. The `build:css` script uses `@tailwindcss/cli` to
compile `src/build-styles.css` into `dist/styles.css`, a self-contained CSS file that includes all
Tailwind utility classes used by the library. Host apps import it as:

```js
import '@self-review/react/styles.css';
```

No Tailwind dependency is needed in the consuming application.

### Watch mode

`npm run dev` runs `tsup --watch src --onSuccess "npm run build:css"`. `clean` is on, so tsup wipes
`dist` on every build; without the `onSuccess` hook the exported stylesheet disappears the moment
watch mode starts. Watch `src` explicitly. A bare `--watch` makes tsup skip changes to files outside
the entry's import graph, and `src/index.ts` never imports `src/styles.css`, so editing the
stylesheet source would rebuild nothing.

### Build entrypoints

- `src/styles.css`, **build input only**. Contains Tailwind `@custom-variant`/`@theme inline`
  directives, CSS custom property definitions (`.self-review`, `.self-review.dark`), and
  component-level overrides. Do not import this file directly from a host app.
- `src/build-styles.css`, **Tailwind CLI entrypoint**. Imports `tailwindcss`, the typography plugin,
  `styles.css`, the scoped vendor styles (`md-editor-scoped.css` and both Prism themes), and adds
  `@source "../dist"` to scan compiled JS for class names. Not shipped in the package.

### Dependencies

`tailwindcss` and `@tailwindcss/typography` are `devDependencies` (not `peerDependencies`). Host
apps do not need Tailwind in their project.

### `.self-review` wrapper div

`ConfigProvider` renders a `<div className="self-review">` around its children with
`style={{ display: 'contents' }}`. This div serves two purposes:

1. **Theme scoping**, the `dark` class is toggled on this wrapper instead of
   `document.documentElement`. Dark mode utility classes activate via
   `@custom-variant dark (&:is(.dark *))` in `styles.css`.
2. **CSS containment**, all `*` selectors and component-specific overrides in `styles.css` are
   prefixed with `.self-review`, preventing style leakage into host applications.

### Design tokens and platform

The UI follows the macOS desktop idiom. The token contract is documented at the top of
`src/styles.css`; use only those names in components:

- Colors: `window`, `content`, `sidebar`, `popover`, `label`, `label-secondary`, `label-tertiary`,
  `separator`, `control*`, `tint`, `link`, `selection*`, `danger`, `success`, `warning`, `info`,
  `diff-*`, `status-*`, `guide-1` to `guide-6` (+`guide-foreground`), `guide-note`
  (+`guide-note-separator`), `glass-*`, `code-block`, `scrim`. The shadcn names (`primary`, `muted`,
  `border`, ...) remain as aliases. No raw palette classes (`text-red-500`, `bg-white`), hex values
  or `dark:` color pairs: every token already has a dark value. `utils/guide-accents.ts` maps the
  guide tokens to the class strings of each route line.
- Type: `text-large-title`, `text-title-2` (18 px, the guide chapter heading), `text-title`,
  `text-headline`, `text-body` (13 px, the default), `text-callout`, `text-caption`; never
  `text-xs`/`text-sm` or `text-[…]`. Radii `rounded-sm|md|lg|xl|2xl|3xl` are 4/6/8/10/12/16 px;
  `rounded-3xl` is the sidebar pane and its rows use `rounded-xl`. Controls are `h-7`, `h-6` or
  `h-5.5`; the segmented control (`ui/toggle-group.tsx`) matches them, 28 px regular and 24 px
  small. Shadows (`shadow-control`, `shadow-popover`, `shadow-glass`) belong to controls and
  floating surfaces only.
- Focus: add `focus-ring` to interactive elements, never with `outline-none`. Translucency: use the
  material utilities, one per role: `scroll-edge-toolbar` (the blur and wash layer under the
  toolbar, the accessory row and the notices) and `material-header` (stuck file headers, through the
  `stuck:` variant; a glass specular edge and a soft scroll edge, no bottom border). The sidebar is
  not a material but a Liquid Glass pane (below). Each has the reduced-transparency and
  no-`backdrop-filter` fallbacks; the toolbar row is `linux:bg-window`, beside the window controls
  overlay. Hunk bars and the expand-context bar are plain `bg-diff-hunk` rows.
  `styles.tokens.test.ts` checks text on each fill over every diff surface.
- Inline guide notes use `bg-guide-note` with `border-guide-note-separator` hairlines. The surface
  must stay distinct from context lines (`content`) and comment threads (`window/60`);
  `styles.tokens.test.ts` checks the distance and text contrast on it.
- Liquid Glass (guide dock and sheet) uses the `glass-*` tokens: `glass-label` for text,
  `glass-label-secondary` and `glass-link` for secondary text and links (never the page's
  `label-secondary` or `link`, which drop below AA over some code), `glass-tint` (dock),
  `glass-tint-dense` (sheet), `glass-lens` (the current item), `glass-rim`, `glass-specular` and
  `glass-bounce` (rim highlight), and `shadow-glass`. Without SVG backdrop filters it falls back to
  `glass-frosted` at `--sr-glass-frosted-opacity` with `--sr-glass-frosted-filter`; under reduced
  transparency it is opaque `glass-solid`. The test checks text on the live sheet and both
  fallbacks.
- The sidebar pane is `LiquidGlass` with `variant='sidebar'`: regular glass that never refracts. It
  renders `data-glass='frosted'` where backdrop filters work, even in Chromium, and `solid` under
  reduced transparency or without `backdrop-filter`. It builds no displacement map. Its tint is
  `glass-sidebar` (`bg-glass-sidebar`), clearer under the title-bar strip (a mask on the tint
  layer), which holds no text. Its shadow is the quieter `--sr-shadow-glass-sidebar`, and its solid
  fallback is `glass-solid` with a hairline. Exception to the glass text rule: the pane floats over
  the window, not over code, so text in it keeps the page tokens (`label`, `label-secondary`,
  `label-tertiary`, `success`, `danger`, `guide-*`). The ambient chapter light (`sidebar-ambient` in
  `Layout.tsx`) is the pane's `underlay`: it paints under the glass layers. Its color is
  `--sr-ambient-color`: the guide color of the chapter on stage in Guided mode
  (`getGuideAccentColor`), else `tint`. It falls from the pane's top edge at
  `--sr-sidebar-ambient-peak` alpha and fades out over a 120 px mask, so under the first text row it
  stays within `--sr-sidebar-ambient`. `styles.tokens.test.ts` checks that bound, and the page text
  over the pane tint on each ambient color at `--sr-sidebar-ambient` and over `glass-solid`. If you
  add a text color to the pane, add it there.
- Overlays (menus, context menus, popovers, tooltips, dialogs, alert dialogs, the sheet, the undo
  notice, the draft list, the emoji autocomplete) use the `glass-overlay` utility
  (`--sr-glass-overlay`, `bg-glass-overlay`): regular glass that never refracts, with the rim,
  specular edge and `shadow-glass`. It is opaque `glass-solid` under reduced transparency and
  without `backdrop-filter`. They float over code, so their text uses `glass-label`,
  `glass-label-secondary` and `glass-link`, not the page tokens.
- The comment composer is `LiquidGlass` with `variant='composer'`: frosted only, tinted
  `--sr-glass-composer`, shadow `--sr-shadow-glass-composer`. Exception to the glass text rule: it
  floats over its slot, not over code, so its text keeps the page tokens. `CommentThreads` always
  renders inset solid cards (`comment-thread-card rounded-2xl bg-window/60`) with no glass and no
  hairlines; hosts pad the stack.
- Capsule controls on glass and in threads fill with `bg-glass-control`, `-hover` and `-pressed`.
  They hold `label` (`glass-label` on an overlay) text only, never a secondary level. Use
  `<Button variant='glass'>` or `variant='prominent'`, `<ToggleGroup appearance='glass'>` (the
  `glass-lens` marks the selected segment; its `control-border` keeps the selected boundary), and
  `<Input variant='glass'>` or `<Textarea variant='glass'>`.
- The `default` and `prominent` button variants are tinted glass capsules from the `glass-action`
  utility: `--sr-glass-action` at `--sr-glass-action-opacity` (light: the tint at 95%; dark: a
  darkened tint at 88%) over a frosted backdrop. Reduced transparency or increased contrast gives a
  solid tint. "Finish Review" uses `glass` while a composer is shown or a dialog is open.
- `tinted-chip` fills a chip with `--sr-chip-color` at `--sr-chip-alpha`, with no outline. Status
  chips take the color from the text: `tinted-chip text-status-*`. Category chips set
  `--sr-chip-color` inline and keep `text-label`.
- The pane's rows use translucent fills: hover is `bg-current/6`, and the change-type badges are
  their status color at 10 %. The search field (`file-search`) is a borderless glass capsule. The
  contrast e2e test accepts a field with a 3:1 border, or a 3:1 composited fill, or an AA shown
  placeholder or visible leading icon (at its opacity) plus the 3:1 focus outline. The `glass-lens`
  marks the selected file row, focused or not; it is the list's one "you are here" mark, so no other
  row takes it. The chapter on stage shows its guide color instead: a halo on its station
  (`GuideAccent.halo`) and a solid stretch of route line. Rows in a chapter start clear of the route
  line. The token test checks the text on each of these fills.
- `scroll-edge-soft` fades the top and bottom 12 px of a scroller under floating chrome (the soft
  scroll edge). Pad the scroller so that no row is faded at rest. It has no mask under reduced
  transparency.
- The toolbar and the strips under it overlay the diff scroller. `Layout` publishes their height as
  `--sr-content-inset-top`, which sets the diff's resting offset, its `scroll-padding-top` and the
  sticky header position. The status bar overlays the bottom of the diff the same way: `Layout`
  publishes its height as `--sr-content-inset-bottom`, the diff's bottom spacer and scroll padding.
  The status bar, `InfoBar` and the desktop `FindBar` are `glass-strip`: the overlay glass with no
  rim or shadow and the denser `--sr-glass-strip` tint. A rendered image can scroll under the strip
  and the toolbar, so `styles.tokens.test.ts` checks their text, and the toolbar's lens boundary,
  over black and white too; `--sr-glass-strip` and `--sr-material-toolbar-opacity` are as
  translucent as those pairs allow. Code that measures the visible diff uses
  `utils/diff-viewport.ts` (`diffViewportBottom()` for the bottom edge). The dock (`DockLayer.tsx`:
  `ReviewDock.tsx` in Flat mode, `GuideDock.tsx` in Guided mode) floats over the bottom of the diff,
  sticky at that bottom inset, and publishes its row height as `--sr-dock-inset`, the bottom scroll
  margin of focusable diff content. It is not a scroll padding: that would also cover the sticky
  dock, and focusing a dock control would scroll the diff. The dock is always present. Its "Review
  comments" pill (in Guided mode a button next to Journey) opens `ReviewCommentsSheet`, a Liquid
  Glass sheet with the review-level threads and the inline comments by file. Comment components
  rendered in the sheet prefix their test ids with `useSurfaceTestId()` (`CommentSurfaceContext`);
  use it for any new comment-component test id.
- `cn()` knows the type ramp, so `cn('text-body', 'text-label')` keeps both classes. Add new
  `text-*` sizes there too.
- `styles.tokens.test.ts` checks AA contrast for the documented text/background pairs in both
  themes. Add a pair when a token starts carrying text.
- `styles.usage.test.ts` scans the class strings of `src` and the desktop renderer (`src/renderer`)
  for raw palette colors, hex values in arbitrary classes and off-ramp type sizes. It has no
  allowlist: use a token instead of adding an exception.
- The desktop main process copies `--sr-window`, `--sr-label` and `--sr-toolbar-height` into
  `src/main/window-chrome.ts` to paint the native title bar before the renderer loads.
  `src/main/window-chrome.tokens.test.ts` fails when they differ, so change both together.
- Platform: hosts pass `platform` (`darwin`, `linux` or `web`) to `ReviewPanel` or
  `ReviewProviders`; `ConfigProvider` renders it as `data-platform` on `.self-review`. Style
  platform differences with the `mac:`, `linux:`, `web:` and `desktop:` variants. Read it with
  `usePlatform()`, and use `modKeyLabel(platform)` for the ⌘/Ctrl glyph. Components never read
  `navigator.platform`.

### Prism themes are prebuilt and scoped

Both syntax-highlighting themes ship inside the stylesheet: `src/vendor/prism-light-scoped.css`
(prism.css under `.self-review:not(.dark)`) and `src/vendor/prism-dark-scoped.css` (prism-one-dark
under `.self-review.dark`). Toggling `dark` on the wrapper is the entire theme switch. Nothing is
injected into the document at runtime, so there are no `prismLightCss`/`prismDarkCss` props on
`ConfigProvider`, `ReviewPanel` or `SingleFileReview`; a host that imports `styles.css` has both
themes. The desktop renderer imports the same sources (`src/styles.css` and the two vendor files)
from `src/index.css` instead of the compiled `dist/styles.css`, for the same reason it imports the
package's TypeScript by relative path: no package build during development.

### Shared configuration defaults

`packages/config` (`@self-review/config`) owns the default `AppConfig` (categories, theme, view
mode, font size, ignore patterns, payload thresholds) and the clone/default factories.
`ConfigProvider` merges an embedder's `config` over `createDefaultConfig()` and exports the result
as `defaultConfig`. `src/config-defaults.ts` only re-exports the compatibility snapshots
(`DEFAULT_CONFIG`, `DEFAULT_CATEGORIES` and the other constants). The Node-only loader in
`packages/core/src/config.ts` imports the same module and merges the YAML files over it.

Both packages import `packages/config` by relative source path (`../../config/src/index`), not by
package name, the same way the desktop imports workspace source: no package build is needed in
development, and tsup bundles the module into this package's `dist`. Keep `packages/config` pure
data and browser-safe.

### Base UI portal containers

The `components/ui` overlays and controls are built on Base UI. The portal-based ones
(`alert-dialog`, `dialog`, `dropdown-menu`, `context-menu`, `popover`, `select`, `tooltip`) receive
the `.self-review` wrapper div as their `container` prop via `usePortalContainer()`. This ensures
portals render inside the scoped subtree and inherit dark-mode CSS variables.

`portalContainer` is set synchronously via a callback ref during React's commit phase, before
effects and before the browser paints. Portals always render inside the scoped subtree from the
first render onwards; there is no null-on-first-render window.

## Testing

```bash
npm run test:unit    # from package root, or
npm run test:unit:renderer   # from workspace root
```

Tests are colocated (`*.test.ts` / `*.test.tsx` next to source files). Uses jsdom environment.

Screenshot regression tests for the rendered UI live in `tests/visual/` at the repository root. They
drive the webapp harness (`tests/webapp/main.tsx`), which renders this package's source, so a change
to a component, token or stylesheet here can change a baseline. Run them from the repository root:

```bash
npm run test:visual          # compare with the committed baselines (needs Docker)
npm run test:visual:update   # rewrite baselines after a deliberate visual change
```

Both commands run inside the Playwright Docker image, so the fonts match CI. A scenario that needs
state gets a URL parameter in the harness, documented at the top of `tests/webapp/main.tsx`; for
example `?comments=resumed` loads saved comments. Check the new images before committing them.
