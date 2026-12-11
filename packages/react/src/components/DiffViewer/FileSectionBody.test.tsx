import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { DiffFile } from '@self-review/types';
import {
  PreviewRenderingProvider,
  usePreviewRenderer,
  type PreviewRenderer,
} from '../../context/PreviewRenderingContext';
import { resolveFilePreview } from '../../services/content-preview';
import { FileSectionBody, type FileSectionBodyProps } from './FileSectionBody';
import type { RenderedTextMode } from '../../utils/file-type-utils';

vi.mock('../../context/ReviewAdapterContext', () => ({
  useAdapter: () => ({ loadImage: vi.fn() }),
}));

vi.mock('./RenderedMarkdownView', () => ({
  default: ({ contentMode }: { contentMode: RenderedTextMode }) => (
    <div data-testid='rendered-text-view' data-content-mode={contentMode} />
  ),
}));

vi.mock('./RenderedImageView', () => ({
  default: ({ filePath }: { filePath: string }) => (
    <div data-testid='rendered-image-view' data-file-path={filePath} />
  ),
}));

vi.mock('./RenderedSvgView', () => ({
  default: () => <div data-testid='rendered-svg-view' />,
}));

vi.mock('./UnifiedView', () => ({
  default: () => <div data-testid='unified-view' />,
}));

vi.mock('./SplitView', () => ({
  default: () => <div data-testid='split-view' />,
}));

function makeFile(filePath: string, overrides: Partial<DiffFile> = {}): DiffFile {
  return {
    oldPath: filePath,
    newPath: filePath,
    changeType: 'added',
    isBinary: false,
    hunks: [
      {
        header: '@@ -0,0 +1,1 @@',
        oldStart: 0,
        oldLines: 0,
        newStart: 1,
        newLines: 1,
        lines: [
          {
            type: 'addition',
            oldLineNumber: null,
            newLineNumber: 1,
            content: '<p>Hello</p>',
          },
        ],
      },
    ],
    ...overrides,
  };
}

type BodyOverrides = Partial<Omit<FileSectionBodyProps, 'preview'>>;

/** Resolves the preview exactly as FileSection does, including a host renderer. */
function Body(props: Omit<FileSectionBodyProps, 'preview'>) {
  const renderer = usePreviewRenderer();
  return <FileSectionBody {...props} preview={resolveFilePreview(props.file, renderer)} />;
}

function renderContentArea(overrides: BodyOverrides = {}, previewRenderer?: PreviewRenderer) {
  const file = overrides.file ?? makeFile('index.html');
  const props: Omit<FileSectionBodyProps, 'preview'> = {
    file,
    filePath: file.newPath || file.oldPath,
    viewMode: 'unified',
    renderViewMode: 'rendered',
    contentLoad: { kind: 'idle' },
    onRetryContent: vi.fn(),
    fileComments: [],
    orphanedComments: [],
    showingFileComment: false,
    onCloseFileComment: vi.fn(),
    lineComments: { commentRange: null, onCancelComment: vi.fn(), onCommentSaved: vi.fn() },
    rawSelection: { dragState: null, onDragStart: vi.fn() },
    onCommentRange: vi.fn(),
    expansion: {
      isExpandable: false,
      expandLoading: false,
      totalLines: null,
      onExpandContext: vi.fn(),
    },
    ...overrides,
  };

  render(
    <PreviewRenderingProvider previewRenderer={previewRenderer}>
      <Body {...props} />
    </PreviewRenderingProvider>
  );
}

describe('FileSectionBody preview dispatch', () => {
  it('dispatches added HTML files to the rendered text view with html mode', () => {
    renderContentArea({ file: makeFile('index.html') });

    expect(screen.getByTestId('rendered-text-view').getAttribute('data-content-mode')).toBe('html');
  });

  it('keeps added Markdown files on the rendered text view with markdown mode', () => {
    renderContentArea({
      file: makeFile('README.md', {
        hunks: [
          {
            header: '@@ -0,0 +1,1 @@',
            oldStart: 0,
            oldLines: 0,
            newStart: 1,
            newLines: 1,
            lines: [
              {
                type: 'addition',
                oldLineNumber: null,
                newLineNumber: 1,
                content: '# Hello',
              },
            ],
          },
        ],
      }),
    });

    expect(screen.getByTestId('rendered-text-view').getAttribute('data-content-mode')).toBe(
      'markdown'
    );
  });

  it('keeps raster image previews on the image branch', () => {
    renderContentArea({
      file: makeFile('assets/photo.png', { isBinary: true, hunks: [] }),
    });

    expect(screen.getByTestId('rendered-image-view').getAttribute('data-file-path')).toBe(
      'assets/photo.png'
    );
    expect(screen.queryByTestId('rendered-text-view')).toBeNull();
  });

  it('keeps SVG previews on the SVG branch', () => {
    renderContentArea({
      file: makeFile('assets/icon.svg'),
    });

    expect(screen.getByTestId('rendered-svg-view')).toBeTruthy();
    expect(screen.queryByTestId('rendered-text-view')).toBeNull();
  });

  it('falls back to raw diff rendering when the file has no preview', () => {
    renderContentArea({ file: makeFile('src/app.ts'), renderViewMode: 'rendered' });

    expect(screen.getByTestId('unified-view')).toBeTruthy();
    expect(screen.queryByTestId('rendered-text-view')).toBeNull();
  });
});

describe('FileSectionBody omitted content', () => {
  it('shows why a file was listed without content instead of "No changes to display"', () => {
    const reason = 'Not loaded: this file is 7 MiB, over the 5 MiB per-file read budget.';
    renderContentArea({
      file: makeFile('huge.log', { hunks: [], omittedReason: reason }),
      renderViewMode: 'raw',
      contentLoad: { kind: 'loaded' },
    });

    expect(screen.getByTestId('content-omitted').textContent).toContain(reason);
    expect(screen.queryByText('No changes to display')).toBeNull();
  });
});

it('lets a host wrap the built-in preview without altering built-in dispatch', () => {
  renderContentArea(
    {},
    {
      supports: () => true,
      component: ({ children, onCommentRange }) => (
        <section aria-label='Host preview'>
          <button onClick={() => onCommentRange(1, 1, 'new')}>Annotate</button>
          {children}
        </section>
      ),
    }
  );
  expect(
    screen
      .getByRole('region', { name: 'Host preview' })
      .contains(screen.getByTestId('rendered-text-view'))
  ).toBe(true);
});
it('lets a host render an added format while keeping raw mode available', () => {
  renderContentArea(
    { file: makeFile('schema.custom') },
    {
      supports: file => file.newPath.endsWith('.custom'),
      component: ({ filePath, children }) => (
        <div>
          {filePath}
          {children}
        </div>
      ),
    }
  );
  expect(screen.getByText('schema.custom')).toBeTruthy();
  expect(screen.queryByTestId('rendered-text-view')).toBeNull();
});
it('does not invoke host preview composition for raw mode', () => {
  const component = vi.fn(() => null);
  renderContentArea({ renderViewMode: 'raw' }, { supports: () => true, component });
  expect(component).not.toHaveBeenCalled();
  expect(screen.getByTestId('unified-view')).toBeTruthy();
});
