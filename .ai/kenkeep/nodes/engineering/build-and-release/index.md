# kenkeep Index: engineering / build-and-release

↑ Parent: [engineering](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Check the existing Forge bundler before changing build tooling**](practice-do-not-install-or-use-webpack.md) to learn about: Forge is the build entry point; bundling changes belong in the three webpack configs its plugin points at. #strikethroo #build #webpack
- Open [**Upload release ZIPs using the MakerZIP filenames**](practice-upload-release-zips-using-the-makerzip-filenames.md) to learn about: Upload MakerZIP archives directly by glob without renaming them. #release #packaging
- Open [**Don't support Windows**](practice-don-t-support-windows.md) to learn about: Windows is explicitly out of scope. Supported platforms are macOS and Linux (x64 and arm64). #platform #scope
- Open [**Fix webpack type-checking in the root tsconfig.json, not in a webpack config**](practice-fix-webpack-type-checking-in-the-root-tsconfig-json-not-in-a-webpack-config.md) to learn about: fork-ts-checker defaults configFile to <context>/tsconfig.json and all three webpack configs set context to the project root. #build #webpack #typescript #tsconfig
- Open [**Install libgtk-3-0, never libgtk-3-0t64**](practice-install-libgtk-3-0-never-libgtk-3-0t64.md) to learn about: libgtk-3-0 is virtual on the Ubuntu 26.04 CI runner but installs through Provides; the t64 spelling breaks the Debian 12 dev container. #apt #ubuntu #debian #devcontainer #ci #electron
- Open [**Lead each platform installation section with Homebrew**](practice-lead-each-platform-installation-section-with-homebrew.md) to learn about: Document Homebrew first within each platform section; collapse manual instructions. #installation #docs
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](practice-use-asar-unpack-not-asarunpack-in-forge-config.md) to learn about: Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither. #electron #forge #packaging #asar #xmllint
- Open [**Check each package with its own tsconfig; the root program only follows imports**](practice-check-each-package-with-its-own-tsconfig.md) to learn about: The root program includes only src/**/*, so package files the app never imports are covered by typecheck:packages alone. #typescript #tsconfig #typecheck #packages #ci
- Open [**Pin Nix fetchzip hashes to the unpacked directory**](practice-pin-nix-fetchzip-hashes-to-the-unpacked-directory.md) to learn about: A fetchzip hash covers the unpacked tree, never the archive bytes; update-flake-hash.sh prefetches with --unpack. #nix #packaging #flake #build

## Components (what exists)
- Open [**Nine tsc programs behind five typecheck npm scripts**](map-type-check-programs-and-scripts.md) to learn about: typecheck, typecheck:tests, typecheck:unit, typecheck:packages and typecheck:configs cover nine tsconfig programs; the CI lint job gates on all five. #typescript #tsconfig #typecheck #ci #build

## By topic

### #build
- Open [**CSS build pipeline for @self-review/react**](../../packages/styling/map-css-build-pipeline-for-self-review-react.md) — tsup + @tailwindcss/cli compile src/build-styles.css into dist/styles.css.
- Open [**Import only the compiled dist/styles.css from host apps**](../../packages/styling/practice-import-only-the-compiled-dist-styles-css-from-host-apps.md) — src/styles.css and src/build-styles.css are build inputs only; never import them.
- Open [**Fix webpack type-checking in the root tsconfig.json, not in a webpack config**](practice-fix-webpack-type-checking-in-the-root-tsconfig-json-not-in-a-webpack-config.md) — fork-ts-checker defaults configFile to <context>/tsconfig.json and all three webpack configs set context to the project root.
### #ci
- Open [**Nine tsc programs behind five typecheck npm scripts**](map-type-check-programs-and-scripts.md) — typecheck, typecheck:tests, typecheck:unit, typecheck:packages and typecheck:configs cover nine tsconfig programs; the CI lint job gates on all five.
- Open [**Check each package with its own tsconfig; the root program only follows imports**](practice-check-each-package-with-its-own-tsconfig.md) — The root program includes only src/**/*, so package files the app never imports are covered by typecheck:packages alone.
- Open [**Formatting is enforced by lint-staged and CI**](../git-workflow/practice-formatting-is-enforced-by-lint-staged-and-ci.md) — Prettier runs on staged files via .husky/pre-commit and CI runs npm run format:check; printWidth is 100.
### #packaging
- Open [**Re-exec with headless Ozone for windowless subcommands**](../../app/cli/practice-re-exec-with-headless-ozone-for-windowless-subcommands.md) — Packaged fuses disable RunAsNode, so ELECTRON_RUN_AS_NODE cannot make a subcommand headless; cli-dispatch re-execs.
- Open [**Upload release ZIPs using the MakerZIP filenames**](practice-upload-release-zips-using-the-makerzip-filenames.md) — Upload MakerZIP archives directly by glob without renaming them.
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](practice-use-asar-unpack-not-asarunpack-in-forge-config.md) — Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither.
### #tsconfig
- Open [**Nine tsc programs behind five typecheck npm scripts**](map-type-check-programs-and-scripts.md) — typecheck, typecheck:tests, typecheck:unit, typecheck:packages and typecheck:configs cover nine tsconfig programs; the CI lint job gates on all five.
- Open [**Check each package with its own tsconfig; the root program only follows imports**](practice-check-each-package-with-its-own-tsconfig.md) — The root program includes only src/**/*, so package files the app never imports are covered by typecheck:packages alone.
- Open [**Fix webpack type-checking in the root tsconfig.json, not in a webpack config**](practice-fix-webpack-type-checking-in-the-root-tsconfig-json-not-in-a-webpack-config.md) — fork-ts-checker defaults configFile to <context>/tsconfig.json and all three webpack configs set context to the project root.
### #typescript
- Open [**Nine tsc programs behind five typecheck npm scripts**](map-type-check-programs-and-scripts.md) — typecheck, typecheck:tests, typecheck:unit, typecheck:packages and typecheck:configs cover nine tsconfig programs; the CI lint job gates on all five.
- Open [**Check each package with its own tsconfig; the root program only follows imports**](practice-check-each-package-with-its-own-tsconfig.md) — The root program includes only src/**/*, so package files the app never imports are covered by typecheck:packages alone.
- Open [**Fix webpack type-checking in the root tsconfig.json, not in a webpack config**](practice-fix-webpack-type-checking-in-the-root-tsconfig-json-not-in-a-webpack-config.md) — fork-ts-checker defaults configFile to <context>/tsconfig.json and all three webpack configs set context to the project root.
### #electron
- Open [**Re-exec with headless Ozone for windowless subcommands**](../../app/cli/practice-re-exec-with-headless-ozone-for-windowless-subcommands.md) — Packaged fuses disable RunAsNode, so ELECTRON_RUN_AS_NODE cannot make a subcommand headless; cli-dispatch re-execs.
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](practice-use-asar-unpack-not-asarunpack-in-forge-config.md) — Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither.
- Open [**Two-process Electron architecture**](../../app/architecture/map-two-process-electron-architecture.md) — Main process owns startup, the core review session, IPC, and publication; the sandboxed renderer hosts the shared React UI through the preload electronAPI bridge.
### #typecheck
- Open [**Nine tsc programs behind five typecheck npm scripts**](map-type-check-programs-and-scripts.md) — typecheck, typecheck:tests, typecheck:unit, typecheck:packages and typecheck:configs cover nine tsconfig programs; the CI lint job gates on all five.
- Open [**Check each package with its own tsconfig; the root program only follows imports**](practice-check-each-package-with-its-own-tsconfig.md) — The root program includes only src/**/*, so package files the app never imports are covered by typecheck:packages alone.
### #webpack
- Open [**Check the existing Forge bundler before changing build tooling**](practice-do-not-install-or-use-webpack.md) — Forge is the build entry point; bundling changes belong in the three webpack configs its plugin points at.
- Open [**Fix webpack type-checking in the root tsconfig.json, not in a webpack config**](practice-fix-webpack-type-checking-in-the-root-tsconfig-json-not-in-a-webpack-config.md) — fork-ts-checker defaults configFile to <context>/tsconfig.json and all three webpack configs set context to the project root.
### #apt
- Open [**Install libgtk-3-0, never libgtk-3-0t64**](practice-install-libgtk-3-0-never-libgtk-3-0t64.md) — libgtk-3-0 is virtual on the Ubuntu 26.04 CI runner but installs through Provides; the t64 spelling breaks the Debian 12 dev container.
### #asar
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](practice-use-asar-unpack-not-asarunpack-in-forge-config.md) — Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither.
### #debian
- Open [**Install libgtk-3-0, never libgtk-3-0t64**](practice-install-libgtk-3-0-never-libgtk-3-0t64.md) — libgtk-3-0 is virtual on the Ubuntu 26.04 CI runner but installs through Provides; the t64 spelling breaks the Debian 12 dev container.
### #devcontainer
- Open [**Both e2e projects run in the dev container; the Electron tier needs two apt packages**](../testing/practice-run-the-webapp-e2e-project-in-the-dev-container.md) — npm run test:e2e and npm run test:e2e:electron both pass in the container once xauth and libgtk-3-0 are installed.
- Open [**Install Playwright's Chromium and its system libraries before the first e2e run**](../testing/practice-install-playwright-chromium-and-its-system-libraries-before-the-first-e2e-run.md) — A fresh container needs npx playwright install chromium plus sudo npx playwright install-deps chromium, or Chromium fails on libnspr4.so.
- Open [**Install libgtk-3-0, never libgtk-3-0t64**](practice-install-libgtk-3-0-never-libgtk-3-0t64.md) — libgtk-3-0 is virtual on the Ubuntu 26.04 CI runner but installs through Provides; the t64 spelling breaks the Debian 12 dev container.
### #docs
- Open [**Lead each platform installation section with Homebrew**](practice-lead-each-platform-installation-section-with-homebrew.md) — Document Homebrew first within each platform section; collapse manual instructions.
### #flake
- Open [**Pin Nix fetchzip hashes to the unpacked directory**](practice-pin-nix-fetchzip-hashes-to-the-unpacked-directory.md) — A fetchzip hash covers the unpacked tree, never the archive bytes; update-flake-hash.sh prefetches with --unpack.
### #forge
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](practice-use-asar-unpack-not-asarunpack-in-forge-config.md) — Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither.
### #installation
- Open [**Lead each platform installation section with Homebrew**](practice-lead-each-platform-installation-section-with-homebrew.md) — Document Homebrew first within each platform section; collapse manual instructions.
### #nix
- Open [**Pin Nix fetchzip hashes to the unpacked directory**](practice-pin-nix-fetchzip-hashes-to-the-unpacked-directory.md) — A fetchzip hash covers the unpacked tree, never the archive bytes; update-flake-hash.sh prefetches with --unpack.
### #packages
- Open [**@self-review/types package**](../../packages/types/map-self-review-types-package.md) — Shared TypeScript type definitions for the self-review workspace, with zero runtime dependencies.
- Open [**Keep @self-review/types free of runtime dependencies**](../../packages/types/practice-keep-self-review-types-free-of-runtime-dependencies.md) — The types package must never add runtime dependencies in package.json; it exists solely for type exports.
- Open [**npm workspaces packages**](../../packages/architecture/boundaries/map-npm-workspaces-packages.md) — Workspace packages: types, config, core, react and serve, and how the Electron app and serve consume them.
### #platform
- Open [**ReviewAdapter interface**](../../packages/architecture/react-ui/map-reviewadapter-interface.md) — Abstraction for platform-specific operations defined in src/adapter.ts.
- Open [**Use the ReviewAdapter pattern for platform-specific operations**](../../packages/architecture/react-ui/practice-use-the-reviewadapter-pattern-for-platform-specific-operations.md) — Route expand-context, image loading, output-path changes, publication and Apply through ReviewAdapter.
- Open [**Don't support Windows**](practice-don-t-support-windows.md) — Windows is explicitly out of scope. Supported platforms are macOS and Linux (x64 and arm64).
### #release
- Open [**Upload release ZIPs using the MakerZIP filenames**](practice-upload-release-zips-using-the-makerzip-filenames.md) — Upload MakerZIP archives directly by glob without renaming them.
### #scope
- Open [**Stick to markdown documentation; do not read code files during bootstrap**](../../knowledge-base/bootstrap/discovery/practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap.md) — Bootstrap extracts what's already been written down — read only markdown docs, not source code.
- Open [**Don't support Windows**](practice-don-t-support-windows.md) — Windows is explicitly out of scope. Supported platforms are macOS and Linux (x64 and arm64).
- Open [**Limit file writes to the review XML and assets directory**](../../app/practice-limit-file-writes-to-the-review-xml-and-assets-directory.md) — App writes only the output XML, a sibling .self-review-assets/ directory, and (remote mode) a temporary clone or session-owned refs, removed on exit.
### #strikethroo
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**POST_PLAN hook**](../../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.
### #ubuntu
- Open [**Install libgtk-3-0, never libgtk-3-0t64**](practice-install-libgtk-3-0-never-libgtk-3-0t64.md) — libgtk-3-0 is virtual on the Ubuntu 26.04 CI runner but installs through Provides; the t64 spelling breaks the Debian 12 dev container.
### #xmllint
- Open [**Validate self-review XML against the XSD before applying**](../../skills/apply/practice-validate-self-review-xml-against-the-xsd-before-applying.md) — Run xmllint against assets/self-review-v3.xsd before processing review feedback; stop on failure.
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](practice-use-asar-unpack-not-asarunpack-in-forge-config.md) — Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither.