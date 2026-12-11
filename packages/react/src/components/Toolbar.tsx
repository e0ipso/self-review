import { useLocalization, type MessageKey } from '../localization/LocalizationContext';
import React, { type ReactNode } from 'react';
import { useConfiguration, useOutputPath } from '../context/ConfigContext';
import { useReviewSource } from '../context/ReviewContext';
import { useGuide } from '../context/GuideContext';
import { useCommentDisclosure } from '../context/ReviewDisplayContext';
import { useReviewTitle } from '../hooks/useReviewTitle';
import { Button } from './ui/button';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import {
  AlignJustify,
  Columns2,
  FilePlus2,
  List,
  MessageSquare,
  Route,
  WrapText,
  type LucideIcon,
} from 'lucide-react';
import { ReviewShortcutToggle } from './ReviewShortcutToggle';
import { AppearanceMenu } from './AppearanceMenu';

export interface ToolbarProps {
  /** Callback when "Finish Review" is clicked. If not provided, the button is hidden. */
  onFinishReview?: () => void;
}

/** The review source as the window title and subtitle. */
function ReviewTitle() {
  const { title, subtitle } = useReviewTitle();
  return (
    <div className='flex min-w-0 flex-1 flex-col justify-center' data-testid='review-title'>
      <span className='truncate text-headline text-label'>{title}</span>
      {subtitle && (
        <span className='truncate text-caption text-label-secondary' title={subtitle}>
          {subtitle}
        </span>
      )}
    </div>
  );
}

/** A borderless toolbar toggle: one fixed label, its state shown as a pressed bezel. */
function ToolbarToggle({
  label,
  hint,
  icon: Icon,
  pressed,
  onToggle,
  testId,
}: {
  label: MessageKey;
  hint: MessageKey;
  icon: LucideIcon;
  pressed: boolean;
  onToggle: () => void;
  testId: string;
}) {
  const { t } = useLocalization();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          data-testid={testId}
          aria-label={t(label)}
          aria-pressed={pressed}
          onClick={onToggle}
          className='text-label-secondary hover:text-label aria-pressed:bg-control-active aria-pressed:text-label'
        >
          <Icon aria-hidden='true' />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t(hint)}</TooltipContent>
    </Tooltip>
  );
}

function ToolbarGroup({ children }: { children: ReactNode }) {
  return <div className='flex items-center gap-1'>{children}</div>;
}

const GUIDE_MODES = [
  { value: 'guided', label: 'Guided', hint: 'Group files by the review walkthrough', icon: Route },
  { value: 'flat', label: 'Flat', hint: 'Flat file list (diff order)', icon: List },
] as const;

function GuideModeControl() {
  const { t } = useLocalization();
  const { guide, mode, setMode } = useGuide();
  if (!guide) return null;
  return (
    <ToggleGroup
      type='single'
      value={mode}
      onValueChange={value => {
        if (value === 'guided' || value === 'flat') setMode(value);
      }}
    >
      {GUIDE_MODES.map(({ value, label, hint, icon: Icon }) => (
        <Tooltip key={value}>
          <TooltipTrigger asChild>
            <ToggleGroupItem value={value} data-testid={`guide-mode-${value}`}>
              <Icon aria-hidden='true' />
              {t(label)}
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent>{t(hint)}</TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}

function DiffViewControl() {
  const { t } = useLocalization();
  const { config, updateConfig } = useConfiguration();
  const items = [
    { value: 'split', label: 'Split view', hint: 'Side-by-side view', icon: Columns2 },
    { value: 'unified', label: 'Unified view', hint: 'Unified view', icon: AlignJustify },
  ] as const;
  return (
    <ToggleGroup
      type='single'
      value={config.diffView}
      onValueChange={value => {
        if (value === 'split' || value === 'unified') updateConfig({ diffView: value });
      }}
    >
      {items.map(({ value, label, hint, icon: Icon }) => (
        <Tooltip key={value}>
          <TooltipTrigger asChild>
            <ToggleGroupItem value={value} data-testid={`view-mode-${value}`} aria-label={t(label)}>
              <Icon aria-hidden='true' />
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent>{t(hint)}</TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}

function FinishReviewButton({ onFinishReview }: { onFinishReview: () => void }) {
  const { t } = useLocalization();
  const { outputPathInfo } = useOutputPath();
  const source = useReviewSource();
  const writable = outputPathInfo.outputPathWritable;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* A disabled button gets no pointer events; the span keeps the reason reachable. */}
        <span className='inline-flex'>
          <Button
            data-testid='finish-review-btn'
            data-hint-action='finish-review'
            onClick={() => onFinishReview()}
            disabled={!writable || source.type === 'loading'}
          >
            {t('Finish Review')}
          </Button>
        </span>
      </TooltipTrigger>
      {!writable && <TooltipContent>{t('Output path is not writable.')}</TooltipContent>}
    </Tooltip>
  );
}

/**
 * Unified toolbar content: the review title, view controls and Finish Review. The layout
 * supplies the bar itself (height, drag region and window-control insets).
 */
export default function Toolbar({ onFinishReview }: ToolbarProps = {}) {
  const { config, updateConfig } = useConfiguration();
  const source = useReviewSource();
  const { allCollapsed, setAllCollapsed } = useCommentDisclosure();

  return (
    <div className='flex h-full min-w-0 flex-1 items-center gap-3' data-testid='toolbar'>
      <ReviewTitle />
      <div className='flex shrink-0 items-center gap-3'>
        <GuideModeControl />
        <DiffViewControl />
        <ToolbarGroup>
          {source.type === 'git' && (
            <ToolbarToggle
              label='Show New Files'
              hint='Show new files not yet in git'
              icon={FilePlus2}
              pressed={config.showUntracked}
              onToggle={() => updateConfig({ showUntracked: !config.showUntracked })}
              testId='toggle-untracked-btn'
            />
          )}
          <ToolbarToggle
            label='Wrap Lines'
            hint='Wrap long lines'
            icon={WrapText}
            pressed={config.wordWrap}
            onToggle={() => updateConfig({ wordWrap: !config.wordWrap })}
            testId='toggle-word-wrap-btn'
          />
          <ToolbarToggle
            label='Collapse Comments'
            hint='Collapse all comments'
            icon={MessageSquare}
            pressed={allCollapsed}
            onToggle={() => setAllCollapsed(!allCollapsed)}
            testId={allCollapsed ? 'expand-all-comments-btn' : 'collapse-all-comments-btn'}
          />
          <ReviewShortcutToggle />
          <AppearanceMenu />
        </ToolbarGroup>
        {onFinishReview && <FinishReviewButton onFinishReview={onFinishReview} />}
      </div>
    </div>
  );
}
