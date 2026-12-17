// packages/core/src/commit-sha.ts
// The one pinned-commit format. A leaf module so the materializer can share it without importing
// guide parsing.

/** A full lowercase object name: 40 hex digits (SHA-1 repository) or 64 (SHA-256). */
export const FULL_COMMIT_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
