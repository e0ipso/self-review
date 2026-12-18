import { useLocalization, type MessageKey } from '../localization/LocalizationContext';
import React from 'react';
import { useConfiguration, useOutputPath } from '../context/ConfigContext';
import { useReviewSource } from '../context/ReviewContext';
import { useGuide } from '../context/GuideContext';
import { useCommentDisclosure } from '../context/ReviewDisplayContext';
import { useReviewShortcutPolicy } from '../context/ReviewShortcutContext';
import { useReviewTitle } from '../hooks/useReviewTitle';
import { useGuideChecks } from '../hooks/useGuideChecks';
import { useComposerShown } from '../context/useReviewDrafts';
import { useDialogOpen } from '../context/DialogPresenceContext';
import { Button } from './ui/button';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import {
  AlignJustify,
  ChevronsRight,
  Columns2,
  FilePlus2,
  List,
  ListChecks,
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

interface ToolbarMode {
  id: 'guide-mode' | 'view-mode';
  value: string;
  options: readonly { value: string; label: MessageKey; hint: MessageKey; icon: LucideIcon }[];
  onValueChange: (value: string) => void;
}

/**
 * A glass capsule group of toolbar buttons. It styles each button in it as a round capsule, its
 * own and those of shared controls (the shortcut toggle, the appearance menu): `label` glyphs,
 * the capsule hover and pressed fills, and the lens with a 3:1 boundary on a toggled button.
 * Its 24 px buttons and 2 px padding make it as tall as the segmented controls beside it.
 */
const GLASS_GROUP = [
  'flex items-center gap-1 rounded-full bg-glass-control p-0.5',
  '[&>button]:size-6 [&>button]:rounded-full [&>button]:bg-transparent [&>button]:text-label',
  '[&>button:not([aria-pressed=true],[aria-expanded=true]):hover]:bg-glass-control-hover',
  '[&>button:active]:bg-glass-control-pressed [&>button[aria-expanded=true]]:bg-glass-control-pressed',
  '[&>button[aria-pressed=true]]:border [&>button[aria-pressed=true]]:border-control-border [&>button[aria-pressed=true]]:bg-glass-lens',
].join(' ');

/** A toolbar toggle in a glass group: one fixed label, its state shown as the lens. */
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

function ToolbarModeControl({ id, value, options, onValueChange }: ToolbarMode) {
  const { t } = useLocalization();
  const showLabels = id === 'guide-mode';
  return (
    <ToggleGroup appearance='glass' value={value} onValueChange={onValueChange}>
      {options.map(({ value, label, hint, icon: Icon }) => (
        <Tooltip key={value}>
          <TooltipTrigger asChild>
            <ToggleGroupItem
              value={value}
              data-testid={`${id}-${value}`}
              aria-label={showLabels ? undefined : t(label)}
            >
              <Icon aria-hidden='true' />
              {showLabels && t(label)}
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent>{t(hint)}</TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}

function ToolbarOverflow({ modes, actions }: { modes: ToolbarMode[]; actions: ToolbarAction[] }) {
  const { t } = useLocalization();
  const shortcuts = useReviewShortcutPolicy();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant='glass'
            size='icon'
            aria-label={t('More review controls')}
            title={t('More review controls')}
            className='aria-expanded:bg-glass-control-pressed'
          />
        }
      >
        <ChevronsRight aria-hidden='true' className='rtl:rotate-180' />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        {modes.map(({ id, value, options, onValueChange }) => (
          <React.Fragment key={id}>
            <DropdownMenuRadioGroup value={value} onValueChange={onValueChange}>
              {options.map(({ value, label }) => (
                <DropdownMenuRadioItem key={value} value={value} closeOnClick>
                  {t(label)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
          </React.Fragment>
        ))}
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

/**
 * The guide's ticked and total checks; opens the Journey sheet on its checks.
 * Shown in Guided mode while the guide has checks.
 */
function GuideChecksButton() {
  const { t } = useLocalization();
  const { mode, journeyTab, setJourneyTab, journeySheetId } = useGuide();
  const { checks, checked } = useGuideChecks();
  if (mode !== 'guided' || checks.length === 0) return null;
  const open = journeyTab === 'checks';
  const label = t('Review checks: {count} of {total} complete', {
    count: checked,
    total: checks.length,
  });
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant='glass'
          data-testid='guide-checks-button'
          aria-label={label}
          aria-expanded={open}
          aria-controls={journeySheetId}
          onClick={() => setJourneyTab(open ? null : 'checks')}
          className='shrink-0 px-2.5 tabular-nums aria-expanded:bg-glass-control-pressed'
        >
          <ListChecks aria-hidden='true' />
          {checked}/{checks.length}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t('Review checks')}</TooltipContent>
    </Tooltip>
  );
}

function FinishReviewButton({ onFinishReview }: { onFinishReview: () => void }) {
  const { t } = useLocalization();
  const { outputPathInfo } = useOutputPath();
  const source = useReviewSource();
  const writable = outputPathInfo.outputPathWritable;
  // One tinted action per view: an open composer or dialog owns it.
  const composerShown = useComposerShown();
  const dialogOpen = useDialogOpen();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* A disabled button gets no pointer events; the span keeps the reason reachable. */}
        <span className='inline-flex shrink-0'>
          <Button
            variant={composerShown || dialogOpen ? 'glass' : 'prominent'}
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
  const { guide, mode, setMode } = useGuide();
  const source = useReviewSource();
  const { allCollapsed, setAllCollapsed } = useCommentDisclosure();
  const modes: ToolbarMode[] = [
    {
      id: 'view-mode',
      value: config.diffView,
      options: DIFF_VIEWS,
      onValueChange: value => {
        if (value === 'split' || value === 'unified') updateConfig({ diffView: value });
      },
    },
  ];
  if (guide) {
    modes.unshift({
      id: 'guide-mode',
      value: mode,
      options: GUIDE_MODES,
      onValueChange: value => {
        if (value === 'guided' || value === 'flat') setMode(value);
      },
    });
  }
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
      <GuideChecksButton />
      <div className='hidden shrink-0 items-center gap-3 @[36rem]/review-toolbar:flex'>
        {modes.map(mode => (
          <ToolbarModeControl key={mode.id} {...mode} />
        ))}
        <div className={GLASS_GROUP}>
          {actions.map(action => (
            <ToolbarToggle key={action.label} {...action} />
          ))}
          <ReviewShortcutToggle />
          <AppearanceMenu />
        </div>
      </div>
      <div className='shrink-0 @[36rem]/review-toolbar:hidden'>
        <ToolbarOverflow modes={modes} actions={actions} />
      </div>
      {onFinishReview && <FinishReviewButton onFinishReview={onFinishReview} />}
    </div>
  );
}
