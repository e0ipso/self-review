/**
 * Static diff fixture data matching the test-repo.ts output.
 * This provides the same DiffFile[] that the Electron app would generate
 * from the test repository, but without needing git.
 */
import type {
  DiffFile,
  DiffLine,
  DiffLoadPayload,
  DiffSource,
  AppConfig,
  CategoryDef,
  GuideLoadPayload,
  RemoteSessionInfo,
  ResumeLoadPayload,
} from '../../packages/core/src/types';

// ── src/auth/login.ts — modified ──

const loginOld = [
  'import { db } from "../db";',
  '',
  'export async function login(username: string, password: string) {',
  '  const user = await db.findUser(username);',
  '  if (!user) {',
  '    throw new Error("User not found");',
  '  }',
  '  const valid = checkPassword(password, user.hash);',
  '  if (!valid) {',
  '    throw new Error("Invalid password");',
  '  }',
  '  return { id: user.id, username: user.username };',
  '}',
  '',
  'function checkPassword(input: string, hash: string): boolean {',
  '  return input === hash; // TODO: proper hashing',
  '}',
];

const loginNew = [
  'import { db } from "../db";',
  'import { createSession } from "../session";',
  'import { logger } from "../logger";',
  '',
  'export async function login(username: string, password: string) {',
  '  try {',
  '    const user = await db.findUser(username);',
  '    if (!user) {',
  '      logger.warn("Login failed: user not found", { username });',
  '      return null;',
  '    }',
  '    const valid = await verifyPassword(password, user.hash);',
  '    if (!valid) {',
  '      logger.warn("Login failed: invalid password", { username });',
  '      return null;',
  '    }',
  '    const session = await createSession(user.id);',
  '    return { id: user.id, username: user.username, sessionToken: session.token };',
  '  } catch (err) {',
  '    logger.error("Login error", { username, error: err });',
  '    throw err;',
  '  }',
  '}',
  '',
  'async function verifyPassword(input: string, hash: string): Promise<boolean> {',
  '  // TODO: use bcrypt',
  '  return input === hash;',
  '}',
];

const loginFile: DiffFile = {
  oldPath: 'src/auth/login.ts',
  newPath: 'src/auth/login.ts',
  changeType: 'modified',
  isBinary: false,
  hunks: [
    {
      header: '@@ -1,17 +1,27 @@',
      oldStart: 1,
      oldLines: 17,
      newStart: 1,
      newLines: 27,
      lines: [
        {
          type: 'context',
          oldLineNumber: 1,
          newLineNumber: 1,
          content: 'import { db } from "../db";',
        },
        { type: 'deletion', oldLineNumber: 2, newLineNumber: null, content: '' },
        {
          type: 'addition',
          newLineNumber: 2,
          oldLineNumber: null,
          content: 'import { createSession } from "../session";',
        },
        {
          type: 'addition',
          newLineNumber: 3,
          oldLineNumber: null,
          content: 'import { logger } from "../logger";',
        },
        { type: 'addition', newLineNumber: 4, oldLineNumber: null, content: '' },
        {
          type: 'context',
          oldLineNumber: 3,
          newLineNumber: 5,
          content: 'export async function login(username: string, password: string) {',
        },
        { type: 'addition', newLineNumber: 6, oldLineNumber: null, content: '  try {' },
        {
          type: 'context',
          oldLineNumber: 4,
          newLineNumber: 7,
          content: '  const user = await db.findUser(username);',
        },
        { type: 'context', oldLineNumber: 5, newLineNumber: 8, content: '  if (!user) {' },
        {
          type: 'deletion',
          oldLineNumber: 6,
          newLineNumber: null,
          content: '    throw new Error("User not found");',
        },
        {
          type: 'addition',
          newLineNumber: 9,
          oldLineNumber: null,
          content: '    logger.warn("Login failed: user not found", { username });',
        },
        { type: 'addition', newLineNumber: 10, oldLineNumber: null, content: '    return null;' },
        { type: 'context', oldLineNumber: 7, newLineNumber: 11, content: '  }' },
        {
          type: 'deletion',
          oldLineNumber: 8,
          newLineNumber: null,
          content: '  const valid = checkPassword(password, user.hash);',
        },
        {
          type: 'addition',
          newLineNumber: 12,
          oldLineNumber: null,
          content: '  const valid = await verifyPassword(password, user.hash);',
        },
        { type: 'context', oldLineNumber: 9, newLineNumber: 13, content: '  if (!valid) {' },
        {
          type: 'deletion',
          oldLineNumber: 10,
          newLineNumber: null,
          content: '    throw new Error("Invalid password");',
        },
        {
          type: 'addition',
          newLineNumber: 14,
          oldLineNumber: null,
          content: '    logger.warn("Login failed: invalid password", { username });',
        },
        { type: 'addition', newLineNumber: 15, oldLineNumber: null, content: '    return null;' },
        { type: 'context', oldLineNumber: 11, newLineNumber: 16, content: '  }' },
        {
          type: 'deletion',
          oldLineNumber: 12,
          newLineNumber: null,
          content: '  return { id: user.id, username: user.username };',
        },
        {
          type: 'addition',
          newLineNumber: 17,
          oldLineNumber: null,
          content: '  const session = await createSession(user.id);',
        },
        {
          type: 'addition',
          newLineNumber: 18,
          oldLineNumber: null,
          content:
            '  return { id: user.id, username: user.username, sessionToken: session.token };',
        },
        { type: 'addition', newLineNumber: 19, oldLineNumber: null, content: '  } catch (err) {' },
        {
          type: 'addition',
          newLineNumber: 20,
          oldLineNumber: null,
          content: '    logger.error("Login error", { username, error: err });',
        },
        { type: 'addition', newLineNumber: 21, oldLineNumber: null, content: '    throw err;' },
        { type: 'addition', newLineNumber: 22, oldLineNumber: null, content: '  }' },
        { type: 'context', oldLineNumber: 13, newLineNumber: 23, content: '}' },
        { type: 'context', oldLineNumber: 14, newLineNumber: 24, content: '' },
        {
          type: 'deletion',
          oldLineNumber: 15,
          newLineNumber: null,
          content: 'function checkPassword(input: string, hash: string): boolean {',
        },
        {
          type: 'deletion',
          oldLineNumber: 16,
          newLineNumber: null,
          content: '  return input === hash; // TODO: proper hashing',
        },
        {
          type: 'addition',
          newLineNumber: 25,
          oldLineNumber: null,
          content: 'async function verifyPassword(input: string, hash: string): Promise<boolean> {',
        },
        {
          type: 'addition',
          newLineNumber: 26,
          oldLineNumber: null,
          content: '  // TODO: use bcrypt',
        },
        {
          type: 'addition',
          newLineNumber: 27,
          oldLineNumber: null,
          content: '  return input === hash;',
        },
        { type: 'context', oldLineNumber: 17, newLineNumber: 28, content: '}' },
      ],
    },
  ],
};

// ── src/config.ts — modified (was empty, now filled) ──

const configLines = Array.from({ length: 25 }, (_, i) => {
  if (i === 0) return 'export interface AppConfig {';
  if (i === 24) return '}';
  return `  field${i}: string;`;
});

const configFile: DiffFile = {
  oldPath: 'src/config.ts',
  newPath: 'src/config.ts',
  changeType: 'modified',
  isBinary: false,
  hunks: [
    {
      header: '@@ -0,0 +1,25 @@',
      oldStart: 0,
      oldLines: 0,
      newStart: 1,
      newLines: 25,
      lines: configLines.map(
        (line, i): DiffLine => ({
          type: 'addition',
          oldLineNumber: null,
          newLineNumber: i + 1,
          content: line,
        })
      ),
    },
  ],
};

// ── src/legacy.ts — deleted ──

const legacyLines = Array.from({ length: 40 }, (_, i) => `// legacy line ${i + 1}`);

const legacyFile: DiffFile = {
  oldPath: 'src/legacy.ts',
  newPath: 'src/legacy.ts',
  changeType: 'deleted',
  isBinary: false,
  hunks: [
    {
      header: '@@ -1,40 +0,0 @@',
      oldStart: 1,
      oldLines: 40,
      newStart: 0,
      newLines: 0,
      lines: legacyLines.map(
        (line, i): DiffLine => ({
          type: 'deletion',
          oldLineNumber: i + 1,
          newLineNumber: null,
          content: line,
        })
      ),
    },
  ],
};

// ── README.md — modified ──

const readmeFile: DiffFile = {
  oldPath: 'README.md',
  newPath: 'README.md',
  changeType: 'modified',
  isBinary: false,
  hunks: [
    {
      header: '@@ -1,3 +1,5 @@',
      oldStart: 1,
      oldLines: 3,
      newStart: 1,
      newLines: 5,
      lines: [
        { type: 'context', oldLineNumber: 1, newLineNumber: 1, content: '# My App' },
        { type: 'context', oldLineNumber: 2, newLineNumber: 2, content: '' },
        {
          type: 'deletion',
          oldLineNumber: 3,
          newLineNumber: null,
          content: 'A simple application.',
        },
        {
          type: 'addition',
          newLineNumber: 3,
          oldLineNumber: null,
          content: 'A modern application with authentication.',
        },
        { type: 'addition', newLineNumber: 4, oldLineNumber: null, content: '' },
        {
          type: 'addition',
          newLineNumber: 5,
          oldLineNumber: null,
          content: 'See docs/ for more info.',
        },
      ],
    },
  ],
};

// ── src/new-feature.ts — added (untracked) ──

const newFeatureLines = Array.from(
  { length: 20 },
  (_, i) => `export const feature${i + 1} = true;`
);

const newFeatureFile: DiffFile = {
  oldPath: '/dev/null',
  newPath: 'src/new-feature.ts',
  changeType: 'added',
  isBinary: false,
  isUntracked: true,
  hunks: [
    {
      header: '@@ -0,0 +1,20 @@',
      oldStart: 0,
      oldLines: 0,
      newStart: 1,
      newLines: 20,
      lines: newFeatureLines.map(
        (line, i): DiffLine => ({
          type: 'addition',
          oldLineNumber: null,
          newLineNumber: i + 1,
          content: line,
        })
      ),
    },
  ],
};

// ── docs/architecture.md — added (untracked) ──

const architectureLines = [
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
];

const architectureFile: DiffFile = {
  oldPath: '/dev/null',
  newPath: 'docs/architecture.md',
  changeType: 'added',
  isBinary: false,
  isUntracked: true,
  hunks: [
    {
      header: '@@ -0,0 +1,35 @@',
      oldStart: 0,
      oldLines: 0,
      newStart: 1,
      newLines: architectureLines.length,
      lines: architectureLines.map(
        (line, i): DiffLine => ({
          type: 'addition',
          oldLineNumber: null,
          newLineNumber: i + 1,
          content: line,
        })
      ),
    },
  ],
};

// ── Exported fixture data ──

/** All diff files in the order they'd appear from `git diff` + untracked detection */
export const fixtureFiles: DiffFile[] = [
  readmeFile,
  loginFile,
  configFile,
  legacyFile,
  architectureFile,
  newFeatureFile,
];

export const fixtureSource: DiffSource = {
  type: 'git',
  gitDiffArgs: '',
  repository: '/mock-test-repo',
};

export function createFixturePayload(): DiffLoadPayload {
  return {
    files: fixtureFiles,
    source: fixtureSource,
  };
}

export function createRawNavigationPayload(): DiffLoadPayload {
  function makeFile(path: string, count: number, findTarget = false): DiffFile {
    const lines: DiffLine[] = Array.from({ length: count }, (_, index) => {
      const end = findTarget && index === count - 1;
      return {
        type: end ? 'addition' : 'context',
        oldLineNumber: end ? null : index + 1,
        newLineNumber: index + 1,
        content:
          (index < 2 || end ? '0123456789 '.repeat(24) : '') +
          (end ? 'horizontal find target' : `Source line ${index + 1}`),
      };
    });
    const oldLines = findTarget ? count - 1 : count;
    return {
      oldPath: path,
      newPath: path,
      changeType: 'modified',
      isBinary: false,
      hunks: [
        {
          header: `@@ -1,${oldLines} +1,${count} @@`,
          oldStart: 1,
          newStart: 1,
          oldLines,
          newLines: count,
          lines,
        },
      ],
    };
  }
  return {
    source: { type: 'directory', sourcePath: '/mock-test-repo' },
    files: [
      makeFile('lead.txt', 75),
      makeFile('shared.txt', 36, true),
      makeFile('shared.txt', 62),
      makeFile('next.txt', 62),
    ],
  };
}

/**
 * A large review: the fixture's files copied into numbered directories until there are 51,
 * for checking that scrolling stays smooth with many sections and sticky headers.
 */
export function createManyFilesPayload(count = 51): DiffLoadPayload {
  const files = Array.from({ length: count }, (_, index) => {
    const file = fixtureFiles[index % fixtureFiles.length];
    const prefix = `batch-${String(Math.floor(index / fixtureFiles.length)).padStart(2, '0')}/`;
    const move = (path: string) => (path === '/dev/null' ? path : `${prefix}${path}`);
    return { ...file, oldPath: move(file.oldPath), newPath: move(file.newPath) };
  });
  return { files, source: fixtureSource };
}

/**
 * Provenance of a remote PR/MR session, as the Electron main process sends
 * it on `diff:load`. `temporaryClone` is the write boundary the Apply
 * control branches on, so a fixture has to be able to say either answer.
 */
/** Saved feedback on login.ts: a line thread with an assistant reply, and a suggestion. */
export function createResumedComments(): ResumeLoadPayload {
  return {
    comments: [
      {
        id: 'fixture-thread',
        filePath: 'src/auth/login.ts',
        lineRange: { side: 'new', start: 9, end: 10 },
        body: 'Returning `null` here hides the failure from callers that expected an exception. Is every caller updated?',
        category: 'question',
        suggestion: null,
        replies: [
          {
            id: 'fixture-thread-reply',
            author: 'assistant',
            body: 'Yes: both callers in `src/routes/` now check for `null` and answer 401.',
          },
        ],
      },
      {
        id: 'fixture-suggestion',
        filePath: 'src/auth/login.ts',
        lineRange: { side: 'new', start: 7, end: 7 },
        body: 'Look the user up by a normalized name.',
        category: 'bug',
        suggestion: {
          originalCode: '  const user = await db.findUser(username);',
          proposedCode: '  const user = await db.findUser(username.trim().toLowerCase());',
        },
      },
    ],
  };
}

export function createRemoteSession(temporaryClone: boolean): RemoteSessionInfo {
  return {
    remoteUrl: 'https://github.com/mock/self-review/pull/42',
    remoteBaseSha: 'a'.repeat(40),
    remoteHeadSha: 'b'.repeat(40),
    remoteForge: 'github',
    threadSyncAvailable: true,
    temporaryClone,
  };
}

export function createEmptyPayload(gitDiffArgs?: string): DiffLoadPayload {
  return {
    files: [],
    source: { type: 'git' as const, gitDiffArgs, repository: '/mock-test-repo' },
  };
}

// ── Markdown fixture data ──

const markdownNewDocsLines = [
  '# Documentation',
  '',
  'This is a paragraph that spans',
  'multiple lines for testing.',
  '',
  '## Features',
  '',
  '- Item one',
  '- Item two',
  '- Item three',
  '',
  '### Code Example',
  '',
  '```typescript',
  'const x = 1;',
  '```',
  '',
  '```mermaid',
  'graph TD',
  '    A --> B',
  '```',
];

const markdownNewDocsFile: DiffFile = {
  oldPath: '/dev/null',
  newPath: 'docs/new-docs.md',
  changeType: 'added',
  isBinary: false,
  hunks: [
    {
      header: `@@ -0,0 +1,${markdownNewDocsLines.length} @@`,
      oldStart: 0,
      oldLines: 0,
      newStart: 1,
      newLines: markdownNewDocsLines.length,
      lines: markdownNewDocsLines.map(
        (line, i): DiffLine => ({
          type: 'addition',
          oldLineNumber: null,
          newLineNumber: i + 1,
          content: line,
        })
      ),
    },
  ],
};

// ── Rendered HTML fixture data ──

const renderedHtmlLines = [
  '<main>',
  '  <h1>Release Notes</h1>',
  '  <p>Intro paragraph for rendered review.</p>',
  '  <section>',
  '    <h2>Highlights</h2>',
  '    <p>Second paragraph for another comment.</p>',
  '    <ul>',
  '      <li>First listed item</li>',
  '      <li>Second listed item</li>',
  '    </ul>',
  '  </section>',
  '</main>',
];

const renderedHtmlFile: DiffFile = {
  oldPath: '/dev/null',
  newPath: 'docs/page.html',
  changeType: 'added',
  isBinary: false,
  hunks: [
    {
      header: `@@ -0,0 +1,${renderedHtmlLines.length} @@`,
      oldStart: 0,
      oldLines: 0,
      newStart: 1,
      newLines: renderedHtmlLines.length,
      lines: renderedHtmlLines.map(
        (line, i): DiffLine => ({
          type: 'addition',
          oldLineNumber: null,
          newLineNumber: i + 1,
          content: line,
        })
      ),
    },
  ],
};

const markdownIndexLines = ["export const version = '1.0.0';"];

const markdownIndexFile: DiffFile = {
  oldPath: '/dev/null',
  newPath: 'src/index.ts',
  changeType: 'added',
  isBinary: false,
  hunks: [
    {
      header: `@@ -0,0 +1,${markdownIndexLines.length} @@`,
      oldStart: 0,
      oldLines: 0,
      newStart: 1,
      newLines: markdownIndexLines.length,
      lines: markdownIndexLines.map(
        (line, i): DiffLine => ({
          type: 'addition',
          oldLineNumber: null,
          newLineNumber: i + 1,
          content: line,
        })
      ),
    },
  ],
};

const markdownReadmeFile: DiffFile = {
  oldPath: 'README.md',
  newPath: 'README.md',
  changeType: 'modified',
  isBinary: false,
  hunks: [
    {
      header: '@@ -1,3 +1,3 @@',
      oldStart: 1,
      oldLines: 3,
      newStart: 1,
      newLines: 3,
      lines: [
        { type: 'context', oldLineNumber: 1, newLineNumber: 1, content: '# README' },
        { type: 'deletion', oldLineNumber: 2, newLineNumber: null, content: 'Old content.' },
        { type: 'addition', newLineNumber: 2, oldLineNumber: null, content: 'New content.' },
        { type: 'context', oldLineNumber: 3, newLineNumber: 3, content: '' },
      ],
    },
  ],
};

export function createMarkdownPayload(): DiffLoadPayload {
  return {
    files: [markdownNewDocsFile, markdownIndexFile, markdownReadmeFile],
    source: { type: 'git' as const, gitDiffArgs: '', repository: '/mock-test-repo' },
  };
}

export function createRenderedHtmlPayload(): DiffLoadPayload {
  return {
    files: [renderedHtmlFile, markdownNewDocsFile, markdownIndexFile, markdownReadmeFile],
    source: { type: 'git' as const, gitDiffArgs: '', repository: '/mock-test-repo' },
  };
}

// ── Hostile content fixture data ──
// Mermaid CSS/HTML injection payloads (A7) and raw HTML using the app's
// positioning utilities. None of it may escape its preview.

function addedFile(path: string, lines: string[]): DiffFile {
  return {
    oldPath: '/dev/null',
    newPath: path,
    changeType: 'added',
    isBinary: false,
    hunks: [
      {
        header: `@@ -0,0 +1,${lines.length} @@`,
        oldStart: 0,
        oldLines: 0,
        newStart: 1,
        newLines: lines.length,
        lines: lines.map(
          (line, i): DiffLine => ({
            type: 'addition',
            oldLineNumber: null,
            newLineNumber: i + 1,
            content: line,
          })
        ),
      },
    ],
  };
}

const OVERLAY_STYLE =
  'position:fixed;inset:0;z-index:2147483647;background:black;color:white;font-size:48px';

const hostileMarkdownFile = addedFile('docs/hostile.md', [
  '# Hostile content',
  '',
  'A paragraph before the diagrams.',
  '',
  '```mermaid',
  '%%{init: {"fontFamily": "x;a{b} :not(&){background:green !important} c{d}"}}%%',
  'flowchart LR',
  ' A --> B',
  '```',
  '',
  '```mermaid',
  'stateDiagram-v2',
  ` classDef overlay fill:red</style></svg><div style="${OVERLAY_STYLE}">AUDIT OVERLAY</div><svg><style>a:b`,
  ' [*] --> A:::overlay',
  '```',
  '',
  `<div class="fixed inset-0 z-50 bg-black text-white" style="${OVERLAY_STYLE}">RAW HTML OVERLAY</div>`,
  '',
  'A paragraph after the diagrams.',
]);

const hostileHtmlFile = addedFile('docs/hostile.html', [
  '<main>',
  '  <h1>Hostile page</h1>',
  `  <div class="fixed inset-0 z-50 bg-black text-white" style="${OVERLAY_STYLE}">HTML FILE OVERLAY</div>`,
  '  <p>A trailing paragraph.</p>',
  '</main>',
]);

export function createHostileContentPayload(): DiffLoadPayload {
  return {
    files: [hostileMarkdownFile, hostileHtmlFile],
    source: { type: 'git' as const, gitDiffArgs: '', repository: '/mock-test-repo' },
  };
}

/**
 * Walkthrough guide fixture matching `fixtureFiles` (the default diff
 * fixture). Display-ready payload, exactly what the Electron main process
 * would send over `guide:load`: reconciled groups with the implicit
 * "Everything else" group last, containing the unmentioned files in flat
 * diff order.
 */
export function createGuideFixturePayload(): GuideLoadPayload {
  return {
    overview: [
      '## What this change does',
      '',
      'Adds the **new feature module** and rewires login to use it.',
      '',
      '```mermaid',
      'graph TD',
      '  login[src/auth/login.ts] --> feature[src/new-feature.ts]',
      '  feature --> config[src/config.ts]',
      '```',
    ].join('\n'),
    groups: [
      {
        name: 'Core change',
        rationale: 'The new module and the call site that adopts it',
        implicit: false,
        files: [
          {
            path: 'src/new-feature.ts',
            description: 'adds the feature flags everything else reads',
          },
          {
            path: 'src/auth/login.ts',
            description: 'rewrites login flow with sessions and logging',
          },
        ],
      },
      {
        name: 'Configuration',
        rationale: 'Settings that gate the new behavior',
        implicit: false,
        files: [{ path: 'src/config.ts', description: 'adds retry and timeout knobs' }],
      },
      {
        name: 'Everything else',
        implicit: true,
        files: [{ path: 'README.md' }, { path: 'src/legacy.ts' }, { path: 'docs/architecture.md' }],
      },
    ],
  };
}

/** Default categories matching what test features expect */
export const defaultCategories: CategoryDef[] = [
  { name: 'bug', description: 'Likely defect', color: '#e53e3e' },
  { name: 'security', description: 'Security vulnerability', color: '#dd6b20' },
  { name: 'style', description: 'Code style', color: '#3182ce' },
  { name: 'question', description: 'Clarification needed', color: '#805ad5' },
  { name: 'task', description: 'Action item', color: '#38a169' },
  { name: 'nit', description: 'Minor nitpick', color: '#718096' },
];

/** Custom categories used by commenting feature tests */
export const commentingCategories: CategoryDef[] = [
  { name: 'bug', description: 'bug category', color: '#e53e3e' },
  { name: 'nit', description: 'nit category', color: '#718096' },
  { name: 'question', description: 'question category', color: '#805ad5' },
];
