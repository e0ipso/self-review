import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { DiffFile, ReviewComment } from '@self-review/types';
import RenderedMarkdownView from './RenderedMarkdownView';
import type { RenderedTextMode } from '../../utils/file-type-utils';

const mockState = vi.hoisted(() => ({
  comments: [] as ReviewComment[],
}));

vi.mock('../../context/ReviewContext', () => ({
  useOptionalApplySession: () => null,
  useOptionalSnapshotKey: () => '',
  useFileReview: () => ({ comments: mockState.comments }),
  useReview: () => ({
    getCommentsForFile: vi.fn(() => mockState.comments),
  }),
}));

vi.mock('../Comments/CommentInput', () => ({
  default: () => <div data-testid='comment-input' />,
}));

vi.mock('../Comments/CommentDisplay', () => ({
  default: ({ comment }: { comment: ReviewComment }) => (
    <div data-testid='comment-display'>{comment.body}</div>
  ),
}));

vi.mock('./MermaidBlock', () => ({
  default: ({ code }: { code: string }) => <pre data-testid='mermaid-block'>{code}</pre>,
}));

function makeAddedFile(filePath: string, lines: string[]): DiffFile {
  return {
    oldPath: filePath,
    newPath: filePath,
    changeType: 'added',
    isBinary: false,
    hunks: [
      {
        header: `@@ -0,0 +1,${lines.length} @@`,
        oldStart: 0,
        oldLines: 0,
        newStart: 1,
        newLines: lines.length,
        lines: lines.map((content, index) => ({
          type: 'addition',
          oldLineNumber: null,
          newLineNumber: index + 1,
          content,
        })),
      },
    ],
  };
}

function renderView(file: DiffFile, contentMode: RenderedTextMode, onGutterMouseDown = vi.fn()) {
  const result = render(
    <RenderedMarkdownView
      file={file}
      contentMode={contentMode}
      commentRange={null}
      onCancelComment={vi.fn()}
      onCommentSaved={vi.fn()}
      onGutterMouseDown={onGutterMouseDown}
    />
  );

  return { ...result, onGutterMouseDown };
}

describe('RenderedMarkdownView', () => {
  beforeEach(() => {
    mockState.comments = [];
  });

  it.each([
    {
      mode: 'markdown' as const,
      file: makeAddedFile('a.md', [
        '[External](https://example.test)',
        '[Relative](docs/setup.md)',
        '[Section](#section)',
      ]),
    },
    {
      mode: 'html' as const,
      file: makeAddedFile('a.html', [
        '<p><a href="https://example.test">External</a></p>',
        '<p><a href="docs/setup.md">Relative</a></p>',
        '<p><a href="#section">Section</a></p>',
      ]),
    },
  ])('keeps the browser review open when following $mode document links', ({ file, mode }) => {
    renderView(file, mode);
    for (const name of ['External', 'Relative']) {
      const link = screen.getByRole('link', { name });
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
    expect(screen.getByRole('link', { name: 'Section' }).hasAttribute('target')).toBe(false);
  });

  it.each([
    {
      path: 'a.md',
      mode: 'markdown' as const,
      lines: ['---', 'title: Guide', '---', '', 'paragraph'],
      start: 2,
      end: 2,
    },
    { path: 'a.md', mode: 'markdown' as const, lines: ['first', '', 'second'], start: 2, end: 2 },
    {
      path: 'a.html',
      mode: 'html' as const,
      lines: ['<script>hidden()</script>', '<p>visible</p>'],
      start: 1,
      end: 1,
    },
    { path: 'a.md', mode: 'markdown' as const, lines: ['first', '', 'second'], start: 1, end: 3 },
  ])(
    'shows one thread for every source range in $path at $start-$end',
    ({ path, mode, lines, start, end }) => {
      mockState.comments = [
        {
          id: 'source',
          filePath: path,
          lineRange: { start, end, side: 'new' },
          body: 'source thread',
          category: 'bug',
          suggestion: null,
        },
      ];
      const { container } = renderView(makeAddedFile(path, lines), mode);
      expect(screen.getAllByTestId('comment-display')).toHaveLength(1);
      expect(container.querySelector('script')).toBeNull();
    }
  );
  it('owns one composer when HTML blocks share a source line', () => {
    render(
      <RenderedMarkdownView
        file={makeAddedFile('a.html', ['<p>one</p><p>two</p>'])}
        contentMode='html'
        commentRange={{ start: 1, end: 1, side: 'new' }}
        onCancelComment={vi.fn()}
        onCommentSaved={vi.fn()}
        onGutterMouseDown={vi.fn()}
      />
    );
    expect(screen.getAllByTestId('comment-input')).toHaveLength(1);
  });
  it('marks every block in the comment range with the selection wash, lists included', () => {
    const { container } = render(
      <RenderedMarkdownView
        file={makeAddedFile('a.md', ['intro', '', '- one', '- two', '', 'outro'])}
        contentMode='markdown'
        commentRange={{ start: 1, end: 4, side: 'new' }}
        onCancelComment={vi.fn()}
        onCommentSaved={vi.fn()}
        onGutterMouseDown={vi.fn()}
      />
    );
    const selected = (line: number) =>
      container
        .querySelector(`[data-source-start-line="${line}"]`)
        ?.classList.contains('bg-selection/15');
    expect(selected(1)).toBe(true);
    expect(selected(3)).toBe(true);
    expect(selected(6)).toBe(false);
  });
  it('opens a rendered comment with Enter on a named gutter button', () => {
    const callback = vi.fn();
    renderView(makeAddedFile('a.md', ['hello']), 'markdown', callback);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on line 1' }), { key: 'Enter' });
    expect(callback).toHaveBeenCalledExactlyOnceWith(1, 1);
  });

  it('keeps Markdown front matter, emoji, and source-line mapping', () => {
    const file = makeAddedFile('README.md', [
      '---',
      'title: Guide',
      '---',
      '# Hello :rocket:',
      '',
      '- item',
    ]);

    const { container } = renderView(file, 'markdown');

    expect(container.firstElementChild?.getAttribute('data-rendered-text-mode')).toBe('markdown');
    expect(screen.getByText('title')).toBeTruthy();
    expect(screen.getByText('Guide')).toBeTruthy();
    expect(screen.getByText('Hello 🚀').closest('h1')?.getAttribute('data-source-start-line')).toBe(
      '4'
    );
  });

  it('renders added-file HTML directly through commentable block wrappers', () => {
    const file = makeAddedFile('index.html', [
      '<section>',
      '  <h1>Hello <span>HTML</span></h1>',
      '  <p>First block</p>',
      '  <p>Second block</p>',
      '</section>',
    ]);

    const { container, onGutterMouseDown } = renderView(file, 'html');
    const firstParagraph = screen.getByText('First block').closest('p');

    expect(container.firstElementChild?.getAttribute('data-rendered-text-mode')).toBe('html');
    expect(container.querySelector('h1')?.getAttribute('data-source-start-line')).toBe('2');
    expect(firstParagraph?.getAttribute('data-source-start-line')).toBe('3');

    const gutterButton = firstParagraph?.querySelector('button');
    expect(gutterButton).not.toBeNull();
    fireEvent.mouseDown(gutterButton as HTMLButtonElement);

    expect(onGutterMouseDown).toHaveBeenCalledWith(3, 3);
  });

  it('keeps the gutter anchor classes when a block carries its own language class', () => {
    const file = makeAddedFile('index.html', ['<pre class="language-js">const a = 1;</pre>']);

    renderView(file, 'html');
    const block = screen.getByText('const a = 1;').closest('pre') as HTMLElement;

    expect(block.classList.contains('language-js')).toBe(true);
    expect(block.classList.contains('rendered-block')).toBe(true);
    expect(block.classList.contains('relative')).toBe(true);
    expect(block.getAttribute('data-source-start-line')).toBe('1');
  });

  it('displays existing line comments on rendered HTML blocks', () => {
    mockState.comments = [
      {
        id: 'comment-1',
        filePath: 'index.html',
        lineRange: { side: 'new', start: 3, end: 3 },
        body: 'Comment for first paragraph',
        category: 'note',
        suggestion: null,
      },
    ];

    const file = makeAddedFile('index.html', [
      '<main>',
      '  <h1>Hello</h1>',
      '  <p>First block</p>',
      '</main>',
    ]);

    renderView(file, 'html');

    expect(screen.getByTestId('comment-display').textContent).toBe('Comment for first paragraph');
  });

  it('omits HTML that can execute scripts or load external resources', () => {
    const file = makeAddedFile('index.html', [
      '<h1 onclick="alert(1)">Safe heading</h1>',
      '<img src="https://example.com/image.png" alt="External image">',
      '<iframe src="https://example.com"></iframe>',
      '<script>alert(1)</script>',
    ]);

    const { container } = renderView(file, 'html');

    expect(screen.getByText('Safe heading')).toBeTruthy();
    expect(container.querySelector('h1')?.getAttribute('onclick')).toBeNull();
    expect(container.querySelector('img[src]')).toBeNull();
    expect(screen.getByRole('alert', { name: 'Image preview unavailable' }).textContent).toContain(
      'External image'
    );
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
  });
});

describe('RenderedMarkdownView HTML source positions', () => {
  function anchorOf(text: string): string {
    const block = screen.getByText(text).closest('[data-source-start-line]');
    expect(block, `no positioned block wraps "${text}"`).not.toBeNull();
    return `${block?.getAttribute('data-source-start-line')}-${block?.getAttribute('data-source-end-line')}`;
  }

  it.each([
    {
      name: 'a tag inside an HTML comment does not shift the anchor',
      lines: ['<!-- <p>fake</p> -->', '<p>actual</p>'],
      anchors: [{ text: 'actual', range: '2-2' }],
      absent: ['fake'],
    },
    {
      name: 'nested blocks and blockquotes anchor to their own lines',
      lines: [
        '<section>',
        '  <blockquote>',
        '    <p>quoted</p>',
        '  </blockquote>',
        '  <p>after</p>',
        '</section>',
      ],
      anchors: [
        { text: 'quoted', range: '2-4' },
        { text: 'after', range: '5-5' },
      ],
      absent: [],
    },
    {
      name: 'dropped form, script and template content does not consume positions',
      lines: [
        '<form>',
        '  <p>inside form</p>',
        '</form>',
        '<script>',
        '  var markup = "<p>not here</p>";',
        '</script>',
        '<template>',
        '  <p>inside template</p>',
        '</template>',
        '<p>visible</p>',
      ],
      anchors: [{ text: 'visible', range: '10-10' }],
      absent: ['inside form', 'inside template', 'not here'],
    },
    {
      name: 'repeated identical tags each anchor to their own lines',
      lines: ['<p>one</p>', '<p>two</p>', '<p>', '  three', '</p>', '<p>four</p>'],
      anchors: [
        { text: 'one', range: '1-1' },
        { text: 'two', range: '2-2' },
        { text: 'three', range: '3-5' },
        { text: 'four', range: '6-6' },
      ],
      absent: [],
    },
    {
      name: 'containers with block children defer to those children',
      lines: ['<div>', '  <p>inner</p>', '</div>', '<div>plain</div>'],
      anchors: [
        { text: 'inner', range: '2-2' },
        { text: 'plain', range: '4-4' },
      ],
      absent: [],
    },
  ])('$name', ({ lines, anchors, absent }) => {
    renderView(makeAddedFile('index.html', lines), 'html');

    for (const { text, range } of anchors) {
      expect(anchorOf(text), `anchor for "${text}"`).toBe(range);
    }
    for (const text of absent) {
      expect(screen.queryByText(text)).toBeNull();
    }
  });

  it('maps HTML positions through non-contiguous added line numbers', () => {
    const file = makeAddedFile('index.html', ['<p>one</p>', '<p>two</p>']);
    file.hunks[0].lines[1].newLineNumber = 7;

    renderView(file, 'html');

    expect(anchorOf('two')).toBe('7-7');
  });
});

describe('RenderedMarkdownView front matter limits', () => {
  it('renders the body of the 33-byte cyclic front matter document with a fallback notice', () => {
    const source = '---\nloop: &loop [*loop]\n---\nhello';
    expect(source.length).toBe(33);
    const file = makeAddedFile('loop.md', source.split('\n'));

    renderView(file, 'markdown');

    expect(screen.getByTestId('front-matter-fallback')).toBeTruthy();
    expect(screen.getByText('hello')).toBeTruthy();
  });
});
