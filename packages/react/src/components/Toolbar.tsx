import { useLocalization, type MessageKey } from '../localization/LocalizationContext';
import React from 'react';
import { useConfiguration, useOutputPath } from '../context/ConfigContext';
import { useReviewSource } from '../context/ReviewContext';
import { useGuide } from '../context/GuideContext';
import { useCommentDisclosure } from '../context/ReviewDisplayContext';
import { useReviewShortcutPolicy } from '../context/ReviewShortcutContext';
import { useReviewTitle } from '../hooks/useReviewTitle';
import { Button } from './ui/button';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import {
  AlignJustify,
  ChevronsRight,
  Columns2,
  FilePlus2,
  List,
  MessageSquare,
  Route,
  WrapText,
  type LucideIcon,
} from 'lucide-react';
import { ReviewShortcutToggle } from './ReviewShortcutToggle';
import { AppearanceMenu, AppearanceMenuItems } from './AppearanceMenu';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

export interface ToolbarProps {
  /** Callback when "Finish Review" is clicked. If not provided, the button is hidden. */
  onFinishReview?: () => void;
}

/** The review source as the window title and subtitle. */
function ReviewTitle() {
  const { title, subtitle } = useReviewTitle();
  return (
    <div className='flex min-w-0 flex-1 flex-col justify-center' data-testid='review-title'>
      <span className='truncate text-headline text-label' title={title}>
        {title}
      </span>
      {subtitle && (
        <span className='truncate text-caption text-label-secondary' title={subtitle}>
          {subtitle}
        </span>
      )}
    </div>
  );
}

interface ToolbarAction {
  label: MessageKey;
  hint: MessageKey;
  icon: LucideIcon;
  pressed: boolean;
  onToggle: () => void;
  testId: string;
}

/** A borderless toolbar toggle: one fixed label, its state shown as a pressed bezel. */
function ToolbarToggle({ label, hint, icon: Icon, pressed, onToggle, testId }: ToolbarAction) {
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

const GUIDE_MODES = [
  { value: 'guided', label: 'Guided', hint: 'Group files by the review walkthrough', icon: Route },
  { value: 'flat', label: 'Flat', hint: 'Flat file list (diff order)', icon: List },
] as const;

const DIFF_VIEWS = [
  { value: 'split', label: 'Split view', hint: 'Side-by-side view', icon: Columns2 },
  { value: 'unified', label: 'Unified view', hint: 'Unified view', icon: AlignJustify },
] as const;

function GuideModeControl() {
  const { t } = useLocalization();
  const { guide, mode, setMode } = useGuide();
  if (!guide) return null;
  return (
    <ToggleGroup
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
  return (
    <ToggleGroup
      value={config.diffView}
      onValueChange={value => {
        if (value === 'split' || value === 'unified') updateConfig({ diffView: value });
      }}
    >
      {DIFF_VIEWS.map(({ value, label, hint, icon: Icon }) => (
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

function ToolbarOverflow({ actions }: { actions: ToolbarAction[] }) {
  const { t } = useLocalization();
  const { guide, mode, setMode } = useGuide();
  const { config, updateConfig } = useConfiguration();
  const shortcuts = useReviewShortcutPolicy();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant='ghost'
            size='icon'
            aria-label={t('More review controls')}
            title={t('More review controls')}
            className='text-label-secondary hover:text-label'
          />
        }
      >
        <ChevronsRight aria-hidden='true' className='rtl:rotate-180' />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        {guide && (
          <>
            <DropdownMenuRadioGroup
              value={mode}
              onValueChange={value => {
                if (value === 'guided' || value === 'flat') setMode(value);
              }}
            >
              {GUIDE_MODES.map(({ value, label }) => (
                <DropdownMenuRadioItem key={value} value={value} closeOnClick>
                  {t(label)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuRadioGroup
          value={config.diffView}
          onValueChange={value => {
            if (value === 'split' || value === 'unified') updateConfig({ diffView: value });
          }}
        >
          {DIFF_VIEWS.map(({ value, label }) => (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick>
              {t(label)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        {actions.map(({ label, pressed, onToggle }) => (
          <DropdownMenuCheckboxItem
            key={label}
            checked={pressed}
            onCheckedChange={onToggle}
            closeOnClick
          >
            {t(label)}
          </DropdownMenuCheckboxItem>
        ))}
        {shortcuts && (
          <DropdownMenuCheckboxItem
            checked={shortcuts.characterShortcuts}
            onCheckedChange={shortcuts.setCharacterShortcuts}
            data-hint-action='toggle-character-shortcuts'
            closeOnClick
          >
            {t('Keyboard shortcuts ({keys})', { keys: 'f, g, j, k' })}
          </DropdownMenuCheckboxItem>
        )}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>{t('Appearance')}</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <AppearanceMenuItems />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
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
        <span className='inline-flex shrink-0'>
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
  const actions: ToolbarAction[] = [
    {
      label: 'Wrap Lines',
      hint: 'Wrap long lines',
      icon: WrapText,
      pressed: config.wordWrap,
      onToggle: () => updateConfig({ wordWrap: !config.wordWrap }),
      testId: 'toggle-word-wrap-btn',
    },
    {
      label: 'Collapse Comments',
      hint: 'Collapse all comments',
      icon: MessageSquare,
      pressed: allCollapsed,
      onToggle: () => setAllCollapsed(!allCollapsed),
      testId: allCollapsed ? 'expand-all-comments-btn' : 'collapse-all-comments-btn',
    },
  ];
  if (source.type === 'git') {
    actions.unshift({
      label: 'Show New Files',
      hint: 'Show new files not yet in git',
      icon: FilePlus2,
      pressed: config.showUntracked,
      onToggle: () => updateConfig({ showUntracked: !config.showUntracked }),
      testId: 'toggle-untracked-btn',
    });
  }

  return (
    <div
      className='@container/review-toolbar flex h-full min-w-0 flex-1 items-center gap-3'
      data-testid='toolbar'
    >
      <ReviewTitle />
      <div className='hidden shrink-0 items-center gap-3 @[36rem]/review-toolbar:flex'>
        <GuideModeControl />
        <DiffViewControl />
        <div className='flex items-center gap-1'>
          {actions.map(action => (
            <ToolbarToggle key={action.label} {...action} />
          ))}
          <ReviewShortcutToggle />
          <AppearanceMenu />
        </div>
      </div>
      <div className='shrink-0 @[36rem]/review-toolbar:hidden'>
        <ToolbarOverflow actions={actions} />
      </div>
      {onFinishReview && <FinishReviewButton onFinishReview={onFinishReview} />}
    </div>
  );
}
