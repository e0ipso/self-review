import type { DiffFile } from '../../packages/types/src';
import { testHunkRows } from '../../packages/react/src/test-helpers';

/** A single-hunk fixture from rows in unified-diff order. */
export function fileWithHunk(
  path: string,
  rows: string[],
  {
    changeType = 'modified',
    untracked = false,
    declaredNewLines,
  }: {
    changeType?: DiffFile['changeType'];
    untracked?: boolean;
    declaredNewLines?: number;
  } = {}
): DiffFile {
  const oldLines = rows.filter(row => !row.startsWith('+')).length;
  const newLines = declaredNewLines ?? rows.filter(row => !row.startsWith('-')).length;
  const oldStart = oldLines ? 1 : 0;
  const newStart = newLines ? 1 : 0;
  return {
    oldPath: changeType === 'added' ? '/dev/null' : path,
    newPath: path,
    changeType,
    isBinary: false,
    ...(untracked && { isUntracked: true }),
    hunks: [testHunkRows(`@@ -${oldStart},${oldLines} +${newStart},${newLines} @@`, rows)],
  };
}

export function addedFile(path: string, lines: string[], untracked = false): DiffFile {
  return fileWithHunk(
    path,
    lines.map(line => `+${line}`),
    { changeType: 'added', untracked }
  );
}

const configLines = Array.from({ length: 25 }, (_, i) => {
  if (i === 0) return '+export interface AppConfig {';
  if (i === 24) return '+}';
  return `+  field${i}: string;`;
});

export const codeReviewFiles: DiffFile[] = [
  fileWithHunk('README.md', [
    ' # My App',
    ' ',
    '-A simple application.',
    '+A modern application with authentication.',
    '+',
    '+See docs/ for more info.',
  ]),
  fileWithHunk(
    'src/auth/login.ts',
    [
      ' import { db } from "../db";',
      '-',
      '+import { createSession } from "../session";',
      '+import { logger } from "../logger";',
      '+',
      ' export async function login(username: string, password: string) {',
      '+  try {',
      '   const user = await db.findUser(username);',
      '   if (!user) {',
      '-    throw new Error("User not found");',
      '+    logger.warn("Login failed: user not found", { username });',
      '+    return null;',
      '   }',
      '-  const valid = checkPassword(password, user.hash);',
      '+  const valid = await verifyPassword(password, user.hash);',
      '   if (!valid) {',
      '-    throw new Error("Invalid password");',
      '+    logger.warn("Login failed: invalid password", { username });',
      '+    return null;',
      '   }',
      '-  return { id: user.id, username: user.username };',
      '+  const session = await createSession(user.id);',
      '+  return { id: user.id, username: user.username, sessionToken: session.token };',
      '+  } catch (err) {',
      '+    logger.error("Login error", { username, error: err });',
      '+    throw err;',
      '+  }',
      ' }',
      ' ',
      '-function checkPassword(input: string, hash: string): boolean {',
      '-  return input === hash; // TODO: proper hashing',
      '+async function verifyPassword(input: string, hash: string): Promise<boolean> {',
      '+  // TODO: use bcrypt',
      '+  return input === hash;',
      ' }',
    ],
    { declaredNewLines: 27 }
  ),
  fileWithHunk('src/config.ts', configLines),
  fileWithHunk(
    'src/legacy.ts',
    Array.from({ length: 40 }, (_, i) => `-// legacy line ${i + 1}`),
    { changeType: 'deleted' }
  ),
  addedFile(
    'docs/architecture.md',
    [
      '# Architecture Overview',
      '',
      'This document describes the high-level architecture of the application.',
      '',
      '## Core Modules',
      '',
      '- **Auth** — Handles user authentication and session management',
      '- **Config** — Application configuration and environment setup',
      '- **Database** — Data access layer with connection pooling',
      '',
      '## Request Lifecycle',
      '',
      'Every incoming request goes through the following stages:',
      '',
      '1. Route matching and middleware execution',
      '2. Authentication and authorization checks',
      '3. Request validation and parameter parsing',
      '4. Business logic execution',
      '5. Response serialization and delivery',
      '',
      '## Configuration',
      '',
      'The app reads configuration from environment variables and YAML files:',
      '',
      '```typescript',
      'const config = loadConfig({',
      '  env: process.env.NODE_ENV,',
      '  configDir: "./config",',
      '});',
      '```',
      '',
      '## Error Handling',
      '',
      'All errors are caught at the middleware level and transformed',
      'into structured JSON responses with appropriate HTTP status codes.',
    ],
    true
  ),
  addedFile(
    'src/new-feature.ts',
    Array.from({ length: 20 }, (_, i) => `export const feature${i + 1} = true;`),
    true
  ),
];
