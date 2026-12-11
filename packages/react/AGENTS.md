# @self-review/react

Embeddable React components for code review UI: diff viewer, file tree, commenting, and syntax
highlighting.

## Purpose

Reusable UI layer consumed by the Electron renderer and the webapp e2e test harness. Provides
`ReviewPanel` as the main entry point and exports individual components for custom composition.

## Constraints

- **Browser-only.** No Node.js APIs (`fs`, `child_process`, `path`). This package runs in renderer
  processes and browser environments.
- **No imports from `@self-review/core`.** Core has Node-only dependencies. Importing from it, even
  a single function, risks pulling Node code into the browser bundle. Use `@self-review/types` for
  shared type definitions.
- **`file-type-utils.ts` is duplicated from `@self-review/core`.** The file at
  `src/utils/file-type-utils.ts` is an intentional copy of `packages/core/src/file-type-utils.ts`.
  Both copies must be kept in sync. See the comment in the file for rationale.
- **Adapter pattern for platform integration.** The `ReviewAdapter` interface abstracts
  platform-specific operations (expand context, load images, change output path). The Electron app
  and webapp e2e harness each provide their own adapter implementation.

## Review session semantics

`ReviewProvider` (`src/context/ReviewContext.tsx`) exports exactly the session on screen. Its JSDoc
is the contract; in short:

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
│   ├── Layout.tsx         # Two-panel layout (file tree + diff viewer)
│   ├── FileTree.tsx       # File list, search, viewed checkboxes
│   ├── Toolbar.tsx        # View mode, expand/collapse, theme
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
  directives, CSS custom property definitions (`:root`, `.dark`), and component-level overrides. Do
  not import this file directly from a host app.
- `src/build-styles.css`, **Tailwind CLI entrypoint**. Imports `tailwindcss`, the typography plugin,
  `styles.css`, and adds `@source "../dist"` to scan compiled JS for class names. Not shipped in the
  package.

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
`src/config-defaults.ts` re-exports its browser-safe constants for this package and its tests.
`ConfigProvider` merges an embedder's `config` over the defaults and exports the result as
`defaultConfig`. The Node-only loader in `packages/core/src/config.ts` imports the same module.

Both packages import `packages/config` by relative source path (`../../config/src/index`), not by
package name, the same way the desktop imports workspace source: no package build is needed in
development, and tsup bundles the module into this package's `dist`. Keep `packages/config` pure
data and browser-safe.

### Radix/Base UI portal containers

All shadcn/ui portal-based components (`alert-dialog`, `dropdown-menu`, `select`, `tooltip`) receive
the `.self-review` wrapper div as their `container` prop via `useConfig().portalContainer`. This
ensures portals render inside the scoped subtree and inherit dark-mode CSS variables.

`portalContainer` is set synchronously via a callback ref during React's commit phase, before
effects and before the browser paints. Portals always render inside the scoped subtree from the
first render onwards; there is no null-on-first-render window.

## Testing

```bash
npm run test:unit    # from package root, or
npm run test:unit:renderer   # from workspace root
```

Tests are colocated (`*.test.ts` / `*.test.tsx` next to source files). Uses jsdom environment.
