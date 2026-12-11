import React, { forwardRef, useMemo, useRef, useState } from 'react';
import type {
  AppConfig,
  DiffFile,
  DiffSource,
  ReviewComment,
  DiffLoadPayload,
} from '@self-review/types';
import type { ReviewProviderProps } from './context/ReviewContext';
import type { ReviewAdapter } from './adapter';
import type { ReviewServices } from './context/ReviewServicesContext';
import type { PreviewRenderingProviderProps } from './context/PreviewRenderingContext';
import { reviewSessionIdentity, useReviewedFile } from './context/ReviewContext';
import { ReviewProviders } from './ReviewProviders';
import FileSection from './components/DiffViewer/FileSection';
import { DeletionUndoNotice } from './components/DeletionUndoNotice';
import { type ReviewHandle, useReviewBridge } from './hooks/useReviewBridge';
import { diffFilePath } from './utils/diff-path';

export type SingleFileReviewHandle = ReviewHandle;

export interface SingleFileReviewProps
  extends
    Pick<ReviewProviderProps, 'recovery' | 'initialCharacterShortcuts'>,
    Pick<PreviewRenderingProviderProps, 'previewRenderer' | 'diagramRenderer'> {
  /** A different path starts a fresh session; a new object for the same path keeps it. */
  file: DiffFile;
  /** Defaults to `{ type: 'file' }` at the file's path. Compared by value. */
  source?: DiffSource;
  /** Initial configuration, merged once per mount. Later prop changes are ignored. */
  initialConfig?: Partial<AppConfig>;
  /** @deprecated Use initialConfig. Initial-only alias, ignored when initialConfig is supplied. */
  config?: Partial<AppConfig>;
  /** Called when review comments change. */
  onReviewChange?: (comments: ReviewComment[]) => void;
  /**
   * Optional partial `ReviewAdapter`. Consumers use this to wire optional adapter methods
   * such as `expandContext`, `loadFileContent`, `loadImage`, `readAttachment`,
   * `loadResumedReview`, `submitReview`, and `changeOutputPath`.
   *
   * A consumer-supplied `loadDiff` is ignored: `file` and `source` are the source of truth.
   * Memoize this object, since a new adapter object starts a new session.
   */
  adapter?: Partial<ReviewAdapter>;
  /** Optional metadata dependencies scoped to this review. */
  services?: Partial<ReviewServices>;
  /** CSS class applied to the root container. */
  className?: string;
  /** Raw diff layout: side by side (`split`) or one column (`unified`). */
  defaultViewMode?: 'split' | 'unified';
}

interface SingleFileReviewInnerProps {
  file: DiffFile;
  viewMode: 'split' | 'unified';
  onReviewChange?: (comments: ReviewComment[]) => void;
  className?: string;
}

const SingleFileReviewInner = forwardRef<ReviewHandle, SingleFileReviewInnerProps>(
  function SingleFileReviewInner({ file, viewMode, onReviewChange, className }, ref) {
    useReviewBridge(ref, onReviewChange);
    const currentFile = useReviewedFile(diffFilePath(file));
    return (
      <div className={className}>
        <>{currentFile && <FileSection file={currentFile} viewMode={viewMode} />}</>
        <DeletionUndoNotice />
      </div>
    );
  }
);

interface SingleFileSessionProps
  extends
    SingleFileReviewInnerProps,
    Pick<ReviewProviderProps, 'recovery' | 'initialCharacterShortcuts'>,
    Pick<PreviewRenderingProviderProps, 'previewRenderer' | 'diagramRenderer'> {
  source: DiffSource;
  adapter?: Partial<ReviewAdapter>;
  initialConfig: Partial<AppConfig>;
  services?: Partial<ReviewServices>;
}

/** Keyed on path and source identity, so a different file never exports the previous one's state. */
const SingleFileSession = forwardRef<ReviewHandle, SingleFileSessionProps>(
  function SingleFileSession(
    {
      file,
      source,
      adapter,
      initialConfig,
      services,
      previewRenderer,
      diagramRenderer,
      recovery,
      initialCharacterShortcuts,
      ...inner
    },
    ref
  ) {
    // Read at load time: a new adapter object would start a new session on a same-path update.
    const payloadRef = useRef<DiffLoadPayload>({ files: [file], source });
    payloadRef.current = { files: [file], source };

    // Spread order is load-bearing: the internal loadDiff must win.
    const mergedAdapter: ReviewAdapter = useMemo(
      () => ({
        ...adapter,
        loadDiff: async (): Promise<DiffLoadPayload> => payloadRef.current,
      }),
      [adapter]
    );

    const files = useMemo(() => [file], [file]);
    return (
      <ReviewProviders
        adapter={mergedAdapter}
        initialConfig={initialConfig}
        services={services}
        previewRenderer={previewRenderer}
        diagramRenderer={diagramRenderer}
        initialFiles={files}
        initialSource={source}
        recovery={recovery}
        initialCharacterShortcuts={initialCharacterShortcuts}
      >
        <SingleFileReviewInner ref={ref} file={file} {...inner} />
      </ReviewProviders>
    );
  }
);

/**
 * Single-file review component for reviewing a single file. An added Markdown, HTML or image
 * file opens in its rendered view, as in the multi-file review; everything else shows the diff.
 *
 * ```tsx
 * import { SingleFileReview } from '@self-review/react';
 * import '@self-review/react/styles.css';
 *
 * <SingleFileReview
 *   file={diffFile}
 *   initialConfig={{ theme: 'dark' }}
 * />
 * ```
 */
export const SingleFileReview = forwardRef<ReviewHandle, SingleFileReviewProps>(
  function SingleFileReview(
    {
      file,
      source,
      config,
      initialConfig,
      onReviewChange,
      adapter,
      services,
      previewRenderer,
      diagramRenderer,
      className,
      recovery,
      initialCharacterShortcuts,
      defaultViewMode = 'unified',
    },
    ref
  ) {
    const resolvedSource: DiffSource = source || {
      type: 'file',
      sourcePath: diffFilePath(file),
    };
    const sessionKey = JSON.stringify([diffFilePath(file), reviewSessionIdentity(resolvedSource)]);

    // Initial-only, like the other providers: a later prop change never reconfigures a session.
    const [sessionConfig] = useState(() => ({
      ...(initialConfig ?? config),
      diffView: defaultViewMode,
    }));
    return (
      <SingleFileSession
        key={sessionKey}
        ref={ref}
        file={file}
        source={resolvedSource}
        adapter={adapter}
        initialConfig={sessionConfig}
        services={services}
        previewRenderer={previewRenderer}
        diagramRenderer={diagramRenderer}
        viewMode={defaultViewMode}
        onReviewChange={onReviewChange}
        className={className}
        recovery={recovery}
        initialCharacterShortcuts={initialCharacterShortcuts}
      />
    );
  }
);
