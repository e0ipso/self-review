import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as path from 'path';
import { serializeReview } from './xml-serializer';
import { ReviewXmlError, XmlIllegalCharacterError } from './xml-errors';
import type { XMLFileInfo } from 'xmllint-wasm';
import type { ReviewState, FileReviewState, ReviewComment } from './types';

// Mock xmllint-wasm to avoid WASM loading issues in tests
vi.mock('xmllint-wasm', () => ({
  validateXML: vi.fn(() => Promise.resolve({ valid: true, errors: [] })),
}));

const TEST_OUTPUT_PATH = '/tmp/test-review.xml';

describe('serializeReview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('basic serialization', () => {
    it('serializes empty review with required attributes', async () => {
      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/path/to/repo' },
        files: [],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(xml).toContain('xmlns="urn:self-review:v3"');
      expect(xml).toContain('timestamp="2024-01-15T10:30:00Z"');
      expect(xml).toContain('git-diff-args="--staged"');
      expect(xml).toContain('repository="/path/to/repo"');
      expect(xml).toContain('</review>');
    });

    it('serializes review with single file and no comments', async () => {
      const file: FileReviewState = {
        path: 'src/main.ts',
        changeType: 'modified',
        viewed: true,
        comments: [],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('<file path="src/main.ts" change-type="modified" viewed="true" />');
      expect(xml).not.toContain('<comment');
    });

    it('serializes directory mode review with source-path attribute', async () => {
      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'directory', sourcePath: '/home/user/my-project' },
        files: [],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('source-path="/home/user/my-project"');
      expect(xml).not.toContain('git-diff-args');
      expect(xml).not.toContain('repository');
    });

    it('serializes file mode review with source-path attribute', async () => {
      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'file', sourcePath: '/home/user/document.md' },
        files: [],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('source-path="/home/user/document.md"');
      expect(xml).not.toContain('git-diff-args');
      expect(xml).not.toContain('repository');
    });

    it('serializes welcome mode review with no source attributes', async () => {
      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'welcome' },
        files: [],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).not.toContain('git-diff-args');
      expect(xml).not.toContain('repository');
      expect(xml).not.toContain('source-path');
      expect(xml).toContain('timestamp="2024-01-15T10:30:00Z"');
    });

    it('includes timestamp, git-diff-args, and repository attributes', async () => {
      const reviewState: ReviewState = {
        timestamp: '2024-02-20T15:45:30Z',
        source: { type: 'git', gitDiffArgs: 'HEAD~3', repository: '/home/user/projects/myapp' },
        files: [],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('timestamp="2024-02-20T15:45:30Z"');
      expect(xml).toContain('git-diff-args="HEAD~3"');
      expect(xml).toContain('repository="/home/user/projects/myapp"');
    });

    it('handles multiple files with different change types', async () => {
      const files: FileReviewState[] = [
        { path: 'src/new.ts', changeType: 'added', viewed: true, comments: [] },
        {
          path: 'src/old.ts',
          changeType: 'deleted',
          viewed: false,
          comments: [],
        },
        {
          path: 'src/moved.ts',
          changeType: 'renamed',
          viewed: true,
          comments: [],
        },
      ];

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: 'main', repository: '/repo' },
        files,
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('change-type="added"');
      expect(xml).toContain('change-type="deleted"');
      expect(xml).toContain('change-type="renamed"');
    });
  });

  describe('comments', () => {
    it('serializes file-level comments (no line range)', async () => {
      const comment: ReviewComment = {
        id: '123',
        filePath: 'src/main.ts',
        lineRange: null,
        body: 'Overall looks good',
        category: 'praise',
        suggestion: null,
      };

      const file: FileReviewState = {
        path: 'src/main.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('<file path="src/main.ts" change-type="modified" viewed="true">');
      expect(xml).toContain('<comment>');
      expect(xml).toContain('<body>Overall looks good</body>');
      expect(xml).toContain('<category>praise</category>');
      expect(xml).not.toContain('new-line-start');
      expect(xml).not.toContain('old-line-start');
    });

    it('serializes line-level comments with new line range', async () => {
      const comment: ReviewComment = {
        id: '456',
        filePath: 'src/utils.ts',
        lineRange: { side: 'new', start: 10, end: 12 },
        body: 'Consider refactoring',
        category: 'suggestion',
        suggestion: null,
      };

      const file: FileReviewState = {
        path: 'src/utils.ts',
        changeType: 'modified',
        viewed: false,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: 'HEAD~1', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('<comment new-line-start="10" new-line-end="12">');
      expect(xml).toContain('<body>Consider refactoring</body>');
      expect(xml).toContain('<category>suggestion</category>');
      expect(xml).not.toContain('old-line-start');
    });

    it('serializes line-level comments with old line range', async () => {
      const comment: ReviewComment = {
        id: '789',
        filePath: 'src/deleted.ts',
        lineRange: { side: 'old', start: 5, end: 8 },
        body: 'Why was this removed?',
        category: 'question',
        suggestion: null,
      };

      const file: FileReviewState = {
        path: 'src/deleted.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: 'main', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('<comment old-line-start="5" old-line-end="8">');
      expect(xml).toContain('<body>Why was this removed?</body>');
      expect(xml).not.toContain('new-line-start');
    });

    it('serializes single-line comment (start equals end)', async () => {
      const comment: ReviewComment = {
        id: 'single',
        filePath: 'src/test.ts',
        lineRange: { side: 'new', start: 42, end: 42 },
        body: 'Single line comment',
        category: 'note',
        suggestion: null,
      };

      const file: FileReviewState = {
        path: 'src/test.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('<comment new-line-start="42" new-line-end="42">');
    });

    it('serializes comments with suggestions', async () => {
      const comment: ReviewComment = {
        id: '999',
        filePath: 'src/bug.ts',
        lineRange: { side: 'new', start: 42, end: 42 },
        body: 'Fix the bug',
        category: 'bug',
        suggestion: {
          originalCode: 'const x = foo();',
          proposedCode: 'const x = bar();',
        },
      };

      const file: FileReviewState = {
        path: 'src/bug.ts',
        changeType: 'modified',
        viewed: false,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: 'main', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('<suggestion>');
      expect(xml).toContain('<original-code>const x = foo();</original-code>');
      expect(xml).toContain('<proposed-code>const x = bar();</proposed-code>');
      expect(xml).toContain('</suggestion>');
    });

    it('escapes special XML characters in comment body', async () => {
      const comment: ReviewComment = {
        id: '789',
        filePath: 'test.ts',
        lineRange: null,
        body: 'Use <Component> with & symbol and "quotes" and \'apostrophes\'',
        category: 'note',
        suggestion: null,
      };

      const file: FileReviewState = {
        path: 'test.ts',
        changeType: 'modified',
        viewed: false,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('&lt;Component&gt;');
      expect(xml).toContain('&amp;');
      expect(xml).toContain('&quot;quotes&quot;');
      expect(xml).toContain('&apos;apostrophes&apos;');
      expect(xml).not.toContain('<Component>');
      expect(xml).not.toContain('& symbol');
    });

    it('escapes special characters in suggestion code', async () => {
      const comment: ReviewComment = {
        id: 'escape-test',
        filePath: 'src/test.ts',
        lineRange: { side: 'new', start: 1, end: 1 },
        body: 'Replace code',
        category: 'suggestion',
        suggestion: {
          originalCode: 'if (x < 5 && y > 10) { return "test"; }',
          proposedCode: "if (x >= 5 || y <= 10) { return 'test'; }",
        },
      };

      const file: FileReviewState = {
        path: 'src/test.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('&lt;');
      expect(xml).toContain('&gt;');
      expect(xml).toContain('&amp;&amp;');
      expect(xml).toContain('&quot;test&quot;');
      expect(xml).toContain('&apos;test&apos;');
    });

    it('escapes special characters in file paths', async () => {
      const file: FileReviewState = {
        path: 'src/test&file<name>.ts',
        changeType: 'added',
        viewed: true,
        comments: [],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('src/test&amp;file&lt;name&gt;.ts');
    });

    it('handles multiple comments on same file', async () => {
      const comments: ReviewComment[] = [
        {
          id: '1',
          filePath: 'src/main.ts',
          lineRange: null,
          body: 'File-level comment',
          category: 'note',
          suggestion: null,
        },
        {
          id: '2',
          filePath: 'src/main.ts',
          lineRange: { side: 'new', start: 10, end: 10 },
          body: 'Line comment',
          category: 'issue',
          suggestion: null,
        },
        {
          id: '3',
          filePath: 'src/main.ts',
          lineRange: { side: 'new', start: 20, end: 25 },
          body: 'Range comment',
          category: 'suggestion',
          suggestion: { originalCode: 'old', proposedCode: 'new' },
        },
      ];

      const file: FileReviewState = {
        path: 'src/main.ts',
        changeType: 'modified',
        viewed: true,
        comments,
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('<body>File-level comment</body>');
      expect(xml).toContain('<body>Line comment</body>');
      expect(xml).toContain('<body>Range comment</body>');
      expect((xml.match(/<comment/g) || []).length).toBe(3);
    });
  });

  describe('validation', () => {
    it('produces valid XML structure', async () => {
      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      // Check basic XML structure
      expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
      expect(xml).toContain('<review');
      expect(xml).toContain('</review>');
      expect(xml.indexOf('<review')).toBeLessThan(xml.indexOf('</review>'));
    });

    it('calls validateXML with correct parameters', async () => {
      const { validateXML } = await import('xmllint-wasm');

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [],
      };

      await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(validateXML).toHaveBeenCalledTimes(1);
      const callArgs = vi.mocked(validateXML).mock.calls[0][0];
      // XMLLintOptions models xml/schema as either one input or a list, and
      // only the schema arm of its union carries `schema` at all. The
      // serializer always passes one-element XMLFileInfo lists, so the
      // assertions below read them at that shape.
      const { xml, schema } = callArgs as {
        xml: readonly XMLFileInfo[];
        schema: readonly XMLFileInfo[];
      };
      expect(xml).toHaveLength(1);
      expect(xml[0].fileName).toBe('review.xml');
      expect(schema).toHaveLength(1);
      expect(schema[0].fileName).toBe('self-review-v3.xsd');
    });

    it('throws error if validation fails', async () => {
      const { validateXML } = await import('xmllint-wasm');
      vi.mocked(validateXML).mockResolvedValueOnce({
        valid: false,
        errors: ['Test error'],
      } as any);

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [],
      };

      await expect(serializeReview(reviewState, TEST_OUTPUT_PATH)).rejects.toThrow(
        'Generated XML does not conform to schema'
      );
    });

    // A validator that cannot load is deliberately not fatal, unlike a schema
    // violation: the review is written with a warning rather than lost. The
    // warning is the only signal that a written review.xml went out
    // unvalidated, so it is asserted here verbatim and not just as behaviour.
    // AGENTS.md, "XML must validate", states the same trade.
    it('gracefully falls back when validation infrastructure fails (e.g. WASM load)', async () => {
      const { validateXML } = await import('xmllint-wasm');
      vi.mocked(validateXML).mockRejectedValueOnce(new Error('WASM load failed'));
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      // Should return XML without throwing (graceful fallback)
      expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(xml).toContain('xmlns="urn:self-review:v3"');
      expect(xml).toContain('timestamp="2024-01-15T10:30:00Z"');
      expect(xml).toContain('</review>');
      expect(errorSpy).toHaveBeenCalledWith(
        '[main] XML validation infrastructure failed: WASM load failed - emitting XML without validation'
      );

      errorSpy.mockRestore();
    });

    it('warns without a message when the validator rejects with a non-Error', async () => {
      const { validateXML } = await import('xmllint-wasm');
      vi.mocked(validateXML).mockRejectedValueOnce('abort(LinkError)');
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('</review>');
      expect(errorSpy).toHaveBeenCalledWith(
        '[main] XML validation infrastructure failed - emitting XML without validation'
      );

      errorSpy.mockRestore();
    });
  });

  describe('attachment serialization', () => {
    it('emits attachment elements with path and media-type', async () => {
      const comment: ReviewComment = {
        id: 'att-comment-1',
        filePath: 'src/main.ts',
        lineRange: { side: 'new', start: 1, end: 1 },
        body: 'See screenshot',
        category: 'bug',
        suggestion: null,
        attachments: [
          {
            id: 'att-1',
            fileName: 'screenshot.png',
            mediaType: 'image/png',
            data: new ArrayBuffer(8),
          },
        ],
      };

      const file: FileReviewState = {
        path: 'src/main.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, '/tmp/test-output/review.xml');

      expect(xml).toContain('<attachment path=".self-review-assets/');
      expect(xml).toContain('media-type="image/png"');
      expect(xml).toContain('/>');
    });

    it('plans the image write under .self-review-assets without performing it', async () => {
      const imageData = new ArrayBuffer(16);
      const comment: ReviewComment = {
        id: 'att-write-1',
        filePath: 'src/main.ts',
        lineRange: { side: 'new', start: 1, end: 1 },
        body: 'Image attached',
        category: 'note',
        suggestion: null,
        attachments: [
          {
            id: 'img-1',
            fileName: 'capture.png',
            mediaType: 'image/png',
            data: imageData,
          },
        ],
      };

      const file: FileReviewState = {
        path: 'src/main.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml, assets } = await serializeReview(reviewState, '/tmp/test-output/review.xml');

      expect(assets).toEqual([
        {
          relativePath: '.self-review-assets/att-write-1-0.png',
          absolutePath: '/tmp/test-output/.self-review-assets/att-write-1-0.png',
          data: imageData,
        },
      ]);
      expect(xml).toContain('<attachment path=".self-review-assets/att-write-1-0.png"');
      // The caller's state is untouched: the buffer is stripped from a copy.
      expect(comment.attachments?.[0].data).toBe(imageData);
    });

    it('names assets through the injected namer', async () => {
      const comment: ReviewComment = {
        id: 'att-named',
        filePath: 'src/main.ts',
        lineRange: { side: 'new', start: 1, end: 1 },
        body: 'Image attached',
        category: 'note',
        suggestion: null,
        attachments: [
          { id: 'img-1', fileName: 'a.png', mediaType: 'image/png', data: new ArrayBuffer(1) },
          { id: 'img-2', fileName: 'b.jpg', mediaType: 'image/jpeg', data: new ArrayBuffer(1) },
        ],
      };
      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [{ path: 'src/main.ts', changeType: 'modified', viewed: true, comments: [comment] }],
      };

      const { assets } = await serializeReview(reviewState, '/tmp/test-output/review.xml', {
        assetName: (prefix, index, ext) => `${prefix}-${index}-unique.${ext}`,
      });

      expect(assets.map(a => a.relativePath)).toEqual([
        '.self-review-assets/att-named-0-unique.png',
        '.self-review-assets/att-named-1-unique.jpg',
      ]);
    });

    it('plans no asset when no attachments exist', async () => {
      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [
          {
            path: 'src/test.ts',
            changeType: 'modified',
            viewed: true,
            comments: [
              {
                id: 'no-att',
                filePath: 'src/test.ts',
                lineRange: null,
                body: 'No attachments here',
                category: 'note',
                suggestion: null,
              },
            ],
          },
        ],
      };

      const { assets } = await serializeReview(reviewState, '/tmp/test-output/review.xml');

      expect(assets).toEqual([]);
    });
  });

  describe('real-world scenarios', () => {
    it('serializes complex multi-file review', async () => {
      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: 'main..feature', repository: '/home/user/project' },
        files: [
          {
            path: 'src/components/Button.tsx',
            changeType: 'modified',
            viewed: true,
            comments: [
              {
                id: 'c1',
                filePath: 'src/components/Button.tsx',
                lineRange: { side: 'new', start: 15, end: 20 },
                body: 'Consider using a const for this value',
                category: 'suggestion',
                suggestion: null,
              },
            ],
          },
          {
            path: 'src/utils/helpers.ts',
            changeType: 'added',
            viewed: true,
            comments: [],
          },
          {
            path: 'src/legacy/old.ts',
            changeType: 'deleted',
            viewed: false,
            comments: [
              {
                id: 'c2',
                filePath: 'src/legacy/old.ts',
                lineRange: { side: 'old', start: 10, end: 10 },
                body: 'Why was this function removed?',
                category: 'question',
                suggestion: null,
              },
            ],
          },
        ],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('src/components/Button.tsx');
      expect(xml).toContain('src/utils/helpers.ts');
      expect(xml).toContain('src/legacy/old.ts');
      expect(xml).toContain('change-type="modified"');
      expect(xml).toContain('change-type="added"');
      expect(xml).toContain('change-type="deleted"');
    });

    it('handles empty string in fields', async () => {
      const comment: ReviewComment = {
        id: 'empty-test',
        filePath: 'test.ts',
        lineRange: null,
        body: '',
        category: '',
        suggestion: null,
      };

      const file: FileReviewState = {
        path: 'test.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '', repository: '' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('<body></body>');
      expect(xml).toContain('<category></category>');
    });

    it('serializes comment with author attribute', async () => {
      const comment: ReviewComment = {
        id: 'author-test',
        filePath: 'src/main.ts',
        lineRange: { side: 'new', start: 5, end: 5 },
        body: 'Reviewed this line',
        category: 'note',
        suggestion: null,
        author: 'alice',
      };

      const file: FileReviewState = {
        path: 'src/main.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('author="alice"');
      expect(xml).toContain('<comment new-line-start="5" new-line-end="5" author="alice">');
    });

    it('omits author attribute when author is not set', async () => {
      const comment: ReviewComment = {
        id: 'no-author',
        filePath: 'src/main.ts',
        lineRange: null,
        body: 'No author here',
        category: 'note',
        suggestion: null,
      };

      const file: FileReviewState = {
        path: 'src/main.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).not.toContain('author=');
    });

    it('escapes special characters in author attribute', async () => {
      const comment: ReviewComment = {
        id: 'author-escape',
        filePath: 'src/main.ts',
        lineRange: null,
        body: 'Test',
        category: 'note',
        suggestion: null,
        author: 'O\'Brien & "Co"',
      };

      const file: FileReviewState = {
        path: 'src/main.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('author="O&apos;Brien &amp; &quot;Co&quot;"');
    });

    it('handles multiline comment body', async () => {
      const comment: ReviewComment = {
        id: 'multiline',
        filePath: 'test.ts',
        lineRange: null,
        body: 'First line\nSecond line\nThird line',
        category: 'note',
        suggestion: null,
      };

      const file: FileReviewState = {
        path: 'test.ts',
        changeType: 'modified',
        viewed: true,
        comments: [comment],
      };

      const reviewState: ReviewState = {
        timestamp: '2024-01-15T10:30:00Z',
        source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
        files: [file],
      };

      const { xml } = await serializeReview(reviewState, TEST_OUTPUT_PATH);

      expect(xml).toContain('<body>First line\nSecond line\nThird line</body>');
    });
  });
});

describe('severity and confidence attributes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function reviewWith(overrides: Partial<ReviewComment>): ReviewState {
    const comment: ReviewComment = {
      id: 'signal-test',
      filePath: 'src/main.ts',
      lineRange: { side: 'new', start: 5, end: 5 },
      body: 'Body',
      category: 'bug',
      suggestion: null,
      ...overrides,
    };

    const file: FileReviewState = {
      path: 'src/main.ts',
      changeType: 'modified',
      viewed: true,
      comments: [comment],
    };

    return {
      timestamp: '2024-01-15T10:30:00Z',
      source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
      files: [file],
    };
  }

  it('serializes severity when set', async () => {
    const { xml } = await serializeReview(reviewWith({ severity: 'critical' }), TEST_OUTPUT_PATH);

    expect(xml).toContain('severity="critical"');
    expect(xml).not.toContain('confidence=');
  });

  it('serializes confidence when set', async () => {
    const { xml } = await serializeReview(reviewWith({ confidence: 'low' }), TEST_OUTPUT_PATH);

    expect(xml).toContain('confidence="low"');
    expect(xml).not.toContain('severity=');
  });

  it('omits both attributes when neither is set', async () => {
    const { xml } = await serializeReview(reviewWith({}), TEST_OUTPUT_PATH);

    expect(xml).not.toContain('severity=');
    expect(xml).not.toContain('confidence=');
  });

  // Attribute order is asserted deliberately: the signals are appended after
  // author so existing exact-string expectations keep holding.
  it('emits the signals after the line attributes and author', async () => {
    const { xml } = await serializeReview(
      reviewWith({ author: 'Claude Opus 5', severity: 'major', confidence: 'high' }),
      TEST_OUTPUT_PATH
    );

    expect(xml).toContain(
      '<comment new-line-start="5" new-line-end="5" author="Claude Opus 5" severity="major" confidence="high">'
    );
  });

  it('emits the signals on a file-level comment', async () => {
    const { xml } = await serializeReview(
      reviewWith({ lineRange: null, severity: 'info', confidence: 'medium' }),
      TEST_OUTPUT_PATH
    );

    expect(xml).toContain('<comment severity="info" confidence="medium">');
  });
});

describe('remote provenance attributes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function localReview(): ReviewState {
    return {
      timestamp: '2024-01-15T10:30:00Z',
      source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
      files: [
        { path: 'src/clean.ts', changeType: 'added', viewed: false, comments: [] },
        {
          path: 'src/main.ts',
          changeType: 'modified',
          viewed: true,
          comments: [
            {
              id: 'c1',
              filePath: 'src/main.ts',
              lineRange: { side: 'new', start: 5, end: 7 },
              body: 'Traced defect',
              category: 'bug',
              suggestion: { originalCode: 'a', proposedCode: 'b' },
              author: 'Claude Opus 5',
              severity: 'major',
              confidence: 'high',
              replies: [{ id: 'r1', body: 'turn' }],
            },
          ],
        },
      ],
    };
  }

  // The full document, byte for byte, exactly as the serializer emitted it
  // before the remote attributes existed. A purely local review must keep
  // producing this string unchanged: absent remote fields leave no trace.
  it('serializes a review without remote fields byte-identically to the pre-remote output', async () => {
    const { xml } = await serializeReview(localReview(), TEST_OUTPUT_PATH);

    expect(xml).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<review xmlns="urn:self-review:v3" timestamp="2024-01-15T10:30:00Z" git-diff-args="--staged" repository="/repo">',
        '  <file path="src/clean.ts" change-type="added" viewed="false" />',
        '  <file path="src/main.ts" change-type="modified" viewed="true">',
        '    <comment new-line-start="5" new-line-end="7" author="Claude Opus 5" severity="major" confidence="high">',
        '      <body>Traced defect</body>',
        '      <category>bug</category>',
        '      <suggestion>',
        '        <original-code>a</original-code>',
        '        <proposed-code>b</proposed-code>',
        '      </suggestion>',
        '      <reply>',
        '        <body>turn</body>',
        '      </reply>',
        '    </comment>',
        '  </file>',
        '</review>',
      ].join('\n')
    );
  });

  it('emits the remote root attributes after the source attributes when set', async () => {
    const state: ReviewState = {
      ...localReview(),
      remoteUrl: 'https://github.com/owner/repo/pull/42',
      remoteBaseSha: 'a94a8fe5ccb19ba61c4c0873d391e987982fbbd3',
      remoteHeadSha: 'de9f2c7fd25e1b3afad3e85a0bd17d9b100db4b3',
      remoteForge: 'github',
    };

    const { xml } = await serializeReview(state, TEST_OUTPUT_PATH);

    expect(xml).toContain(
      '<review xmlns="urn:self-review:v3" timestamp="2024-01-15T10:30:00Z"' +
        ' git-diff-args="--staged" repository="/repo"' +
        ' remote-url="https://github.com/owner/repo/pull/42"' +
        ' remote-base-sha="a94a8fe5ccb19ba61c4c0873d391e987982fbbd3"' +
        ' remote-head-sha="de9f2c7fd25e1b3afad3e85a0bd17d9b100db4b3"' +
        ' remote-forge="github">'
    );
  });

  it('emits each remote root attribute independently, only when set', async () => {
    const { xml } = await serializeReview(
      { ...localReview(), remoteForge: 'gitlab' },
      TEST_OUTPUT_PATH
    );

    expect(xml).toContain('remote-forge="gitlab"');
    expect(xml).not.toContain('remote-url=');
    expect(xml).not.toContain('remote-base-sha=');
    expect(xml).not.toContain('remote-head-sha=');
  });

  it('escapes special characters in remote-url', async () => {
    const { xml } = await serializeReview(
      { ...localReview(), remoteUrl: 'https://gitlab.example.com/g/p/-/merge_requests/7?a=1&b=2' },
      TEST_OUTPUT_PATH
    );

    expect(xml).toContain(
      'remote-url="https://gitlab.example.com/g/p/-/merge_requests/7?a=1&amp;b=2"'
    );
  });

  it('emits remote-id on a comment, after the thresholding signals', async () => {
    const state = localReview();
    state.files[1].comments[0].remoteId = 'PRRT_kwDOAbc123';

    const { xml } = await serializeReview(state, TEST_OUTPUT_PATH);

    expect(xml).toContain(
      '<comment new-line-start="5" new-line-end="7" author="Claude Opus 5" severity="major" confidence="high" remote-id="PRRT_kwDOAbc123">'
    );
  });

  it('emits remote-id on a reply, after its author', async () => {
    const state = localReview();
    state.files[1].comments[0].replies = [
      { id: 'r1', body: 'turn', author: 'Claude Opus 5', remoteId: 'PRRC_kwDOAbc456' },
      { id: 'r2', body: 'local turn' },
    ];

    const { xml } = await serializeReview(state, TEST_OUTPUT_PATH);

    expect(xml).toContain('<reply author="Claude Opus 5" remote-id="PRRC_kwDOAbc456">');
    expect(xml).toContain(
      ['      <reply>', '        <body>local turn</body>', '      </reply>'].join('\n')
    );
  });
});

describe('replies', () => {
  const outputDir = '/tmp/sr-replies';
  const outputPath = path.join(outputDir, 'review.xml');

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function reviewWithThread(overrides: Partial<ReviewComment>): ReviewState {
    const comment: ReviewComment = {
      id: 'c1',
      filePath: 'src/main.ts',
      lineRange: { side: 'new', start: 5, end: 5 },
      body: 'Root finding',
      category: 'bug',
      suggestion: null,
      ...overrides,
    };

    const file: FileReviewState = {
      path: 'src/main.ts',
      changeType: 'modified',
      viewed: true,
      comments: [comment],
    };

    return {
      timestamp: '2024-01-15T10:30:00Z',
      source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
      files: [file],
    };
  }

  /** The asset file names a serialization plans, in the order they would be written. */
  function plannedNames(assets: { absolutePath: string }[]): string[] {
    return assets.map(a => path.basename(a.absolutePath));
  }

  /** Every planned asset must sit directly inside the output's asset directory. */
  function expectPlannedInside(assets: { absolutePath: string }[], dir: string): void {
    for (const asset of assets) {
      expect(path.dirname(asset.absolutePath)).toBe(path.join(dir, '.self-review-assets'));
    }
  }

  it('emits replies in array order, after the comment attachments', async () => {
    const { xml } = await serializeReview(
      reviewWithThread({
        // No data buffer, so this attachment keeps its fileName and nothing is
        // written: the assertion here is purely about element order.
        attachments: [{ id: 'a1', fileName: 'shot.png', mediaType: 'image/png' }],
        replies: [
          { id: 'r1', body: 'first turn' },
          { id: 'r2', body: 'second turn', author: 'Claude Opus 5' },
          { id: 'r3', body: 'third turn' },
        ],
      }),
      outputPath
    );

    expect(xml).toContain(
      [
        '      <attachment path="shot.png" media-type="image/png" />',
        '      <reply>',
        '        <body>first turn</body>',
        '      </reply>',
        '      <reply author="Claude Opus 5">',
        '        <body>second turn</body>',
        '      </reply>',
        '      <reply>',
        '        <body>third turn</body>',
        '      </reply>',
        '    </comment>',
      ].join('\n')
    );
  });

  it('emits a reply attachment nested inside the reply element', async () => {
    const { xml } = await serializeReview(
      reviewWithThread({
        replies: [
          {
            id: 'r1',
            body: 'see this',
            attachments: [{ id: 'a1', fileName: 'shot.png', mediaType: 'image/webp' }],
          },
        ],
      }),
      outputPath
    );

    expect(xml).toContain(
      [
        '      <reply>',
        '        <body>see this</body>',
        '        <attachment path="shot.png" media-type="image/webp" />',
        '      </reply>',
      ].join('\n')
    );
  });

  it('emits no reply element for a comment without replies', async () => {
    const withoutKey = await serializeReview(reviewWithThread({}), outputPath);
    const withEmptyList = await serializeReview(reviewWithThread({ replies: [] }), outputPath);

    expect(withoutKey.xml).not.toContain('<reply');
    expect(withEmptyList.xml).not.toContain('<reply');
  });

  it('escapes markup in a reply body, where a pasted code fence is likeliest', async () => {
    const body = ['```ts', 'if (a < b && c > d) emit("<x>");', '```'].join('\n');

    const { xml } = await serializeReview(
      reviewWithThread({ replies: [{ id: 'r1', body }] }),
      outputPath
    );

    const replyBody = xml.match(/<reply>\n\s*<body>([\s\S]*?)<\/body>/)?.[1];

    expect(replyBody).toBeDefined();
    expect(replyBody).toContain('&lt;');
    expect(replyBody).toContain('&gt;');
    expect(replyBody).toContain('&amp;&amp;');
    // Nothing raw survives inside the body, or the document stops being XML.
    expect(replyBody).not.toMatch(/[<>]/);
    expect(replyBody).not.toMatch(/&(?!(amp|lt|gt|quot|apos);)/);
  });

  // The regression this file exists to prevent: the attachment walk used to
  // short-circuit on a comment whose own attachment list was empty, which
  // skipped its replies. The XML still validated and still named an asset file,
  // but the blob was never planned and nothing reported it.
  it('plans a reply attachment even when its comment has none', async () => {
    const state = reviewWithThread({
      replies: [
        {
          id: 'r1',
          body: 'screenshot attached',
          attachments: [
            {
              id: 'a1',
              fileName: 'shot.png',
              mediaType: 'image/png',
              data: new Uint8Array([1, 2, 3]).buffer,
            },
          ],
        },
      ],
    });

    const { xml, assets } = await serializeReview(state, outputPath);

    expect(plannedNames(assets)).toEqual(['c1-r-r1-0.png']);
    expect(Buffer.from(assets[0].data)).toEqual(Buffer.from([1, 2, 3]));
    // The emitted path names the file the plan will create.
    expect(xml).toContain(
      '<attachment path=".self-review-assets/c1-r-r1-0.png" media-type="image/png" />'
    );
    // The caller's state is untouched: the buffer is stripped from a copy.
    expect(state.files[0].comments[0].replies?.[0].attachments?.[0].data).toBeDefined();
  });

  it('names reply assets so they cannot collide with the comment attachments', async () => {
    const png = (byte: number) => ({
      id: `a${byte}`,
      fileName: 'shot.png',
      mediaType: 'image/png',
      data: new Uint8Array([byte]).buffer,
    });

    const { xml, assets } = await serializeReview(
      reviewWithThread({
        attachments: [png(1)],
        replies: [
          { id: 'r1', body: 'first', attachments: [png(2)] },
          { id: 'r2', body: 'second', attachments: [png(3)] },
        ],
      }),
      outputPath
    );

    // The comment prefix is still bare comment.id, so existing asset names are
    // unchanged; the reply prefix cannot produce the same name.
    expect(plannedNames(assets)).toEqual(['c1-0.png', 'c1-r-r1-0.png', 'c1-r-r2-0.png']);
    expect(xml).toContain('<attachment path=".self-review-assets/c1-0.png"');
    expect(xml).toContain('<attachment path=".self-review-assets/c1-r-r1-0.png"');
    expect(xml).toContain('<attachment path=".self-review-assets/c1-r-r2-0.png"');
  });

  it('plans nothing when a thread carries no blobs', async () => {
    const { assets } = await serializeReview(
      reviewWithThread({ replies: [{ id: 'r1', body: 'text only' }] }),
      outputPath
    );

    expect(assets).toEqual([]);
  });

  // An id reaches this code from outside the process: the serve front end
  // accepts a whole ReviewState over HTTP. A traversing id used to name the
  // attachment file directly, so the plan pointed wherever the id did.
  it('keeps a traversing comment id from escaping the asset directory', async () => {
    const { assets } = await serializeReview(
      reviewWithThread({
        id: '../../escaped',
        attachments: [
          {
            id: 'a1',
            fileName: 'shot.png',
            mediaType: 'image/png',
            data: new Uint8Array([9]).buffer,
          },
        ],
      }),
      outputPath
    );

    expectPlannedInside(assets, outputDir);
    expect(plannedNames(assets)).toEqual(['______escaped-0.png']);
  });

  // The containment fix used to call `.replace` on the id directly, so a
  // document whose comment carried an attachment but no id crashed the save —
  // and it crashed after the review had already been taken off the session,
  // which loses it. Naming a file is not the place to enforce the schema.
  it('still plans an attachment when the comment carries no id', async () => {
    const state = reviewWithThread({
      attachments: [
        {
          id: 'a1',
          fileName: 'shot.png',
          mediaType: 'image/png',
          data: new Uint8Array([7]).buffer,
        },
      ],
    });
    delete (state.files[0].comments[0] as { id?: string }).id;

    const { assets } = await serializeReview(state, outputPath);
    expect(plannedNames(assets)).toEqual(['-0.png']);
  });

  it('keeps a traversing reply id from escaping the asset directory', async () => {
    const { assets } = await serializeReview(
      reviewWithThread({
        replies: [
          {
            id: '../../../escaped-reply',
            body: 'blob',
            attachments: [
              {
                id: 'a1',
                fileName: 'shot.png',
                mediaType: 'image/png',
                data: new Uint8Array([9]).buffer,
              },
            ],
          },
        ],
      }),
      outputPath
    );

    expectPlannedInside(assets, outputDir);
    expect(plannedNames(assets)).toEqual(['c1-r-_________escaped-reply-0.png']);
  });
});

describe('lossless text encoding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function reviewWith(comment: Partial<ReviewComment>, filePath = 'src/main.ts'): ReviewState {
    return {
      timestamp: '2024-01-15T10:30:00Z',
      source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
      files: [
        {
          path: filePath,
          changeType: 'modified',
          viewed: true,
          comments: [
            {
              id: 'c1',
              filePath,
              lineRange: { side: 'new', start: 5, end: 6 },
              body: 'Root finding',
              category: 'bug',
              suggestion: null,
              ...comment,
            },
          ],
        },
      ],
    };
  }

  it('writes CR as a numeric reference in text, and LF/TAB as references only in attributes', async () => {
    const { xml } = await serializeReview(
      reviewWith(
        {
          body: 'line one\r\nline two\rline three\tend',
          suggestion: { originalCode: 'a\r\nb', proposedCode: 'c\r\n' },
          author: 'bot\tname',
        },
        'dir/with "quote"\nand\ttab\\back.ts'
      ),
      TEST_OUTPUT_PATH
    );

    expect(xml).toContain('<body>line one&#13;\nline two&#13;line three\tend</body>');
    expect(xml).toContain('<original-code>a&#13;\nb</original-code>');
    expect(xml).toContain('<proposed-code>c&#13;\n</proposed-code>');
    expect(xml).toContain('author="bot&#9;name"');
    expect(xml).toContain('path="dir/with &quot;quote&quot;&#10;and&#9;tab\\back.ts"');
    // No raw CR anywhere: a conformant parser would have folded it into LF.
    expect(xml).not.toContain('\r');
  });

  it('double-escapes entity-looking literal text so it decodes back to itself, once', async () => {
    const { xml } = await serializeReview(
      reviewWith({ body: '&#13; and &lt; and &amp;' }),
      TEST_OUTPUT_PATH
    );

    expect(xml).toContain('<body>&amp;#13; and &amp;lt; and &amp;amp;</body>');
  });

  it.each([
    ['body', { body: 'a\u0000b' }, 0x0000],
    ['original-code', { suggestion: { originalCode: 'x\u001by', proposedCode: 'z' } }, 0x001b],
    ['proposed-code', { suggestion: { originalCode: 'x', proposedCode: '￾' } }, 0xfffe],
    ['author', { author: 'bot\uD800' }, 0xd800],
    ['category', { category: 'c\u0007' }, 0x0007],
  ])(
    'refuses an XML-illegal character in %s with a typed error naming the comment and field',
    async (field, overrides, codePoint) => {
      let caught: unknown;
      try {
        await serializeReview(reviewWith(overrides as Partial<ReviewComment>), TEST_OUTPUT_PATH);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(XmlIllegalCharacterError);
      const err = caught as XmlIllegalCharacterError;
      expect(err.code).toBe('xml-illegal-character');
      expect(err).toMatchObject({ field, commentId: 'c1', filePath: 'src/main.ts', codePoint });
      expect(err.message).toContain(field);
      expect(err.message).toContain('c1');
      expect(err.message).toContain(`U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`);
      expect(err.message).not.toContain('[object Object]');
    }
  );

  it('names the reply when the illegal character sits in a reply body', async () => {
    await expect(
      serializeReview(
        reviewWith({
          replies: [
            { id: 'r9', body: 'fine' },
            { id: 'r10', body: 'bad\u0001' },
          ],
        }),
        TEST_OUTPUT_PATH
      )
    ).rejects.toMatchObject({ field: 'body', commentId: 'c1', replyId: 'r10', codePoint: 1 });
  });

  it('names the file path field when the illegal character sits in a path attribute', async () => {
    await expect(
      serializeReview(reviewWith({}, 'src/\u0002.ts'), TEST_OUTPUT_PATH)
    ).rejects.toMatchObject({ field: 'path', filePath: 'src/\u0002.ts', codePoint: 2 });
  });

  it('refuses the whole document, assets included, on an illegal character', async () => {
    await expect(
      serializeReview(
        reviewWith({
          body: 'bad\u0000',
          attachments: [
            {
              id: 'a1',
              fileName: 'shot.png',
              mediaType: 'image/png',
              data: new Uint8Array([1]).buffer,
            },
          ],
        }),
        TEST_OUTPUT_PATH
      )
    ).rejects.toBeInstanceOf(XmlIllegalCharacterError);
  });

  it('reports schema diagnostics as readable strings in a typed error, never [object Object]', async () => {
    const { validateXML } = await import('xmllint-wasm');
    vi.mocked(validateXML).mockResolvedValueOnce({
      valid: false,
      errors: [
        {
          message: "Element 'comment': The attribute 'severity' is not allowed.",
          loc: { lineNumber: 4 },
        },
        'a plain string error',
      ],
    } as any);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    let caught: unknown;
    try {
      await serializeReview(reviewWith({}), TEST_OUTPUT_PATH);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ReviewXmlError);
    expect((caught as ReviewXmlError).code).toBe('schema-invalid');
    expect((caught as ReviewXmlError).message).toContain(
      'Generated XML does not conform to schema'
    );
    expect((caught as ReviewXmlError).message).toContain(
      "The attribute 'severity' is not allowed."
    );
    expect((caught as ReviewXmlError).message).toContain('a plain string error');
    expect((caught as ReviewXmlError).message).not.toContain('[object Object]');
    // The publisher surfaces these one per line; each is already text.
    expect((caught as ReviewXmlError).details).toEqual([
      "line 4: Element 'comment': The attribute 'severity' is not allowed.",
      'a plain string error',
    ]);
    const logged = errorSpy.mock.calls.map(call => call.join(' ')).join('\n');
    expect(logged).toContain("The attribute 'severity' is not allowed.");
    expect(logged).not.toContain('[object Object]');
    errorSpy.mockRestore();
  });
});

describe('review-level comments', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const file: FileReviewState = {
    path: 'src/main.ts',
    changeType: 'modified',
    viewed: true,
    comments: [
      {
        id: 'f1',
        filePath: 'src/main.ts',
        lineRange: { side: 'new', start: 1, end: 1 },
        body: 'Anchored',
        category: 'bug',
        suggestion: null,
      },
    ],
  };

  function reviewLevel(overrides: Partial<ReviewComment> = {}): ReviewComment {
    return {
      id: 'c1',
      filePath: '',
      lineRange: null,
      body: 'Overall: see utils/retry.ts:40',
      category: 'design',
      suggestion: null,
      ...overrides,
    };
  }

  function stateWith(reviewLevelComments?: ReviewComment[]): ReviewState {
    return {
      timestamp: '2024-01-15T10:30:00Z',
      source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
      files: [file],
      ...(reviewLevelComments ? { reviewLevelComments } : {}),
    };
  }

  it('writes them under the review root, before every file, with no line attributes or suggestion', async () => {
    const { xml } = await serializeReview(
      stateWith([
        reviewLevel({
          author: 'bot',
          severity: 'major',
          confidence: 'high',
          remoteId: 't-1',
          attachments: [
            { id: 'a1', fileName: '.self-review-assets/shot.png', mediaType: 'image/png' },
          ],
          replies: [{ id: 'r1', body: 'Agreed', author: 'me', remoteId: 'n-2' }],
        }),
        reviewLevel({ id: 'c2', body: 'Second', category: 'note' }),
      ]),
      TEST_OUTPUT_PATH
    );

    expect(xml).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<review xmlns="urn:self-review:v3" timestamp="2024-01-15T10:30:00Z" git-diff-args="--staged" repository="/repo">',
        '  <comment author="bot" severity="major" confidence="high" remote-id="t-1">',
        '    <body>Overall: see utils/retry.ts:40</body>',
        '    <category>design</category>',
        '    <attachment path=".self-review-assets/shot.png" media-type="image/png" />',
        '    <reply author="me" remote-id="n-2">',
        '      <body>Agreed</body>',
        '    </reply>',
        '  </comment>',
        '  <comment>',
        '    <body>Second</body>',
        '    <category>note</category>',
        '  </comment>',
        '  <file path="src/main.ts" change-type="modified" viewed="true">',
        '    <comment new-line-start="1" new-line-end="1">',
        '      <body>Anchored</body>',
        '      <category>bug</category>',
        '    </comment>',
        '  </file>',
        '</review>',
      ].join('\n')
    );
  });

  it('leaves the document byte-identical when the list is absent or empty', async () => {
    const { xml: absent } = await serializeReview(stateWith(), TEST_OUTPUT_PATH);
    const { xml: empty } = await serializeReview(stateWith([]), TEST_OUTPUT_PATH);

    expect(empty).toBe(absent);
    expect(absent).not.toMatch(/<review[^>]*>\n {2}<comment/);
  });

  it.each([
    ['a line range', { lineRange: { side: 'new' as const, start: 1, end: 1 } }, 'lineRange'],
    ['a suggestion', { suggestion: { originalCode: 'a', proposedCode: 'b' } }, 'suggestion'],
    ['a file path', { filePath: 'src/main.ts' }, 'filePath'],
  ])('refuses a review-level comment with %s before writing', async (_name, patch, key) => {
    await expect(
      serializeReview(stateWith([reviewLevel(patch)]), TEST_OUTPUT_PATH)
    ).rejects.toMatchObject({
      code: 'invalid-state',
      message: expect.stringContaining(`review.reviewLevelComments[0].${key}`),
    });
  });

  it.each([
    ['the comment body', reviewLevel({ body: 'bad\u0001' }), { field: 'body' }],
    [
      'a reply body',
      reviewLevel({ replies: [{ id: 'r7', body: 'bad\u0001' }] }),
      { field: 'body', replyId: 'r7' },
    ],
  ])(
    'names a review-level location, not an empty file path, for an illegal character in %s',
    async (_name, comment, location) => {
      let caught: unknown;
      try {
        await serializeReview(stateWith([comment]), TEST_OUTPUT_PATH);
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(XmlIllegalCharacterError);
      const err = caught as XmlIllegalCharacterError;
      expect(err).toMatchObject({ ...location, commentId: 'c1', reviewLevel: true });
      expect(err.filePath).toBeUndefined();
      expect(err.message).toContain('review-level comment c1');
      expect(err.message).not.toContain('file ""');
    }
  );
});
