import React from 'react';
import type { ReviewComment, CommentSeverity, CommentConfidence } from '@self-review/types';
import { useLocalization, type MessageKey } from '../../localization/LocalizationContext';
import { useCategories } from '../../context/ConfigContext';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '../ui/tooltip';
import { Pencil, Trash2, Bot, User } from 'lucide-react';
import { DisclosureChevron } from '../ui/disclosure-chevron';

/**
 * Presentation for the thresholding signals carried by a comment. The values
 * are fixed by the XSD rather than configured, so unlike categories they use
 * fixed classes instead of a colour from config. Descriptions restate the
 * schema documentation, because these are exactly the values the human is
 * being asked to sanity-check.
 */
const SEVERITY_STYLES: Record<CommentSeverity, { className: string; description: MessageKey }> = {
  critical: {
    className: 'bg-status-deleted/12 text-status-deleted',
    description: 'Critical: data loss, a security hole, or a crash on a path real usage reaches.',
  },
  major: {
    className: 'bg-status-modified/12 text-status-modified',
    description: 'Major: wrong behaviour or a broken contract on a path real usage reaches.',
  },
  minor: {
    className: 'bg-control-active text-label',
    description: 'Minor: real but bounded. Behaviour is correct today.',
  },
  info: {
    className: 'bg-control-active text-label-secondary',
    description: 'Info: no defect. Style, naming, a question, or a note.',
  },
};

const CONFIDENCE_STYLES: Record<CommentConfidence, { className: string; description: MessageKey }> =
  {
    high: {
      className: 'bg-control-active text-label-secondary',
      description: 'High confidence: traceable from the diff, no unverified assumption needed.',
    },
    medium: {
      className: 'bg-control-active text-label-secondary',
      description: 'Medium confidence: rests on one assumption the author did not verify.',
    },
    low: {
      className: 'bg-status-modified/12 text-status-modified',
      description: 'Low confidence: speculative. Worth your eyes, not worth acting on unattended.',
    },
  };

function SignalBadge({
  label,
  styles,
  testId,
}: {
  label: string;
  styles?: { className: string; description: MessageKey };
  testId: string;
}) {
  const { t } = useLocalization();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          variant='secondary'
          className={styles?.className ?? 'bg-control-active text-label-secondary'}
          data-testid={testId}
        >
          {label}
        </Badge>
      </TooltipTrigger>
      <TooltipContent side='bottom'>{t(styles?.description ?? 'Unknown signal')}</TooltipContent>
    </Tooltip>
  );
}

type CommentMetadata = Pick<
  ReviewComment,
  'id' | 'author' | 'lineRange' | 'category' | 'severity' | 'confidence' | 'orphaned'
>;

/** Metadata and thread actions do not depend on the Markdown body or editor drafts. */
export function CommentHeader({
  comment,
  contentId,
  isCollapsed,
  anchorFullyVisible,
  onEdit,
  onDelete,
  onToggleCollapse,
}: {
  comment: CommentMetadata;
  contentId: string;
  isCollapsed: boolean;
  anchorFullyVisible: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onToggleCollapse: () => void;
}) {
  const { t } = useLocalization();
  const categories = useCategories();
  const categoryDef = categories?.find(cat => cat.name === comment.category);
  const author = comment.author ?? t('You');
  return (
    <div className='flex min-h-8 items-center justify-between gap-2 px-2 py-1'>
      <div className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1'>
        <Button
          variant='ghost'
          size={null}
          onClick={onToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-controls={contentId}
          className='size-5 rounded-sm text-label-secondary'
          data-testid={`comment-collapse-toggle-${comment.id}`}
        >
          <DisclosureChevron open={!isCollapsed} />
          <span className='sr-only'>{t(isCollapsed ? 'Expand' : 'Collapse')}</span>
        </Button>
        <span
          className='flex min-w-0 max-w-48 items-center gap-1 font-semibold text-label'
          title={author}
        >
          {comment.author ? (
            <Bot className='size-3.5 shrink-0 text-label-secondary' aria-hidden='true' />
          ) : (
            <User className='size-3.5 shrink-0 text-label-secondary' aria-hidden='true' />
          )}
          <span className='truncate'>{author}</span>
        </span>
        {comment.lineRange && (
          <span className='text-caption text-label-secondary'>
            {comment.lineRange.start === comment.lineRange.end
              ? t('line {line}', { line: comment.lineRange.start })
              : t('lines {start}–{end}', {
                  start: comment.lineRange.start,
                  end: comment.lineRange.end,
                })}
          </span>
        )}
        {comment.category &&
          (categoryDef ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  variant='secondary'
                  className='category-badge'
                  style={{
                    // Category colors come from config, so the text keeps the theme color.
                    backgroundColor: `${categoryDef.color}20`,
                    borderColor: categoryDef.color,
                    borderWidth: '1px',
                  }}
                >
                  {comment.category}
                </Badge>
              </TooltipTrigger>
              <TooltipContent side='bottom'>{categoryDef.description}</TooltipContent>
            </Tooltip>
          ) : (
            <Badge variant='secondary' className='category-badge border-separator'>
              {comment.category}
            </Badge>
          ))}
        {comment.severity && (
          <SignalBadge
            label={
              Object.prototype.hasOwnProperty.call(SEVERITY_STYLES, comment.severity)
                ? t(comment.severity)
                : String(comment.severity)
            }
            styles={SEVERITY_STYLES[comment.severity]}
            testId={`comment-severity-${comment.severity}`}
          />
        )}
        {comment.confidence && (
          <SignalBadge
            label={
              Object.prototype.hasOwnProperty.call(CONFIDENCE_STYLES, comment.confidence)
                ? t(`${comment.confidence} confidence`)
                : String(comment.confidence)
            }
            styles={CONFIDENCE_STYLES[comment.confidence]}
            testId={`comment-confidence-${comment.confidence}`}
          />
        )}
        {comment.orphaned && (
          <Badge variant='secondary' className='bg-status-modified/12 text-status-modified'>
            {t('Orphaned')}
          </Badge>
        )}
        {comment.lineRange && !anchorFullyVisible && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge
                variant='secondary'
                className='bg-status-modified/12 text-status-modified'
                data-testid='comment-anchor-partial'
              >
                {t('Partly hidden')}
              </Badge>
            </TooltipTrigger>
            <TooltipContent side='bottom'>
              {t(
                'Some lines of this range are not in the loaded diff. The recorded original code is kept for its suggestion.'
              )}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      {!isCollapsed && (
        <div className='flex shrink-0 gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100'>
          <Button
            variant='ghost'
            size='icon-sm'
            onClick={onEdit}
            className='text-label-secondary hover:text-label'
          >
            <Pencil aria-hidden='true' />
            <span className='sr-only'>{t('Edit')}</span>
          </Button>
          <Button
            variant='ghost'
            size='icon-sm'
            onClick={onDelete}
            data-hint-action='delete-comment'
            className='text-label-secondary hover:text-danger'
          >
            <Trash2 aria-hidden='true' />
            <span className='sr-only'>{t('Delete')}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
