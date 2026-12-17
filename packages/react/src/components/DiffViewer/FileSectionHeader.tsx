import { useAdapter } from '../../context/ReviewAdapterContext';
import { writeClipboard } from '../../utils/clipboard';
import { useOptionalSnapshotKey } from '../../context/ReviewContext';
import { useLocalization } from '../../localization/LocalizationContext';
import React, { useState, useEffect, useRef } from 'react';
import type { DiffFile } from '@self-review/types';
import { Button } from '../ui/button';
import { Separator } from '../ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import {
  MessageSquare,
  MessageSquarePlus,
  CircleDashed,
  CircleCheck,
  Copy,
  Check,
} from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group';
import { DisclosureChevron } from '../ui/disclosure-chevron';
import { ContextMenuArea, ContextMenuItem, ContextMenuSeparator } from '../ui/context-menu';
import { getFileStats, getChangeTypeInfo } from '../../utils/diff-styles';
import { cn } from '../../lib/utils';
import type { GuideSplitEntry } from '../../utils/guide-split-file';
import { SplitFilePeekToggle, SplitFileScope } from './SplitFileControls';

// The change-type chip takes its status color for its text and its tint.
const CHANGE_CHIP_TEXT: Partial<Record<DiffFile['changeType'], string>> = {
  added: 'text-status-added',
  modified: 'text-status-modified',
  deleted: 'text-status-deleted',
  renamed: 'text-status-renamed',
  copied: 'text-status-copied',
};

// Header actions: clear at rest, a capsule fill on hover.
const HEADER_ACTION =
  'rounded-full text-label-secondary hover:bg-glass-control-hover hover:text-label active:bg-glass-control-pressed';

export interface FileSectionHeaderProps {
  bodyId?: string;
  file: DiffFile;
  filePath: string;
  expanded: boolean;
  isViewed: boolean;
  isPreviewable: boolean;
  renderViewMode: 'raw' | 'rendered';
  /** The header needs only the count, never the comment entities. */
  commentCount: number;
  onToggle: () => void;
  onViewedToggle: () => void;
  onAddFileComment: () => void;
  onRenderViewModeChange: (mode: 'raw' | 'rendered') => void;
  /** Guided mode: the file is split across chapters. */
  split?: GuideSplitEntry;
}

function useCopyPath(path: string) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const adapter = useAdapter();
  const snapshot = useOptionalSnapshotKey();
  const copyOwner = useRef(0);
  useEffect(() => {
    copyOwner.current++;
    setCopied(false);
    setCopyError(false);
    return () => {
      copyOwner.current++;
    };
  }, [path, adapter, snapshot]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copyPath = async () => {
    const owner = ++copyOwner.current;
    setCopyError(false);
    try {
      await writeClipboard(path, adapter);
      if (copyOwner.current !== owner) return;
      setCopied(true);
    } catch {
      if (copyOwner.current === owner) setCopyError(true);
    }
  };

  return { copied, copyError, copyPath };
}

export function FileSectionHeader({
  bodyId,
  file,
  filePath,
  expanded,
  isViewed,
  isPreviewable,
  renderViewMode,
  commentCount,
  onToggle,
  onViewedToggle,
  onAddFileComment,
  onRenderViewModeChange,
  split,
}: FileSectionHeaderProps) {
  const { t, number } = useLocalization();
  const { additions, deletions } = getFileStats(file);
  const hasSourcePath = file.changeType === 'renamed' || file.changeType === 'copied';
  const displayPath = hasSourcePath
    ? `${file.oldPath} → ${file.newPath}`
    : // The empty path is the review-level sentinel (forge threads without an anchor).
      filePath || t('Review-level comments');
  const changeLabel =
    getChangeTypeInfo(file.changeType).label === '?' ? t('unknown') : t(file.changeType);

  const { copied, copyError, copyPath } = useCopyPath(hasSourcePath ? file.newPath : filePath);

  return (
    <>
      {copyError && (
        <p role='alert' className='px-3 py-1 text-callout text-danger'>
          {t('The path could not be copied. Try again or copy it manually.')}
        </p>
      )}
      <ContextMenuArea
        menu={
          <>
            <ContextMenuItem onClick={copyPath}>{t('Copy file path')}</ContextMenuItem>
            <ContextMenuItem onClick={onViewedToggle}>
              {t(isViewed ? 'Mark as needs review' : 'Mark as done reviewing')}
            </ContextMenuItem>
            <ContextMenuItem onClick={onAddFileComment}>{t('Add file comment')}</ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem onClick={onToggle}>
              {t(expanded ? 'Collapse {path}' : 'Expand {path}', { path: displayPath })}
            </ContextMenuItem>
          </>
        }
        render={
          // Sticks directly below the toolbar and the strips under it.
          <div
            className='scroll-state-container sticky top-(--sr-content-inset-top) z-10 flex h-(--sr-file-header-height) select-none items-center gap-2 ps-2 pe-2'
            data-testid={`file-header-${filePath}`}
            data-file-header=''
            onClick={onToggle}
          />
        }
      >
        {/* The header's fill: opaque at rest; while stuck over code, the glass header material with
            a soft scroll edge below it. */}
        <span
          aria-hidden='true'
          className='pointer-events-none absolute inset-0 -z-10 bg-window stuck:material-header'
        />
        <Button
          variant='ghost'
          size={null}
          className='h-7 min-w-0 flex-1 justify-start gap-1.5 rounded-md px-1 text-start'
          aria-expanded={expanded}
          aria-controls={bodyId}
          aria-label={t(expanded ? 'Collapse {path}' : 'Expand {path}', { path: displayPath })}
          title={displayPath}
          onClick={event => {
            event.stopPropagation();
            onToggle();
          }}
        >
          <span className='text-label-secondary' data-testid='collapse-toggle'>
            <DisclosureChevron open={expanded} />
          </span>
          <span className='min-w-0 flex-1 truncate font-mono font-medium'>{displayPath}</span>
        </Button>

        {split && <SplitFileScope split={split} />}

        <span className='flex shrink-0 items-center gap-2'>
          {/* Change type. The opaque base keeps the chip AA over the stuck header's material. */}
          <span className='inline-flex rounded-full bg-window'>
            <span
              className={cn(
                'tinted-chip inline-flex items-center rounded-full px-1.5 text-caption font-medium text-label',
                CHANGE_CHIP_TEXT[file.changeType]
              )}
            >
              {changeLabel}
            </span>
          </span>

          {/* Line stats */}
          <span className='flex items-center gap-1 text-callout tabular-nums'>
            {additions > 0 && <span className='text-status-added'>+{number(additions)}</span>}
            {deletions > 0 && <span className='text-status-deleted'>−{number(deletions)}</span>}
          </span>

          {/* Raw/Rendered toggle for eligible files (markdown, images, SVGs) */}
          {isPreviewable && (
            <ToggleGroup
              appearance='glass'
              value={renderViewMode}
              onValueChange={v => v && onRenderViewModeChange(v as 'raw' | 'rendered')}
              size='sm'
              onClick={e => e.stopPropagation()}
            >
              <ToggleGroupItem value='raw' aria-label={t('Raw view')}>
                {t('Raw')}
              </ToggleGroupItem>
              <ToggleGroupItem value='rendered' aria-label={t('Rendered view')}>
                {t('Rendered')}
              </ToggleGroupItem>
            </ToggleGroup>
          )}

          {/* Comment count */}
          {commentCount > 0 && (
            <span className='inline-flex items-center gap-1 text-callout tabular-nums text-label-secondary'>
              <MessageSquare className='size-3.5' aria-hidden='true' />
              {number(commentCount)}
            </span>
          )}
        </span>

        {split && split.fullParts.length > 0 && <SplitFilePeekToggle split={split} />}

        <Separator orientation='vertical' className='h-4' />

        {/* Copy file path */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant='ghost'
              size='icon-sm'
              data-testid={`copy-file-path-${filePath}`}
              onClick={e => {
                e.stopPropagation();
                copyPath();
              }}
              className={HEADER_ACTION}
            >
              {copied ? (
                <Check className='text-success' aria-hidden='true' />
              ) : (
                <Copy aria-hidden='true' />
              )}
              <span className='sr-only'>{t('Copy file path')}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t(copied ? 'Copied!' : 'Copy file path')}</TooltipContent>
        </Tooltip>

        {/* Viewed toggle */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant='ghost'
              size='icon-sm'
              data-testid={`viewed-${filePath}`}
              aria-pressed={isViewed}
              data-hint-action='toggle-viewed'
              data-hint-file-path={filePath}
              onClick={e => {
                e.stopPropagation();
                onViewedToggle();
              }}
              className={HEADER_ACTION}
            >
              {isViewed ? (
                <CircleCheck className='text-success' aria-hidden='true' />
              ) : (
                <CircleDashed aria-hidden='true' />
              )}
              <span className='sr-only'>{t('Done reviewing')}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {t(isViewed ? 'Mark as needs review' : 'Mark as done reviewing')}
          </TooltipContent>
        </Tooltip>

        {/* Add file comment */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant='ghost'
              size='icon-sm'
              data-testid={`add-file-comment-${filePath}`}
              data-hint-action='add-file-comment'
              data-hint-file-path={filePath}
              onClick={e => {
                e.stopPropagation();
                onAddFileComment();
              }}
              className={HEADER_ACTION}
            >
              <MessageSquarePlus aria-hidden='true' />
              <span className='sr-only'>{t('Add comment')}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('Add file comment')}</TooltipContent>
        </Tooltip>
      </ContextMenuArea>
    </>
  );
}
