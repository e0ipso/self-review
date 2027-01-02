# @self-review/types

Define all types in [src/index.ts](src/index.ts), the single source of truth for types shared across
packages or with Electron. Keep the layout flat at the current scale. Electron re-exports shared
types through [src/shared/types.ts](../../src/shared/types.ts).

Evaluate my claims on their merits. Push back when the evidence warrants it, and explain why.

- Export only types and interfaces. Never add runtime code, including constants, utility functions,
  or enums that emit JavaScript.
- Never add runtime dependencies to [package.json](package.json).
- Never import from sibling workspace packages, even with `import type`.
