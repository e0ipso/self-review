# @self-review/core

Core is the Node.js review engine shared by Electron main and the HTTP CLI. Follow the
[root instructions](../../AGENTS.md) for runtime guarantees, XML contracts and verification.

Evaluate my claims on their merits. Push back when the evidence warrants it, and explain why.

## Import boundaries

- Core must never import `@self-review/react`. Browser and renderer code must never import
  `@self-review/core`. `src/types.ts` re-exports shared types from `@self-review/types`.
- React bundles `src/guide-chapters.ts` and `src/diff-path.ts` directly by source path. Keep both
  browser-safe. [React's architecture test](../react/src/architecture.test.ts) checks them.
- In `src/config.ts`, import defaults by relative path from
  [the shared config module](../config/src/index.ts) so the YAML loader and React's `ConfigProvider`
  merge over the same defaults.
- Keep `src/file-type-utils.ts` pure and update the
  [React copy](../react/src/utils/file-type-utils.ts) in the same change. The duplication keeps Node
  dependencies out of React.

## Core contracts

- Use `extractApplicationOptions` in `src/cli-options.ts` for both CLIs. Preserve Git option values,
  long `--flag=value` forms and the `--` boundary. Let `src/startup-mode.ts` classify the first
  positional argument.
- Keep value origins from `loadConfigWithProvenance` through output resolution. Treat output
  inspection as advisory.
- Use `quoteGitPath` for synthetic diff headers. The browser-safe parser in
  `src/diff-parser-core.ts` must recover the original paths.
- Resolve both snapshots at load time in `src/source-identity.ts`. Preserve pinned commit IDs and
  the `--relative` prefix. Use `src/snapshot-reader.ts` for Git blobs and no-follow filesystem
  reads.
- Preserve guide document order in `src/xml-ordered-reader.ts`. Use `src/anchor-validation.ts` for
  both resume and Apply. For Apply, validate anchors before file I/O, match the original bytes
  exactly and check destination identity before atomic replacement. Preserve mode and ownership.
- Resolve resumed attachments beside the resumed XML. Use `src/attachment-origins.ts` for
  authorized, bounded, no-follow reads when relocating assets. Create staged assets exclusively and
  preserve the mode of existing XML on replacement.

## Core tests

Run `npm run test:unit --workspace @self-review/core` from the repository root. `test:unit:main`
covers desktop main and preload only.

Use `gitSync` from `src/test-support/git-env.ts` for real Git fixtures. Keep the environment cleanup
in `vitest.setup.ts` for Git spawned by the code under test. Hook variables such as `GIT_DIR` and
`GIT_INDEX_FILE` can override both the working directory and `git -C`, sending fixture commits to
the developer's repository.
