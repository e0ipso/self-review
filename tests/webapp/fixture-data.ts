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

import { addedFile, codeReviewFiles, fileWithHunk } from '../fixtures/code-review';
import { testHunkRows } from '../../packages/react/src/test-helpers';

export const fixtureFiles = codeReviewFiles;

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

const markdownNewDocsFile = addedFile('docs/new-docs.md', markdownNewDocsLines);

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

const renderedHtmlFile = addedFile('docs/page.html', renderedHtmlLines);

const markdownIndexLines = ["export const version = '1.0.0';"];

const markdownIndexFile = addedFile('src/index.ts', markdownIndexLines);

const markdownReadmeFile = fileWithHunk('README.md', [
  ' # README',
  '-Old content.',
  '+New content.',
  ' ',
]);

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
 * A file with three hunks, for the walkthrough guide: the guide splits its
 * first two hunks across two chapters and leaves the third unclaimed, so it
 * lands in the implicit "Everything else" chapter.
 */
const retryFile: DiffFile = {
  oldPath: 'src/retry.ts',
  newPath: 'src/retry.ts',
  changeType: 'modified',
  isBinary: false,
  hunks: [
    testHunkRows('@@ -1,3 +1,5 @@', [
      ' export async function fetchUser(id: string) {',
      '-  return http.get(`/users/${id}`);',
      '+  return withRetry(() => http.get(`/users/${id}`), {',
      '+    attempts: defaults.retryAttempts,',
      '+  });',
      ' }',
    ]),
    testHunkRows('@@ -20,3 +22,4 @@', [
      ' const defaults = {',
      '-  timeoutMs: 1000,',
      '+  timeoutMs: config.timeoutMs,',
      '+  retryAttempts: 3,',
      ' };',
    ]),
    testHunkRows('@@ -40,3 +43,3 @@', [
      ' export function describeRetry() {',
      "-  return 'retry'",
      "+  return 'retry';",
      ' }',
    ]),
  ],
};

/** The diff the walkthrough guide describes: the default fixture plus a multi-hunk file. */
export function createGuideDiffPayload(): DiffLoadPayload {
  return { files: [...fixtureFiles, retryFile], source: fixtureSource };
}

/**
 * Walkthrough guide fixture matching `createGuideDiffPayload`. Display-ready
 * payload, exactly what the Electron main process would send over
 * `guide:load` (`reconcileGuide`): the guide's groups, then the implicit
 * "Everything else" group of the files no slice mentions, in diff order.
 * `src/retry.ts` is split across "Core change" and "Configuration"; its third
 * hunk is claimed by no slice, so the UI adds it to "Everything else".
 */
export function createGuideFixturePayload(): GuideLoadPayload {
  return {
    overview: [
      '## What this change does',
      '',
      'Adds the **new feature module**, rewires `src/auth/login.ts` to use it, and reads its',
      'knobs from `src/config.ts`.',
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
        slices: [
          {
            path: 'src/new-feature.ts',
            description: 'adds the feature flags everything else reads',
            notes: [],
          },
          {
            path: 'src/auth/login.ts',
            description: 'rewrites login flow with sessions and logging',
            notes: [
              {
                line: 7,
                side: 'new',
                text: 'Failed lookups now return null instead of throwing.',
                check: 'Confirm every caller handles a null result',
              },
            ],
          },
          {
            path: 'src/retry.ts',
            description: 'wraps the user fetch in the retry helper',
            newLines: { start: 1, end: 5 },
            notes: [
              {
                line: 3,
                side: 'new',
                text: 'The attempt count comes from the defaults below.',
                check: 'Check that the attempt count is read from the defaults',
              },
            ],
          },
        ],
      },
      {
        name: 'Configuration',
        rationale: 'Settings that gate the new behavior',
        implicit: false,
        slices: [
          { path: 'src/config.ts', description: 'adds retry and timeout knobs', notes: [] },
          {
            path: 'src/retry.ts',
            description: 'adds the retry defaults',
            newLines: { start: 22, end: 25 },
            notes: [{ line: 24, side: 'new', text: 'Three attempts unless configured.' }],
          },
        ],
      },
      {
        name: 'Everything else',
        implicit: true,
        slices: [
          { path: 'README.md', notes: [] },
          { path: 'src/legacy.ts', notes: [] },
          { path: 'docs/architecture.md', notes: [] },
        ],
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
