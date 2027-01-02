# self-review

Electron and the loopback HTTP CLI share a React UI and review engine for solo review of
AI-generated code on macOS and Linux only. Review git diffs, files, directories and GitHub PRs and
GitLab MRs. Save feedback as XML.

## Start here

<!-- prettier-ignore-start -->
<!-- >>> kenkeep:kk-index >>> -->
You are required to load [.ai/kenkeep/ENTRY.md](.ai/kenkeep/ENTRY.md), the small curated entry catalog for this repo. Enter there and descend using progressive disclosure principles.

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.
<!-- <<< kenkeep:kk-index <<< -->
<!-- prettier-ignore-end -->

- Evaluate my claims on their merits. Push back when the evidence warrants it, and explain why.
- Follow the [PRD](docs/PRD.md) for requirements and the [README](README.md) for setup, usage,
  configuration and skills.
- Verify Kenkeep paths, functions and flags against live code. Report stale nodes. Follow the entry
  catalog for planning and knowledge maintenance.
- Before package edits read the relevant [core](packages/core/AGENTS.md),
  [react](packages/react/AGENTS.md), [types](packages/types/AGENTS.md) or
  [serve](packages/serve/README.md) instructions.
- Preserve the managed block. Link indexes without copying catalogs. Keep actions here, features in
  docs and package details in package `AGENTS.md`. Omit historical counts, timings, hashes and line
  numbers.

## Setup and verification

Use Node.js 24 and npm workspaces from the root (`npm ci`). Verify tools and environment first. Do
not infer a container from `.devcontainer/`. Only in a Cursor Cloud Agent VM, check the
[cloud instructions](.cursor/cloud-instructions.md) against current scripts and tools.

Read relevant [engineering leaves](.ai/kenkeep/nodes/engineering/index.md) before implementation or
testing. Verify changed behavior with fresh results. **Docs only** require formatting and reference
checks, no app tests.

- Format changed files only per `.prettierrc` and `.prettierignore`. Respect vendored skills,
  managed knowledge and harness symlinks. Run `npx prettier --check <files>`. Pre-commit runs
  `lint-staged`, lint and unit tests. Use Conventional Commits for PR titles.
- [Scripts](package.json) and [CI](.github/workflows/ci.yml) define lint, format,
  app/test/unit/package/config typechecks, unit, webapp, serve and visual gates. Electron e2e runs
  only on pushes to `main` or manual dispatch.
- `npm start` (Electron), `npm run package` and `npm run start:serve` (CLI) build packages first.
  For packages alone use `npm run build:packages`.

### Unit tests

- Colocate tests with source. Exercise observable behavior and state transitions with real fixtures.
  Mock external boundaries where appropriate. Use real git and real listeners when testing their
  integration. Never add production bypasses for tests.
- `npm run test:unit` runs all unit suites once. To narrow it, append
  `--workspace @self-review/core`, substituting `serve` or `skill-scripts` as needed.
- `test:unit:main` and `test:unit:renderer` watch by default. For one run use
  `npx vitest run --config vitest.config.main.ts` or
  `npx vitest run --config vitest.config.renderer.ts` with an optional test path.

### End-to-end and visual tests

- Webapp (`npm run test:e2e`) and serve (`npm run test:e2e:serve`, includes build) require
  `npx playwright install chromium`. On Linux run `npx playwright install-deps chromium` for missing
  libraries, elevating if needed.
- Verify display access and diagnose launch errors. Linux `npm run test:e2e:electron` packages and
  runs via `xvfb-run --auto-servernum` even without `DISPLAY`. Require Xvfb, xauth and GTK 3 (dev
  container includes `xauth` and `libgtk-3-0`).
- Without `xvfb-run`, use an available X display. Run `npm run package`, `npx bddgen`, then
  `env -u WAYLAND_DISPLAY XDG_SESSION_TYPE=x11 DISPLAY=:0 npx playwright test --project electron`
  substituting the actual display. Keep Xvfb in CI.
- The serve/desktop comparison requires a display (use Xvfb on headless Linux) and skips a missing
  packaged app unless `SELF_REVIEW_REQUIRE_DESKTOP=1`.
- Use the Docker wrapper `npm run test:visual` for light/dark webapp and built serve comparisons
  against `tests/visual/__screenshots__/`. Use `ui:gallery` for Electron chrome. Never run the
  `visual` project directly on the host or commit baselines made outside CI's matching official
  Playwright Docker image.
- Only after a deliberate visual change, run `npm run test:visual:update` and inspect images before
  committing. When changing the version of `@playwright/test`, update both the CI `visual` image tag
  and version check, then refresh baselines.

## Code ownership

Consult [packages](.ai/kenkeep/nodes/packages/index.md) for boundaries and styling and
[app architecture](.ai/kenkeep/nodes/app/architecture/index.md) for process, IPC and state
contracts.

- Prefer simple, focused functions. Extract shared logic before extending overlapping features. Keep
  the intentionally duplicated core and react file-type utilities synchronized.
- Desktop imports workspace source by relative path. Serve uses installed packages. Honor documented
  package exceptions. Keep `packages/config/src/index.ts` pure browser-safe `AppConfig` data shared
  by core and react.
- Define types once in `packages/types/src/index.ts` with zero runtime dependencies. Desktop imports
  them via `src/shared/types.ts`. Keep IPC constants in `src/shared/ipc-channels.ts`.
- Keep git, filesystem, configuration and XML in Node-only `packages/core/src/`. Put shared handlers
  in `review-handlers.ts` with an explicit `ReviewSession` and no module-level session state. Keep
  startup decisions, config provenance, output trust, diff arguments, local loading, resume and
  intentional CLI differences in `startup.ts`.
- `src/main/` owns Electron startup, windows, menus, dialogs and quit. Register IPC in
  `src/main/ipc-handlers.ts` and HTTP routes in `packages/serve/src/server.ts`. Serve owns loopback
  transport, lifecycle and browser adapter.
- Expose typed `electronAPI` via `contextBridge` in `src/preload/preload.ts`. The `src/renderer/`
  shell uses that bridge, ES imports and `ReviewAdapter`. Keep browser code free of Node and
  Electron APIs, `nodeIntegration`, renderer `require()` and browser storage.
- Keep shared UI, hooks and review state (React context) in `packages/react/src/`. Use shadcn/ui
  controls, Prism highlighting, MDEditor for comments and shadcn `Textarea` for suggestion code.
  Suppress review shortcuts while text inputs have focus.
- Build desktop through Electron Forge. Change bundling in `webpack.main.config.ts`,
  `webpack.renderer.config.ts` or `webpack.preload.config.ts`.
- Never hand-edit `.agents/skills/*/scripts/*.cjs`. Edit `packages/skill-scripts/src/`, run
  `npm run build:skills --workspace @self-review/skill-scripts` and commit bundles with source.
  Imported core code is inlined, so core changes may also require rebuilding. `bundle.test.ts`
  catches stale bundles.

## Runtime guarantees

[App contracts](.ai/kenkeep/nodes/app/index.md) apply only at runtime, excluding development tools.

- **Output** Write review XML to a file, default `./review.xml`. Keep stdout unused and log to
  stderr with `console.error()` in the main process.
- **Network** Bundle assets locally. Outbound network access is limited to the startup update check
  and user-requested remote PR/MR loading through git and `gh`/`glab`. No telemetry or forge
  posting. Serve binds only `127.0.0.1` and enforces Host/Origin checks and a per-process capability
  on API requests. Keep the capability in memory, never persisted.
- **Publication** Route every host's review writes through `publishReview` in
  `packages/core/src/review-publisher.ts`. Keep serialization pure, stage attachments under unique
  names, and atomically replace XML only after preparation succeeds. Failed publication preserves
  the previous document and assets. Preserve no-follow checks and attachment-origin tracking.
- **Paths and git** Keep project and default output paths physically inside the launch directory.
  Explicit reviewer paths may be elsewhere. Preserve the project-config restrictions on git
  `--output`, `--ext-diff`, and `--textconv`. Spawn git with an argv array, never a shell string.
- **Snapshots** Record loaded diffs through `commitDiffData` with their source identity. Authorize
  requested paths with `authorizeReviewedPath` and read snapshots through `readReviewedContent`. Use
  `rootRelativeReviewedPath` for relative-path mapping. Unknown snapshots fail visibly; do not fall
  back to the working tree or process cwd.
- **Source changes** Only an explicit reviewer Apply action may change reviewed source. Use
  `applySuggestionForSession` and the existing safe writer. Require reviewed-path membership, a
  valid anchor, an exact original-code match, a safe regular-file destination and atomic
  replacement. Refuse `.git` paths and unsafe links. Temporary remote clones require a
  reviewer-selected destination outside the clone. Other runtime writes are limited to review
  output, its `.self-review-assets/`, and remote materialization's temporary clone or session-owned
  refs.
- **Remote reviews** Keep remote fetches in session-owned refs without checkout or working-tree
  changes. Thread mapping runs after diff loading/filtering. Propagate cancellation, enforce
  timeouts and clean up on every exit or failure. Show when optional thread sync is unavailable.
- **Desktop exit** Route desktop save/quit paths through `QuitController` in
  `src/main/quit-controller.ts`. Finish Review saves and exits only after successful publication.
  Window close and Quit offer Save & Quit / Discard / Cancel. A save failure keeps comments and the
  window open. The renderer pushes state; missing state is an error, never an empty review.
- **Guides** Keep guides read-only and separate from review output. A guide loads only from an
  explicit path and pins its diff; an invalid guide or missing commits stop startup with a
  `GuideModeError`. Preserve fixed input budgets, load diagnostics, manual retry after lazy-load
  failures, and stale async-result guards.
- **Rendering** Treat reviewed text and diagrams as untrusted. Preserve passive HTML filtering, CSS
  containment, SVG/Mermaid image isolation, strict Mermaid configuration, and rendering size/time
  limits.

## Review XML and assistant skills

Consult Kenkeep's [review XML index](.ai/kenkeep/nodes/review-xml/index.md) for schema, comment, and
anchor rules, and its [skills index](.ai/kenkeep/nodes/skills/index.md) for review workflows.

- Keep each XSD byte-identical to its constant in `packages/core/src/` (checked by
  `xsd-schema.test.ts`).
  - `.agents/skills/self-review-apply/assets/self-review-v3.xsd` matches `XSD_SCHEMA` in
    `review-schema.ts`.
  - `.agents/skills/self-review-guide/assets/self-review-guide-v2.xsd` matches `GUIDE_XSD_SCHEMA` in
    `guide-schema.ts`.
- Freeze v1/v2 schemas. Read v1/v2/v3 reviews and write only backward-compatible v3. Keep XML text
  lossless through `xml-text.ts`, with exactly one decoding pass. No `<files>` or `<comments>`
  wrapper elements.
- Validate before publication. Schema violations and XML-illegal characters fail without writing. If
  the validator cannot load, warn and emit unvalidated review XML but reject unvalidated guides.
  Core library code throws typed errors and never calls `process.exit`.
- Anchor additions and context to new lines only, deletions to old lines only. File comments have no
  anchors. Direct `<review>` child `<comment>` elements have neither anchors nor suggestions.
  Validate imported anchors centrally. Show unusable suggestions as file feedback with diagnostics.
- Preserve optional author, severity, confidence and remote provenance. Missing severity/confidence
  remains undefined and below thresholds. Keep replies flat and ordered. The root owns anchor and
  classification. Feedback consumers prioritize the last human turn.
- Read each invoked skill's instructions. [Guide](.agents/skills/self-review-guide/SKILL.md) creates
  orientation, [critique](.agents/skills/self-review-critique/SKILL.md) creates feedback,
  [apply](.agents/skills/self-review-apply/SKILL.md) consumes it, and
  [stack](.agents/skills/self-review-stack/SKILL.md) splits a large diff into review steps that each
  get a guide. `.agents/skills/` holds the real files. Preserve the `.opencode/skills/self-review-*`
  symlinks.
