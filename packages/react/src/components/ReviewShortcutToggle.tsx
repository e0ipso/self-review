import React from 'react';
import { Keyboard, KeyboardOff } from 'lucide-react';
import { useReviewShortcutPolicy } from '../context/ReviewShortcutContext';
import { useLocalization } from '../localization/LocalizationContext';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

/** Turns single-key shortcuts on and off. Hosts with custom chrome can place it outside Toolbar. */
export function ReviewShortcutToggle() {
  const policy = useReviewShortcutPolicy();
  const { t } = useLocalization();
  if (!policy) return null;
  const Icon = policy.characterShortcuts ? Keyboard : KeyboardOff;
  const label = t('Keyboard shortcuts ({keys})', { keys: 'f, g, j, k' });
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          data-hint-action='toggle-character-shortcuts'
          aria-label={label}
          aria-pressed={policy.characterShortcuts}
          onClick={() => policy.setCharacterShortcuts(!policy.characterShortcuts)}
          className='text-label-secondary hover:text-label aria-pressed:bg-control-active aria-pressed:text-label'
        >
          <Icon aria-hidden='true' />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
