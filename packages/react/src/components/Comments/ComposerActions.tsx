import React from 'react';
import { useLocalization } from '../../localization/LocalizationContext';
import { primaryModifierLabel } from '../../utils/platform';
import { Button } from '../ui/button';

interface ComposerAction {
  label: string;
  onClick: () => void;
  testId: string;
  hintAction?: string;
}

export interface ComposerActionsProps {
  /** Focus target for Esc from the editor; tests and hints address the bar by this id. */
  testId: string;
  actionsRef: React.Ref<HTMLDivElement>;
  /** Controls before the Esc hint, such as category, suggestion and attach buttons. */
  children?: React.ReactNode;
  cancel: ComposerAction;
  submit: ComposerAction & { disabled: boolean };
}

/** The footer every comment and reply composer shares: tools, Esc hint, Cancel and submit. */
export function ComposerActions({
  testId,
  actionsRef,
  children,
  cancel,
  submit,
}: ComposerActionsProps) {
  const { t } = useLocalization();
  return (
    <div
      className='flex items-center justify-between px-3 py-2 bg-muted/10 outline-none'
      data-testid={testId}
      tabIndex={-1}
      ref={actionsRef}
    >
      <div className='flex items-center gap-2'>{children}</div>

      <div className='flex items-center gap-1.5'>
        <span className='text-[10px] text-muted-foreground me-0.5'>{t('Esc to unfocus')}</span>
        <Button
          data-testid={cancel.testId}
          data-hint-action={cancel.hintAction}
          variant='ghost'
          size='sm'
          onClick={cancel.onClick}
          className='h-7 text-xs'
        >
          {cancel.label}
        </Button>
        <Button
          data-testid={submit.testId}
          data-hint-action={submit.hintAction}
          size='sm'
          onClick={submit.onClick}
          disabled={submit.disabled}
          className='h-7 text-xs gap-1.5'
        >
          {submit.label}
          <kbd className='pointer-events-none inline-flex items-center rounded border border-current/20 px-1 font-mono text-[10px] font-medium opacity-60'>
            {primaryModifierLabel()}
            {'↵'}
          </kbd>
        </Button>
      </div>
    </div>
  );
}
