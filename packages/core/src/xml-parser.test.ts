import { describe, it, expect, vi } from 'vitest';
import { parseReviewXmlString } from './xml-parser';
import { ReviewXmlError } from './xml-errors';
import { MAX_REVIEW_ATTACHMENTS } from './input-budgets';
import { serializeReview } from './xml-serializer';
import type { ReviewState, FileReviewState, ReviewComment } from './types';

// Mock xmllint-wasm for serializer tests
vi.mock('xmllint-wasm', () => ({
  validateXML: vi.fn(() => Promise.resolve({ valid: true, errors: [] })),
}));

describe('parseReviewXmlString', () => {
  describe('basic parsing', () => {
    it('parses empty review (no files)', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toEqual([]);
      expect(result.gitDiffArgs).toBe('--staged');
    });

    it('keeps the text around a processing instruction or comment in a body', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment>
      <body>Before <?note here?> after</body>
      <category>is<!-- c -->sue</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].body).toBe('Before  after');
      expect(result.comments[0].category).toBe('issue');
    });

    it('parses single comment with all fields', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="15">
      <body>Test comment body</body>
      <category>issue</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].filePath).toBe('src/main.ts');
      expect(result.comments[0].body).toBe('Test comment body');
      expect(result.comments[0].category).toBe('issue');
      expect(result.comments[0].lineRange).toEqual({
        side: 'new',
        start: 10,
        end: 15,
      });
    });

    it('extracts file path, body, and category correctly', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="HEAD~1"
        repository="/repo">
  <file path="src/utils.ts" change-type="added" viewed="false">
    <comment>
      <body>This is a great addition!</body>
      <category>praise</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].filePath).toBe('src/utils.ts');
      expect(result.comments[0].body).toBe('This is a great addition!');
      expect(result.comments[0].category).toBe('praise');
    });

    it('parses review with multiple files', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/file1.ts" change-type="modified" viewed="true">
    <comment>
      <body>Comment on file 1</body>
      <category>note</category>
    </comment>
  </file>
  <file path="src/file2.ts" change-type="added" viewed="true" />
  <file path="src/file3.ts" change-type="deleted" viewed="false">
    <comment>
      <body>Comment on file 3</body>
      <category>question</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(2);
      expect(result.comments[0].filePath).toBe('src/file1.ts');
      expect(result.comments[1].filePath).toBe('src/file3.ts');
    });

    it('extracts git-diff-args from review attributes', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="main..feature"
        repository="/repo">
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.gitDiffArgs).toBe('main..feature');
    });

    it('parses git source from review attributes', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/home/user/repo">
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.source).toEqual({
        type: 'git',
        gitDiffArgs: '--staged',
        repository: '/home/user/repo',
      });
    });

    it('parses directory source from source-path attribute', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        source-path="/home/user/my-project">
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.source).toEqual({
        type: 'directory',
        sourcePath: '/home/user/my-project',
      });
      expect(result.gitDiffArgs).toBe('');
    });

    it('parses welcome source when no source attributes present', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z">
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.source).toEqual({ type: 'welcome' });
    });
  });

  describe('review-level sentinel file path', () => {
    it('preserves comments in a file with an empty path (review-level sentinel)', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3"
        timestamp="2024-01-15T10:30:00Z"
        remote-url="https://github.com/owner/repo/pull/42"
        remote-forge="github">
  <file path="" change-type="modified" viewed="false">
    <comment author="octocat" remote-id="rt-1">
      <body>Review-level thread with no anchor</body>
      <category></category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].filePath).toBe('');
      expect(result.comments[0].remoteId).toBe('rt-1');
    });

    it('still skips file elements without a path attribute', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2024-01-15T10:30:00Z">
  <file change-type="modified" viewed="false">
    <comment>
      <body>Comment on a malformed file element</body>
      <category></category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toEqual([]);
    });
  });

  describe('line ranges', () => {
    it('parses new line range for added lines', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/utils.ts" change-type="modified" viewed="false">
    <comment new-line-start="10" new-line-end="15">
      <body>This needs fixing</body>
      <category>issue</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].lineRange).toEqual({
        side: 'new',
        start: 10,
        end: 15,
      });
    });

    it('parses old line range for deleted lines', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="HEAD~1"
        repository="/repo">
  <file path="src/deleted.ts" change-type="modified" viewed="true">
    <comment old-line-start="5" old-line-end="10">
      <body>Why was this removed?</body>
      <category>question</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].lineRange).toEqual({
        side: 'old',
        start: 5,
        end: 10,
      });
    });

    it('handles file-level comments (no line attributes)', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment>
      <body>Why this approach?</body>
      <category>question</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].lineRange).toBeNull();
    });

    it('parses single-line comment (start equals end)', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/test.ts" change-type="modified" viewed="true">
    <comment new-line-start="42" new-line-end="42">
      <body>Single line</body>
      <category>note</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].lineRange).toEqual({
        side: 'new',
        start: 42,
        end: 42,
      });
    });
  });

  describe('suggestions', () => {
    it('parses suggestion blocks with originalCode and proposedCode', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="main"
        repository="/repo">
  <file path="src/bug.ts" change-type="modified" viewed="false">
    <comment new-line-start="42" new-line-end="42">
      <body>Fix this</body>
      <category>bug</category>
      <suggestion>
        <original-code>const x = foo();</original-code>
        <proposed-code>const x = bar();</proposed-code>
      </suggestion>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].suggestion).toEqual({
        originalCode: 'const x = foo();',
        proposedCode: 'const x = bar();',
      });
    });

    it('handles comment without suggestion', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/test.ts" change-type="modified" viewed="true">
    <comment>
      <body>No suggestion here</body>
      <category>note</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].suggestion).toBeNull();
    });

    it('parses multiline suggestion code', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/test.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="15">
      <body>Refactor this</body>
      <category>suggestion</category>
      <suggestion>
        <original-code>function foo() {
  return bar();
}</original-code>
        <proposed-code>const foo = () => bar();</proposed-code>
      </suggestion>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].suggestion?.originalCode).toBe(
        'function foo() {\n  return bar();\n}'
      );
      expect(result.comments[0].suggestion?.proposedCode).toBe('const foo = () => bar();');
    });
  });

  describe('error handling', () => {
    it('throws a typed error, never exiting, when the root element is missing', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<root>
  <file path="test.ts" />
</root>`;
      const mockExit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

      let caught: unknown;
      try {
        parseReviewXmlString(xml);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(ReviewXmlError);
      expect((caught as ReviewXmlError).code).toBe('missing-root');
      expect((caught as ReviewXmlError).message).toMatch(/missing <review> root element/);
      expect(mockExit).not.toHaveBeenCalled();
      mockExit.mockRestore();
    });

    it('throws a typed error with a readable message when the document is not XML', () => {
      const mockExit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);

      let caught: unknown;
      try {
        parseReviewXmlString('<review><file path="a.ts"><comment></review>');
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(ReviewXmlError);
      expect((caught as ReviewXmlError).code).toBe('parse-failed');
      expect((caught as ReviewXmlError).message).not.toContain('[object Object]');
      expect((caught as ReviewXmlError).message.length).toBeGreaterThan(20);
      expect(mockExit).not.toHaveBeenCalled();
      mockExit.mockRestore();
    });

    it('handles missing optional fields gracefully', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/test.ts" change-type="modified" viewed="true">
    <comment>
      <body></body>
      <category></category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].body).toBe('');
      expect(result.comments[0].category).toBe('');
      expect(result.comments[0].suggestion).toBeNull();
    });

    it('handles file with no path attribute gracefully', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file change-type="modified" viewed="true">
    <comment>
      <body>Test</body>
      <category>note</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      // Should skip file without path
      expect(result.comments).toEqual([]);
    });

    it('handles lenient XML parsing', () => {
      // fast-xml-parser is lenient and will parse malformed XML
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="test.ts" change-type="modified" viewed="true" />
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toEqual([]);
      expect(result.gitDiffArgs).toBe('--staged');
    });
  });

  describe('special characters', () => {
    it('handles escaped XML entities in body', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="test.ts" change-type="modified" viewed="true">
    <comment>
      <body>Use &lt;Component&gt; with &amp; symbol and &quot;quotes&quot;</body>
      <category>note</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].body).toBe('Use <Component> with & symbol and "quotes"');
    });

    it('handles escaped entities in suggestion code', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="test.ts" change-type="modified" viewed="true">
    <comment new-line-start="1" new-line-end="1">
      <body>Fix comparison</body>
      <category>bug</category>
      <suggestion>
        <original-code>if (x &lt; 5 &amp;&amp; y &gt; 10) { }</original-code>
        <proposed-code>if (x &lt;= 5 || y &gt;= 10) { }</proposed-code>
      </suggestion>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].suggestion?.originalCode).toBe('if (x < 5 && y > 10) { }');
      expect(result.comments[0].suggestion?.proposedCode).toBe('if (x <= 5 || y >= 10) { }');
    });
  });

  describe('round-trip', () => {
    it('serialize then parse yields equivalent data', async () => {
      const original: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [
          {
            path: 'src/test.ts',
            changeType: 'modified',
            viewed: true,
            comments: [
              {
                id: 'id-1',
                filePath: 'src/test.ts',
                lineRange: { side: 'new', start: 5, end: 10 },
                body: 'Test comment',
                category: 'note',
                suggestion: {
                  originalCode: 'old',
                  proposedCode: 'new',
                },
              },
            ],
          },
        ],
      };

      const { xml } = await serializeReview(original, '/tmp/test-review.xml');
      const parsed = parseReviewXmlString(xml);

      expect(parsed.comments).toHaveLength(1);
      expect(parsed.comments[0].filePath).toBe(original.files[0].comments[0].filePath);
      expect(parsed.comments[0].body).toBe(original.files[0].comments[0].body);
      expect(parsed.comments[0].category).toBe(original.files[0].comments[0].category);
      expect(parsed.comments[0].lineRange).toEqual(original.files[0].comments[0].lineRange);
      expect(parsed.comments[0].suggestion).toEqual(original.files[0].comments[0].suggestion);
      expect(parsed.gitDiffArgs).toBe(
        (original.source as { type: 'git'; gitDiffArgs: string }).gitDiffArgs
      );
    });

    it('round-trip preserves severity and confidence', async () => {
      const original: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [
          {
            path: 'src/test.ts',
            changeType: 'modified',
            viewed: true,
            comments: [
              {
                id: 'id-1',
                filePath: 'src/test.ts',
                lineRange: { side: 'new', start: 5, end: 10 },
                body: 'Test comment',
                category: 'bug',
                suggestion: null,
                author: 'Claude Opus 5',
                severity: 'major',
                confidence: 'medium',
              },
            ],
          },
        ],
      };

      const parsed = parseReviewXmlString(
        (await serializeReview(original, '/tmp/test-review.xml')).xml
      );

      expect(parsed.comments[0].author).toBe('Claude Opus 5');
      expect(parsed.comments[0].severity).toBe('major');
      expect(parsed.comments[0].confidence).toBe('medium');
    });

    // Absent must stay absent: a consumer reads absent as "below every floor",
    // so materializing a default here would silently change that meaning.
    it('round-trip leaves absent signals absent rather than defaulting them', async () => {
      const original: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [
          {
            path: 'src/test.ts',
            changeType: 'modified',
            viewed: true,
            comments: [
              {
                id: 'id-1',
                filePath: 'src/test.ts',
                lineRange: null,
                body: 'Human comment',
                category: 'note',
                suggestion: null,
              },
            ],
          },
        ],
      };

      const { xml } = await serializeReview(original, '/tmp/test-review.xml');
      const parsed = parseReviewXmlString(xml);

      expect(xml).not.toContain('severity=');
      expect(xml).not.toContain('confidence=');
      expect(parsed.comments[0].severity).toBeUndefined();
      expect(parsed.comments[0].confidence).toBeUndefined();
    });

    it('round-trip with directory source', async () => {
      const original: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'directory', sourcePath: '/home/user/my-project' },
        files: [
          {
            path: 'src/app.ts',
            changeType: 'added',
            viewed: true,
            comments: [
              {
                id: 'dir-1',
                filePath: 'src/app.ts',
                lineRange: { side: 'new', start: 1, end: 5 },
                body: 'Directory review comment',
                category: 'note',
                suggestion: null,
              },
            ],
          },
        ],
      };

      const { xml } = await serializeReview(original, '/tmp/test-review.xml');
      const parsed = parseReviewXmlString(xml);

      expect(parsed.source).toEqual({
        type: 'directory',
        sourcePath: '/home/user/my-project',
      });
      expect(parsed.comments).toHaveLength(1);
      expect(parsed.comments[0].body).toBe('Directory review comment');
      expect(parsed.gitDiffArgs).toBe('');
    });

    it('round-trip with welcome source', async () => {
      const original: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'welcome' },
        files: [],
      };

      const { xml } = await serializeReview(original, '/tmp/test-review.xml');
      const parsed = parseReviewXmlString(xml);

      expect(parsed.source).toEqual({ type: 'welcome' });
    });

    it('round-trip with file-level comment', async () => {
      const original: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: 'main', repository: '/repo' },
        files: [
          {
            path: 'README.md',
            changeType: 'modified',
            viewed: true,
            comments: [
              {
                id: 'file-comment',
                filePath: 'README.md',
                lineRange: null,
                body: 'Overall documentation looks good',
                category: 'praise',
                suggestion: null,
              },
            ],
          },
        ],
      };

      const { xml } = await serializeReview(original, '/tmp/test-review.xml');
      const parsed = parseReviewXmlString(xml);

      expect(parsed.comments).toHaveLength(1);
      expect(parsed.comments[0].lineRange).toBeNull();
      expect(parsed.comments[0].body).toBe('Overall documentation looks good');
    });

    it('round-trip with old line range', async () => {
      const original: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: 'HEAD~1', repository: '/repo' },
        files: [
          {
            path: 'src/deleted.ts',
            changeType: 'modified',
            viewed: false,
            comments: [
              {
                id: 'old-line',
                filePath: 'src/deleted.ts',
                lineRange: { side: 'old', start: 10, end: 15 },
                body: 'Why delete this?',
                category: 'question',
                suggestion: null,
              },
            ],
          },
        ],
      };

      const { xml } = await serializeReview(original, '/tmp/test-review.xml');
      const parsed = parseReviewXmlString(xml);

      expect(parsed.comments[0].lineRange).toEqual({
        side: 'old',
        start: 10,
        end: 15,
      });
    });

    it('round-trip with special characters', async () => {
      const original: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [
          {
            path: 'src/test.ts',
            changeType: 'modified',
            viewed: true,
            comments: [
              {
                id: 'special',
                filePath: 'src/test.ts',
                lineRange: { side: 'new', start: 1, end: 1 },
                body: 'Use <Component> with & "quotes" and \'apostrophes\'',
                category: 'note',
                suggestion: {
                  originalCode: 'if (x < 5 && y > 10)',
                  proposedCode: 'if (x >= 5 || y <= 10)',
                },
              },
            ],
          },
        ],
      };

      const { xml } = await serializeReview(original, '/tmp/test-review.xml');
      const parsed = parseReviewXmlString(xml);

      expect(parsed.comments[0].body).toBe('Use <Component> with & "quotes" and \'apostrophes\'');
      expect(parsed.comments[0].suggestion?.originalCode).toBe('if (x < 5 && y > 10)');
      expect(parsed.comments[0].suggestion?.proposedCode).toBe('if (x >= 5 || y <= 10)');
    });

    it('round-trip with multiple files and comments', async () => {
      const original: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: 'main..feature', repository: '/home/user/project' },
        files: [
          {
            path: 'src/file1.ts',
            changeType: 'modified',
            viewed: true,
            comments: [
              {
                id: 'c1',
                filePath: 'src/file1.ts',
                lineRange: { side: 'new', start: 1, end: 1 },
                body: 'Comment 1',
                category: 'note',
                suggestion: null,
              },
              {
                id: 'c2',
                filePath: 'src/file1.ts',
                lineRange: { side: 'new', start: 5, end: 10 },
                body: 'Comment 2',
                category: 'issue',
                suggestion: { originalCode: 'a', proposedCode: 'b' },
              },
            ],
          },
          {
            path: 'src/file2.ts',
            changeType: 'added',
            viewed: true,
            comments: [],
          },
          {
            path: 'src/file3.ts',
            changeType: 'deleted',
            viewed: false,
            comments: [
              {
                id: 'c3',
                filePath: 'src/file3.ts',
                lineRange: null,
                body: 'File comment',
                category: 'question',
                suggestion: null,
              },
            ],
          },
        ],
      };

      const { xml } = await serializeReview(original, '/tmp/test-review.xml');
      const parsed = parseReviewXmlString(xml);

      expect(parsed.comments).toHaveLength(3);
      expect(parsed.comments[0].filePath).toBe('src/file1.ts');
      expect(parsed.comments[1].filePath).toBe('src/file1.ts');
      expect(parsed.comments[2].filePath).toBe('src/file3.ts');
    });
  });

  describe('real-world scenarios', () => {
    it('parses complex review with mixed comment types', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="main..feature"
        repository="/home/user/project">
  <file path="src/components/Button.tsx" change-type="modified" viewed="true">
    <comment new-line-start="15" new-line-end="20">
      <body>Consider using a const for this value</body>
      <category>suggestion</category>
    </comment>
    <comment>
      <body>Overall structure looks good</body>
      <category>praise</category>
    </comment>
  </file>
  <file path="src/utils/helpers.ts" change-type="added" viewed="true" />
  <file path="src/legacy/old.ts" change-type="deleted" viewed="false">
    <comment old-line-start="10" old-line-end="10">
      <body>Why was this function removed?</body>
      <category>question</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(3);
      expect(result.comments[0].lineRange?.side).toBe('new');
      expect(result.comments[1].lineRange).toBeNull();
      expect(result.comments[2].lineRange?.side).toBe('old');
      expect(result.gitDiffArgs).toBe('main..feature');
    });

    it('handles multiple comments with suggestions', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/app.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>Fix bug</body>
      <category>bug</category>
      <suggestion>
        <original-code>const x = 1;</original-code>
        <proposed-code>const x = 2;</proposed-code>
      </suggestion>
    </comment>
    <comment new-line-start="20" new-line-end="25">
      <body>Refactor this</body>
      <category>suggestion</category>
      <suggestion>
        <original-code>function foo() {}</original-code>
        <proposed-code>const foo = () =&gt; {}</proposed-code>
      </suggestion>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(2);
      expect(result.comments[0].suggestion).toBeTruthy();
      expect(result.comments[1].suggestion).toBeTruthy();
      expect(result.comments[1].suggestion?.proposedCode).toBe('const foo = () => {}');
    });
  });

  describe('attachment parsing', () => {
    it('parses attachment elements into Attachment objects', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="test.ts" change-type="modified" viewed="true">
    <comment new-line-start="1" new-line-end="1">
      <body>test comment</body>
      <category>bug</category>
      <attachment path=".self-review-assets/img-001.png" media-type="image/png" />
    </comment>
  </file>
</review>`;
      const result = parseReviewXmlString(xml);
      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].attachments).toHaveLength(1);
      expect(result.comments[0].attachments![0].fileName).toBe('.self-review-assets/img-001.png');
      expect(result.comments[0].attachments![0].mediaType).toBe('image/png');
      expect(result.comments[0].attachments![0].data).toBeUndefined();
    });

    it('parses multiple attachments on a single comment', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="test.ts" change-type="modified" viewed="true">
    <comment new-line-start="1" new-line-end="1">
      <body>test</body>
      <category>bug</category>
      <attachment path=".self-review-assets/img-001.png" media-type="image/png" />
      <attachment path=".self-review-assets/img-002.jpg" media-type="image/jpeg" />
    </comment>
  </file>
</review>`;
      const result = parseReviewXmlString(xml);
      expect(result.comments[0].attachments).toHaveLength(2);
      expect(result.comments[0].attachments![0].mediaType).toBe('image/png');
      expect(result.comments[0].attachments![1].mediaType).toBe('image/jpeg');
    });

    it('handles XML without attachments (backward compatibility)', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="test.ts" change-type="modified" viewed="true">
    <comment new-line-start="1" new-line-end="1">
      <body>test</body>
      <category>bug</category>
    </comment>
  </file>
</review>`;
      const result = parseReviewXmlString(xml);
      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].attachments).toBeUndefined();
    });
  });

  describe('reply parsing', () => {
    it('parses three replies in document order with authors preserved', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10" author="claude-opus-4">
      <body>This allocation looks unbounded.</body>
      <category>bug</category>
      <reply>
        <body>It is bounded by the caller, see line 4.</body>
      </reply>
      <reply author="claude-opus-4">
        <body>The caller is public API, so the bound is not enforced.</body>
      </reply>
      <reply>
        <body>Fair. I will add a guard.</body>
      </reply>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);
      const replies = result.comments[0].replies;

      expect(Array.isArray(replies)).toBe(true);
      expect(replies).toHaveLength(3);
      // Document order is conversation order; nothing else orders a thread.
      expect(replies!.map(r => r.body)).toEqual([
        'It is bounded by the caller, see line 4.',
        'The caller is public API, so the bound is not enforced.',
        'Fair. I will add a guard.',
      ]);
      expect(replies!.map(r => r.author)).toEqual([undefined, 'claude-opus-4', undefined]);
    });

    // fast-xml-parser collapses a lone repeated element into a bare object, so
    // the one-reply case is the one that silently yields a non-array. Asserting
    // only on length would pass for the wrong reason: `.length` on the raw
    // object is undefined, not an error.
    it('parses a single reply as a one-element array', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>Root comment</body>
      <category>question</category>
      <reply author="claude-opus-4">
        <body>Only turn in the thread</body>
      </reply>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);
      const replies = result.comments[0].replies;

      expect(Array.isArray(replies)).toBe(true);
      expect(replies).toHaveLength(1);
      expect(replies![0].body).toBe('Only turn in the thread');
      expect(replies![0].author).toBe('claude-opus-4');
    });

    it('leaves replies undefined when a comment has none', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>No thread here</body>
      <category>note</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      // Undefined, not [], matching how attachments already behaves.
      expect(result.comments[0].replies).toBeUndefined();
    });

    it('parses reply attachments with reply-scoped ids', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>Root comment</body>
      <category>bug</category>
      <attachment path=".self-review-assets/img-001.png" media-type="image/png" />
      <reply>
        <body>Here is the screenshot</body>
        <attachment path=".self-review-assets/img-002.png" media-type="image/png" />
        <attachment path=".self-review-assets/img-003.jpg" media-type="image/jpeg" />
      </reply>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);
      const comment = result.comments[0];
      const reply = comment.replies![0];

      expect(reply.attachments).toHaveLength(2);
      expect(reply.attachments![0]).toEqual({
        id: `${reply.id}-att-0`,
        fileName: '.self-review-assets/img-002.png',
        mediaType: 'image/png',
      });
      expect(reply.attachments![1].id).toBe(`${reply.id}-att-1`);
      expect(reply.attachments![1].mediaType).toBe('image/jpeg');
      // The comment keeps its own prefix, so the two id spaces never collide.
      expect(comment.attachments![0].id).toBe(`${comment.id}-att-0`);
      expect(comment.attachments![0].id).not.toBe(reply.attachments![0].id);
    });

    it('leaves reply attachments undefined when a reply has none', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>Root comment</body>
      <category>bug</category>
      <reply>
        <body>No image here</body>
      </reply>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].replies![0].attachments).toBeUndefined();
    });

    // The parser is deliberately namespace-blind, which is what makes reading
    // older documents free. A v2 document carrying replies must parse the same.
    it('parses replies from a v2-namespaced document', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v2" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10" severity="major" confidence="high">
      <body>Root comment</body>
      <category>bug</category>
      <reply author="claude-opus-4">
        <body>Reply under a v2 namespace</body>
      </reply>
      <reply>
        <body>Second turn</body>
      </reply>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].severity).toBe('major');
      expect(Array.isArray(result.comments[0].replies)).toBe(true);
      expect(result.comments[0].replies).toHaveLength(2);
      expect(result.comments[0].replies![0].body).toBe('Reply under a v2 namespace');
    });

    it('gives each reply in a thread a distinct id', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>Root comment</body>
      <category>note</category>
      <reply><body>one</body></reply>
      <reply><body>two</body></reply>
      <reply><body>three</body></reply>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);
      const ids = result.comments[0].replies!.map(r => r.id);

      // Generated in the same millisecond, so the random suffix is doing the work.
      expect(new Set(ids).size).toBe(3);
      ids.forEach(id => expect(typeof id).toBe('string'));
      expect(ids).not.toContain(result.comments[0].id);
    });

    it('parses replies on separate comments independently', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>First</body>
      <category>note</category>
      <reply><body>only on the first</body></reply>
    </comment>
    <comment new-line-start="20" new-line-end="20">
      <body>Second</body>
      <category>note</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(2);
      expect(result.comments[0].replies).toHaveLength(1);
      expect(result.comments[1].replies).toBeUndefined();
    });

    it('reads an empty reply body as an empty string', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>Root comment</body>
      <category>note</category>
      <reply><body></body></reply>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].replies![0].body).toBe('');
    });

    it('preserves escaped entities in a reply body', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>Root comment</body>
      <category>note</category>
      <reply>
        <body>Use &lt;Component&gt; when a &amp;&amp; b</body>
      </reply>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].replies![0].body).toBe('Use <Component> when a && b');
    });

    it('preserves leading and trailing whitespace in a reply body', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>Root comment</body>
      <category>note</category>
      <reply><body>  padded reply  </body></reply>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments[0].replies![0].body).toBe('  padded reply  ');
    });

    it('round-trips multiline reply body whitespace byte-identically', async () => {
      const replyBody = '  first line\n    fenced body  \nlast line\n';
      const original: ReviewState = {
        timestamp: '2026-01-01T00:00:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [
          {
            path: 'src/main.ts',
            changeType: 'modified',
            viewed: true,
            comments: [
              {
                id: 'comment-1',
                filePath: 'src/main.ts',
                lineRange: { side: 'new', start: 10, end: 10 },
                body: 'Root comment',
                category: 'note',
                suggestion: null,
                replies: [
                  {
                    id: 'reply-1',
                    body: replyBody,
                  },
                ],
              },
            ],
          },
        ],
      };

      const { xml } = await serializeReview(original, '/tmp/test-review.xml');
      const result = parseReviewXmlString(xml);

      expect(result.comments[0].replies![0].body).toBe(replyBody);
    });
  });

  describe('author attribute', () => {
    it('parses comment with author attribute', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10" author="alice">
      <body>Looks good</body>
      <category>praise</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].author).toBe('alice');
    });

    it('has undefined author when attribute is not present', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>No author</body>
      <category>note</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].author).toBeUndefined();
    });
  });

  describe('viewed attribute', () => {
    function xmlWithFiles(files: string): string {
      return `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
${files}
</review>`;
    }

    it('collects paths of files marked as viewed', () => {
      const result = parseReviewXmlString(
        xmlWithFiles(`  <file path="src/a.ts" change-type="modified" viewed="true" />
  <file path="src/b.ts" change-type="modified" viewed="false" />
  <file path="src/c.ts" change-type="added" viewed="true" />`)
      );

      expect(result.viewedFiles).toEqual(['src/a.ts', 'src/c.ts']);
    });

    it('treats a missing viewed attribute as not viewed', () => {
      const result = parseReviewXmlString(
        xmlWithFiles(`  <file path="src/a.ts" change-type="modified" />`)
      );

      expect(result.viewedFiles).toEqual([]);
    });

    it('collects viewed files that also carry comments', () => {
      const result = parseReviewXmlString(
        xmlWithFiles(`  <file path="src/a.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>Needs a test</body>
      <category>issue</category>
    </comment>
  </file>`)
      );

      expect(result.viewedFiles).toEqual(['src/a.ts']);
      expect(result.comments).toHaveLength(1);
    });

    it('treats an unrecognised viewed value as not viewed', () => {
      const result = parseReviewXmlString(
        xmlWithFiles(`  <file path="src/a.ts" change-type="modified" viewed="yes" />`)
      );

      expect(result.viewedFiles).toEqual([]);
    });
  });

  describe('severity and confidence attributes', () => {
    function xmlWithCommentAttrs(attrs: string): string {
      return `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v2"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10"${attrs}>
      <body>Body</body>
      <category>bug</category>
    </comment>
  </file>
</review>`;
    }

    it('parses severity and confidence', () => {
      const result = parseReviewXmlString(
        xmlWithCommentAttrs(' severity="critical" confidence="high"')
      );

      expect(result.comments[0].severity).toBe('critical');
      expect(result.comments[0].confidence).toBe('high');
    });

    it('parses each attribute independently of the other', () => {
      const severityOnly = parseReviewXmlString(xmlWithCommentAttrs(' severity="minor"'));
      expect(severityOnly.comments[0].severity).toBe('minor');
      expect(severityOnly.comments[0].confidence).toBeUndefined();

      const confidenceOnly = parseReviewXmlString(xmlWithCommentAttrs(' confidence="low"'));
      expect(confidenceOnly.comments[0].severity).toBeUndefined();
      expect(confidenceOnly.comments[0].confidence).toBe('low');
    });

    it('leaves both undefined when the attributes are absent', () => {
      const result = parseReviewXmlString(xmlWithCommentAttrs(''));

      expect(result.comments[0].severity).toBeUndefined();
      expect(result.comments[0].confidence).toBeUndefined();
    });

    // Undefined is the fail-safe reading, and it keeps the resumed review
    // serializable: the serializer validates its output against the XSD.
    it('drops values outside the enumeration instead of passing them through', () => {
      const result = parseReviewXmlString(
        xmlWithCommentAttrs(' severity="blocker" confidence="certain"')
      );

      expect(result.comments[0].severity).toBeUndefined();
      expect(result.comments[0].confidence).toBeUndefined();
    });

    it('parses a v1 document, which never carries the signals', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10">
      <body>Legacy comment</body>
      <category>bug</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].body).toBe('Legacy comment');
      expect(result.comments[0].severity).toBeUndefined();
      expect(result.comments[0].confidence).toBeUndefined();
    });
  });

  describe('remote provenance attributes', () => {
    function remoteReviewXml(rootAttrs: string, commentAttrs = '', replyAttrs = ''): string {
      return `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-08-01T10:30:00Z" git-diff-args="--staged" repository="/repo"${rootAttrs}>
  <file path="src/main.ts" change-type="modified" viewed="true">
    <comment new-line-start="10" new-line-end="10"${commentAttrs}>
      <body>Body</body>
      <category>bug</category>
      <reply${replyAttrs}><body>turn</body></reply>
    </comment>
  </file>
</review>`;
    }

    it('parses the remote root attributes', () => {
      const result = parseReviewXmlString(
        remoteReviewXml(
          ' remote-url="https://github.com/owner/repo/pull/42"' +
            ' remote-base-sha="a94a8fe5ccb19ba61c4c0873d391e987982fbbd3"' +
            ' remote-head-sha="de9f2c7fd25e1b3afad3e85a0bd17d9b100db4b3"' +
            ' remote-forge="github"'
        )
      );

      expect(result.remoteUrl).toBe('https://github.com/owner/repo/pull/42');
      expect(result.remoteBaseSha).toBe('a94a8fe5ccb19ba61c4c0873d391e987982fbbd3');
      expect(result.remoteHeadSha).toBe('de9f2c7fd25e1b3afad3e85a0bd17d9b100db4b3');
      expect(result.remoteForge).toBe('github');
    });

    it('leaves the remote root attributes undefined when absent', () => {
      const result = parseReviewXmlString(remoteReviewXml(''));

      expect(result.remoteUrl).toBeUndefined();
      expect(result.remoteBaseSha).toBeUndefined();
      expect(result.remoteHeadSha).toBeUndefined();
      expect(result.remoteForge).toBeUndefined();
    });

    // Same handling as an out-of-enum severity: undefined is the fail-safe
    // reading, and it keeps the resumed review serializable.
    it('drops a remote-forge value outside the enumeration', () => {
      const result = parseReviewXmlString(remoteReviewXml(' remote-forge="bitbucket"'));

      expect(result.remoteForge).toBeUndefined();
    });

    it('parses remote-id on a comment and on a reply', () => {
      const result = parseReviewXmlString(
        remoteReviewXml(
          ' remote-forge="github"',
          ' remote-id="PRRT_kwDOAbc123"',
          ' remote-id="PRRC_kwDOAbc456"'
        )
      );

      expect(result.comments[0].remoteId).toBe('PRRT_kwDOAbc123');
      expect(result.comments[0].replies![0].remoteId).toBe('PRRC_kwDOAbc456');
    });

    it('leaves remote-id undefined on a comment and a reply that carry none', () => {
      const result = parseReviewXmlString(remoteReviewXml(''));

      expect(result.comments[0].remoteId).toBeUndefined();
      expect(result.comments[0].replies![0].remoteId).toBeUndefined();
    });

    it('round-trip preserves every remote attribute byte-identically', async () => {
      const original: ReviewState = {
        timestamp: '2026-08-01T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        remoteUrl: 'https://gitlab.example.com/group/project/-/merge_requests/7',
        remoteBaseSha: 'a94a8fe5ccb19ba61c4c0873d391e987982fbbd3',
        remoteHeadSha: 'de9f2c7fd25e1b3afad3e85a0bd17d9b100db4b3',
        remoteForge: 'gitlab',
        files: [
          {
            path: 'src/main.ts',
            changeType: 'modified',
            viewed: true,
            comments: [
              {
                id: 'c1',
                filePath: 'src/main.ts',
                lineRange: { side: 'new', start: 5, end: 7 },
                body: 'Fetched finding',
                category: 'bug',
                suggestion: null,
                author: 'reviewer-bot',
                remoteId: 'note_1001',
                replies: [
                  { id: 'r1', body: 'fetched turn', author: 'author-bot', remoteId: 'note_1002' },
                  { id: 'r2', body: 'local turn' },
                ],
              },
            ],
          },
        ],
      };

      const { xml } = await serializeReview(original, '/tmp/test-review.xml');
      const parsed = parseReviewXmlString(xml);

      expect(parsed.remoteUrl).toBe(original.remoteUrl);
      expect(parsed.remoteBaseSha).toBe(original.remoteBaseSha);
      expect(parsed.remoteHeadSha).toBe(original.remoteHeadSha);
      expect(parsed.remoteForge).toBe(original.remoteForge);
      expect(parsed.comments[0].remoteId).toBe('note_1001');
      expect(parsed.comments[0].replies![0].remoteId).toBe('note_1002');
      expect(parsed.comments[0].replies![1].remoteId).toBeUndefined();

      // Rebuild a state from what the parser returned and serialize again:
      // the second document must equal the first, byte for byte, or the
      // parse lost something the serializer needed.
      const rebuilt: ReviewState = {
        ...original,
        remoteUrl: parsed.remoteUrl,
        remoteBaseSha: parsed.remoteBaseSha,
        remoteHeadSha: parsed.remoteHeadSha,
        remoteForge: parsed.remoteForge,
        files: [{ ...original.files[0], comments: parsed.comments }],
      };

      expect((await serializeReview(rebuilt, '/tmp/test-review.xml')).xml).toBe(xml);
    });
  });

  describe('lossless text import', () => {
    const wrap = (inner: string) => `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-01-01T00:00:00Z" git-diff-args="--staged" repository="/repo">
  <file path="target.txt" change-type="modified" viewed="false">
${inner}
  </file>
</review>`;

    it.each([
      ['CDATA', '<![CDATA[const label = "&lt;";]]>', 'const label = "&lt;";'],
      ['mixed text', 'a&amp;<![CDATA[&lt;]]>b&#10;<![CDATA[&amp;]]>', 'a&&lt;b\n&amp;'],
    ])(
      'preserves %s in bodies, replies, categories and suggestion code',
      (_name, encoded, expected) => {
        const result = parseReviewXmlString(
          wrap(`<comment new-line-start="1" new-line-end="1">
        <body>${encoded}</body><category>${encoded}</category>
        <suggestion><original-code>${encoded}</original-code><proposed-code>${encoded}</proposed-code></suggestion>
        <reply><body>${encoded}</body></reply>
      </comment>`)
        );
        const [comment] = result.comments;
        expect(comment.body).toBe(expected);
        expect(comment.category).toBe(expected);
        expect(comment.replies?.[0].body).toBe(expected);
        expect(comment.suggestion).toEqual({ originalCode: expected, proposedCode: expected });
      }
    );

    it('keeps numeric- and boolean-looking text verbatim (no value coercion, no falsy fallbacks)', () => {
      const result = parseReviewXmlString(
        wrap(`    <comment new-line-start="1" new-line-end="1" author="0" remote-id="007">
      <body>00123</body>
      <category>007</category>
      <suggestion>
        <original-code>0</original-code>
        <proposed-code>false</proposed-code>
      </suggestion>
      <reply><body>1e3</body></reply>
      <reply><body></body></reply>
    </comment>`)
      );

      const [comment] = result.comments;
      expect(comment.body).toBe('00123');
      expect(comment.category).toBe('007');
      expect(comment.suggestion).toEqual({ originalCode: '0', proposedCode: 'false' });
      expect(comment.author).toBe('0');
      expect(comment.remoteId).toBe('007');
      expect(comment.replies?.map(r => r.body)).toEqual(['1e3', '']);
      expect(result.importDiagnostics).toEqual([]);
    });

    it.each([
      ['predefined entities', '&lt;a&gt; &amp; &quot;q&quot; &apos;s&apos;', `<a> & "q" 's'`],
      ['numeric references for CR, LF and TAB', 'a&#13;&#10;b&#13;c&#9;d', 'a\r\nb\rc\td'],
      ['hex references', '&#x41;&#x1F600;', 'A\u{1F600}'],
      [
        'a double-escaped literal, decoded exactly once',
        '&amp;#13; &amp;lt; &amp;amp;',
        '&#13; &lt; &amp;',
      ],
      ['an HTML named entity, left literal', '&nbsp;', '&nbsp;'],
    ])('decodes %s in text and attributes', (_name, encoded, expected) => {
      const result = parseReviewXmlString(
        `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="t" git-diff-args="${encoded}" repository="/repo">
  <file path="${encoded}" change-type="added" viewed="true">
    <comment new-line-start="1" new-line-end="2" author="${encoded}" remote-id="${encoded}">
      <body>${encoded}</body>
      <category>${encoded}</category>
      <suggestion>
        <original-code>${encoded}</original-code>
        <proposed-code>${encoded}</proposed-code>
      </suggestion>
      <attachment path="${encoded}" media-type="image/png" />
      <reply author="${encoded}"><body>${encoded}</body></reply>
    </comment>
  </file>
</review>`
      );

      const [comment] = result.comments;
      expect(result.gitDiffArgs).toBe(expected);
      expect(result.viewedFiles).toEqual([expected]);
      expect(comment.filePath).toBe(expected);
      expect(comment.body).toBe(expected);
      expect(comment.category).toBe(expected);
      expect(comment.author).toBe(expected);
      expect(comment.remoteId).toBe(expected);
      expect(comment.suggestion).toEqual({ originalCode: expected, proposedCode: expected });
      expect(comment.attachments?.[0].fileName).toBe(expected);
      expect(comment.replies?.[0]).toMatchObject({ author: expected, body: expected });
    });
  });

  describe('anchor validation on import', () => {
    const wrap = (comments: string) => `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="t" git-diff-args="" repository="/repo">
  <file path="src/a.ts" change-type="modified" viewed="false">
${comments}
  </file>
</review>`;

    it.each([
      ['NaN', 'new-line-start="abc" new-line-end="2"', /not a positive integer/],
      ['zero', 'new-line-start="0" new-line-end="2"', /not a positive integer/],
      ['negative', 'old-line-start="-1" old-line-end="2"', /not a positive integer/],
      ['fractional', 'new-line-start="1.5" new-line-end="2"', /not a positive integer/],
      ['reversed', 'new-line-start="9" new-line-end="4"', /reversed/],
      [
        'both-sided',
        'old-line-start="1" old-line-end="2" new-line-start="1" new-line-end="2"',
        /both old and new/,
      ],
      ['half-sided', 'new-line-start="3"', /incomplete/],
    ])('downgrades a %s range to file-level and reports it', (_name, attrs, reason) => {
      const result = parseReviewXmlString(
        wrap(`    <comment ${attrs} author="bot" severity="major" confidence="high">
      <body>Keep me</body>
      <category>bug</category>
      <reply author="me"><body>And me</body></reply>
    </comment>`)
      );

      expect(result.comments).toHaveLength(1);
      const [comment] = result.comments;
      expect(comment.lineRange).toBeNull();
      expect(comment.suggestion).toBeNull();
      expect(comment).toMatchObject({
        body: 'Keep me',
        category: 'bug',
        author: 'bot',
        severity: 'major',
        confidence: 'high',
      });
      expect(comment.replies?.map(r => r.body)).toEqual(['And me']);
      expect(result.importDiagnostics).toHaveLength(1);
      expect(result.importDiagnostics[0]).toMatch(/^src\/a\.ts: comment 1 anchor /);
      expect(result.importDiagnostics[0]).toMatch(reason);
      expect(result.importDiagnostics[0]).toMatch(/kept as file-level feedback$/);
    });

    it('folds the suggestion of an unanchorable comment into the body as fenced code, not an actionable Suggestion', () => {
      const result = parseReviewXmlString(
        wrap(`    <comment new-line-start="5" new-line-end="3">
      <body>Swap these</body>
      <category>bug</category>
      <suggestion>
        <original-code>const a = 1;
const b = 2;</original-code>
        <proposed-code>const b = 2;
const a = 1;</proposed-code>
      </suggestion>
    </comment>`)
      );

      const [comment] = result.comments;
      expect(comment.lineRange).toBeNull();
      expect(comment.suggestion).toBeNull();
      expect(comment.body).toBe(
        [
          'Swap these',
          '',
          '_Imported suggestion could not be anchored (new-line range is reversed (5 > 3))._',
          'Original:',
          '```',
          'const a = 1;',
          'const b = 2;',
          '```',
          'Proposed:',
          '```',
          'const b = 2;',
          'const a = 1;',
          '```',
        ].join('\n')
      );
      expect(result.importDiagnostics).toEqual([
        'src/a.ts: comment 1 anchor new-line range is reversed (5 > 3); kept as file-level feedback',
      ]);
    });

    it('widens a fence that the code itself contains', () => {
      const result = parseReviewXmlString(
        wrap(`    <comment new-line-start="0" new-line-end="0">
      <body>Docs</body>
      <category>note</category>
      <suggestion>
        <original-code>\`\`\`js
x
\`\`\`</original-code>
        <proposed-code>y</proposed-code>
      </suggestion>
    </comment>`)
      );

      const body = result.comments[0].body;
      expect(body).toContain('\n````\n```js\nx\n```\n````\nProposed:\n```\ny\n```');
    });

    it.each([
      [
        'a suggestion without a line anchor',
        '',
        '<suggestion><original-code>a</original-code><proposed-code>b</proposed-code></suggestion>',
        /suggestion has no line anchor/,
      ],
      [
        'a suggestion missing proposed-code',
        'new-line-start="1" new-line-end="1"',
        '<suggestion><original-code>a</original-code></suggestion>',
        /missing original-code or proposed-code/,
      ],
      [
        'a suggestion missing original-code',
        'new-line-start="1" new-line-end="1"',
        '<suggestion><proposed-code>b</proposed-code></suggestion>',
        /missing original-code or proposed-code/,
      ],
      [
        'a suggestion whose code holds markup',
        'new-line-start="1" new-line-end="1"',
        '<suggestion><original-code>a<em>x</em></original-code><proposed-code>b</proposed-code></suggestion>',
        /not plain text/,
      ],
    ])('downgrades %s, keeping its text in the body', (_name, attrs, suggestion, reason) => {
      const result = parseReviewXmlString(
        wrap(`    <comment ${attrs}>
      <body>Hmm</body>
      <category>note</category>
      ${suggestion}
    </comment>`)
      );

      const [comment] = result.comments;
      expect(comment.suggestion).toBeNull();
      expect(comment.lineRange).toBeNull();
      expect(comment.body.startsWith('Hmm\n\n_Imported suggestion could not be anchored (')).toBe(
        true
      );
      expect(result.importDiagnostics).toHaveLength(1);
      expect(result.importDiagnostics[0]).toMatch(reason);
    });

    it('keeps valid anchors and suggestions untouched and numbers diagnostics per file', () => {
      const result = parseReviewXmlString(
        `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="t" git-diff-args="" repository="/repo">
  <file path="src/a.ts" change-type="modified" viewed="false">
    <comment new-line-start="2" new-line-end="4">
      <body>fine</body>
      <category>note</category>
      <suggestion><original-code>x</original-code><proposed-code>y</proposed-code></suggestion>
    </comment>
    <comment old-line-start="7" old-line-end="7" remote-id="t-42">
      <body>also fine</body>
      <category>note</category>
    </comment>
  </file>
  <file path="src/b.ts" change-type="modified" viewed="false">
    <comment><body>file-level</body><category>note</category></comment>
    <comment new-line-start="x" new-line-end="2" remote-id="t-99"><body>bad</body><category>note</category></comment>
  </file>
</review>`
      );

      expect(result.comments.map(c => c.lineRange)).toEqual([
        { side: 'new', start: 2, end: 4 },
        { side: 'old', start: 7, end: 7 },
        null,
        null,
      ]);
      expect(result.comments[0].suggestion).toEqual({ originalCode: 'x', proposedCode: 'y' });
      expect(result.comments[3].body).toBe('bad');
      expect(result.importDiagnostics).toEqual([
        'src/b.ts: comment 2 (remote-id t-99) anchor new-line-start is not a positive integer ("x"); kept as file-level feedback',
      ]);
    });
  });

  describe('generated IDs', () => {
    it('generates unique IDs for parsed comments', () => {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v1"
        timestamp="2024-01-15T10:30:00Z"
        git-diff-args="--staged"
        repository="/repo">
  <file path="src/test.ts" change-type="modified" viewed="true">
    <comment>
      <body>Comment 1</body>
      <category>note</category>
    </comment>
    <comment>
      <body>Comment 2</body>
      <category>note</category>
    </comment>
    <comment>
      <body>Comment 3</body>
      <category>note</category>
    </comment>
  </file>
</review>`;

      const result = parseReviewXmlString(xml);

      expect(result.comments).toHaveLength(3);
      const ids = result.comments.map(c => c.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(3); // All IDs should be unique
      ids.forEach(id => {
        expect(id).toBeTruthy();
        expect(typeof id).toBe('string');
      });
    });
  });
});

describe('namespace prefix spelling', () => {
  it.each(['v1', 'v2', 'v3'])('reads fully prefixed %s documents', version => {
    const xml = `<sr:review xmlns:sr="urn:self-review:${version}" git-diff-args="--staged" repository="/repo">
       <sr:file path="x" viewed="true"><sr:comment new-line-start="1" new-line-end="1">
         <sr:body>body</sr:body><sr:category>note</sr:category>
         <sr:suggestion><sr:original-code>a</sr:original-code><sr:proposed-code>b</sr:proposed-code></sr:suggestion>
         <sr:reply author="bot"><sr:body>reply</sr:body></sr:reply>
       </sr:comment></sr:file></sr:review>`;
    const parsed = parseReviewXmlString(xml);
    expect(parsed.viewedFiles).toEqual(['x']);
    expect(parsed.comments).toHaveLength(1);
    expect(parsed.comments[0]).toMatchObject({
      body: 'body',
      category: 'note',
      suggestion: { originalCode: 'a', proposedCode: 'b' },
      replies: [{ body: 'reply', author: 'bot' }],
    });
  });
  it('reads mixed default and prefixed children without dropping feedback', () => {
    const parsed =
      parseReviewXmlString(`<review xmlns="urn:self-review:v3" xmlns:sr="urn:self-review:v3">
       <sr:file path="x"><comment new-line-start="1" new-line-end="1"><sr:body>body</sr:body><category>note</category>
         <sr:suggestion><original-code>a</original-code><sr:proposed-code>b</sr:proposed-code></sr:suggestion>
         <reply><sr:body>reply</sr:body></reply>
       </comment></sr:file></review>`);
    expect(parsed.comments).toHaveLength(1);
    expect(parsed.comments[0]).toMatchObject({
      body: 'body',
      suggestion: { originalCode: 'a', proposedCode: 'b' },
      replies: [{ body: 'reply' }],
    });
  });
});

describe('unanchored suggestion fences', () => {
  it.each([1, 2, 3])('keeps many backtick runs and decodes code once in v%i', version => {
    const original = '`x'.repeat(150_000) + '&amp;#13;';
    const proposed = 'é🙂\n' + '`'.repeat(123) + ' end';
    const xml = `<review xmlns="urn:self-review:v${version}"><file path="a.ts"><comment remote-id="thread"><body>keep body</body><category>task</category><suggestion><original-code>${original}</original-code><proposed-code>${proposed}</proposed-code></suggestion></comment></file></review>`;
    const parsed = parseReviewXmlString(xml);
    expect(parsed.comments[0]).toMatchObject({
      body: [
        'keep body',
        '',
        '_Imported suggestion could not be anchored (suggestion has no line anchor)._',
        'Original:',
        '```',
        '`x'.repeat(150_000) + '&#13;',
        '```',
        'Proposed:',
        '`'.repeat(124),
        proposed,
        '`'.repeat(124),
      ].join('\n'),
      lineRange: null,
      suggestion: null,
      remoteId: 'thread',
    });
    expect(parsed.importDiagnostics).toEqual([
      'a.ts: comment 1 (remote-id thread) anchor suggestion has no line anchor; kept as file-level feedback',
    ]);
  });
});

describe('review-level comments', () => {
  const doc = (children: string) => `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="t" git-diff-args="" repository="/repo">
${children}
</review>`;
  const file = `  <file path="src/a.ts" change-type="modified" viewed="false">
    <comment new-line-start="2" new-line-end="2"><body>file</body><category>bug</category></comment>
  </file>`;

  it('reads them into their own list with the empty path, keeping metadata and document order', () => {
    let next = 0;
    const result = parseReviewXmlString(
      doc(`  <comment author="bot" severity="major" confidence="low" remote-id="t-1">
    <body>  Overall: see utils/retry.ts:40
</body>
    <category>design</category>
    <attachment path=".self-review-assets/a.png" media-type="image/png" />
    <reply author="me" remote-id="n-1"><body>Agreed</body></reply>
    <reply><body>Done</body><attachment path=".self-review-assets/b.png" media-type="image/jpeg" /></reply>
  </comment>
  <comment><body>Second</body><category>note</category></comment>
${file}`),
      { createId: () => `id-${next++}` }
    );

    expect(result.reviewLevelComments).toEqual([
      {
        id: 'id-0',
        filePath: '',
        lineRange: null,
        body: '  Overall: see utils/retry.ts:40\n',
        category: 'design',
        suggestion: null,
        author: 'bot',
        severity: 'major',
        confidence: 'low',
        remoteId: 't-1',
        attachments: [
          { id: 'id-0-att-0', fileName: '.self-review-assets/a.png', mediaType: 'image/png' },
        ],
        replies: [
          { id: 'id-1', body: 'Agreed', author: 'me', remoteId: 'n-1' },
          {
            id: 'id-2',
            body: 'Done',
            author: undefined,
            remoteId: undefined,
            attachments: [
              { id: 'id-2-att-0', fileName: '.self-review-assets/b.png', mediaType: 'image/jpeg' },
            ],
          },
        ],
      },
      {
        id: 'id-3',
        filePath: '',
        lineRange: null,
        body: 'Second',
        category: 'note',
        suggestion: null,
        author: undefined,
        severity: undefined,
        confidence: undefined,
        remoteId: undefined,
      },
    ]);
    expect(result.comments).toEqual([
      expect.objectContaining({ id: 'id-4', filePath: 'src/a.ts', body: 'file' }),
    ]);
    expect(result.importDiagnostics).toEqual([]);
  });

  it('reads none from a document without them', () => {
    expect(parseReviewXmlString(doc(file)).reviewLevelComments).toEqual([]);
  });

  it.each([
    [
      'line attributes',
      'new-line-start="3" new-line-end="4"',
      '',
      'review-level comment 2 (remote-id t-7): removed the line attributes ' +
        '(a review-level comment has no line anchor)',
    ],
    [
      'a suggestion',
      '',
      '<suggestion><original-code>a</original-code><proposed-code>b</proposed-code></suggestion>',
      'review-level comment 2 (remote-id t-7): moved the suggestion into the body ' +
        '(a review-level comment has no line anchor)',
    ],
    [
      'line attributes and a suggestion',
      'old-line-start="1" old-line-end="1"',
      '<suggestion><original-code>a</original-code><proposed-code>b</proposed-code></suggestion>',
      'review-level comment 2 (remote-id t-7): removed the line attributes and moved the ' +
        'suggestion into the body (a review-level comment has no line anchor)',
    ],
  ])('downgrades %s with a diagnostic', (_name, attrs, suggestion, diagnostic) => {
    const result = parseReviewXmlString(
      doc(`  <comment><body>First</body><category>note</category></comment>
  <comment ${attrs} remote-id="t-7" severity="minor">
    <body>Hmm</body>
    <category>note</category>
    ${suggestion}
    <reply><body>kept</body></reply>
  </comment>
${file}`)
    );

    const [, comment] = result.reviewLevelComments;
    expect(comment).toMatchObject({
      filePath: '',
      lineRange: null,
      suggestion: null,
      severity: 'minor',
      remoteId: 't-7',
    });
    expect(comment.replies?.map(reply => reply.body)).toEqual(['kept']);
    expect(comment.body).toBe(
      suggestion
        ? [
            'Hmm',
            '',
            '_Imported suggestion could not be anchored (a review-level comment has no line anchor)._',
            'Original:',
            '```',
            'a',
            '```',
            'Proposed:',
            '```',
            'b',
            '```',
          ].join('\n')
        : 'Hmm'
    );
    expect(result.importDiagnostics).toEqual([diagnostic]);
    expect(result.comments[0].lineRange).toEqual({ side: 'new', start: 2, end: 2 });
  });

  it('counts their attachments toward the document limit', () => {
    const attachment = '<attachment path="x.png" media-type="image/png" />';
    const document = (reviewLevelAttachments: number) =>
      doc(`  <comment><body>b</body><category>c</category>${attachment.repeat(reviewLevelAttachments)}
    <reply><body>r</body>${attachment}</reply>
  </comment>
  <file path="a.ts" change-type="modified" viewed="false">
    <comment><body>b</body><category>c</category>${attachment}</comment>
  </file>`);

    expect(() => parseReviewXmlString(document(MAX_REVIEW_ATTACHMENTS - 2))).not.toThrow();
    expect(() => parseReviewXmlString(document(MAX_REVIEW_ATTACHMENTS - 1))).toThrowError(
      expect.objectContaining({ code: 'input-too-large' })
    );
  });
});
