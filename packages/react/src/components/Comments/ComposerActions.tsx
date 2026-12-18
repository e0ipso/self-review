import React from 'react';
import { useLocalization } from '../../localization/LocalizationContext';
import { modKeyLabel, usePlatform } from '../../context/PlatformContext';
import { useSurfaceTestId } from '../../context/CommentSurfaceContext';
import { Button } from '../ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';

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
  /** Controls before Cancel and submit, such as category, suggestion and attach buttons. */
  children?: React.ReactNode;
  cancel: ComposerAction;
  submit: ComposerAction & { disabled: boolean };
}

/**
 * The footer every comment and reply composer shares: tools, Cancel and the default button.
 * On the glass card the buttons are capsules; the default button is the one prominent action.
 */
export function ComposerActions({
  testId,
  actionsRef,
  children,
  cancel,
  submit,
}: ComposerActionsProps) {
  const { t } = useLocalization();
  const modKey = modKeyLabel(usePlatform());
  const scopeTestId = useSurfaceTestId();
  return (
    <div
      className='flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 outline-none'
      data-testid={scopeTestId(testId)}
      tabIndex={-1}
      ref={actionsRef}
    >
      <div className='flex flex-wrap items-center gap-1.5'>{children}</div>

      <div className='ms-auto flex items-center gap-1.5'>
        <Button
          data-testid={scopeTestId(cancel.testId)}
          data-hint-action={cancel.hintAction}
          variant='glass'
          size='sm'
          onClick={cancel.onClick}
        >
          {cancel.label}
        </Button>
        <Tooltip>
          {/* The wrapper keeps the hint reachable while the button is disabled. */}
          <TooltipTrigger asChild>
            <span className='inline-flex'>
              <Button
                data-testid={scopeTestId(submit.testId)}
                data-hint-action={submit.hintAction}
                variant='prominent'
                size='sm'
                onClick={submit.onClick}
                disabled={submit.disabled}
                aria-keyshortcuts='Control+Enter Meta+Enter'
              >
                {submit.label}
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side='bottom'>
            <kbd className='font-sans'>{`${modKey}↵`}</kbd>
            {' · '}
            {t('Esc to unfocus')}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
