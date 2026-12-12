import React from 'react';
import { Monitor, Moon, Sun, SunMoon } from 'lucide-react';
import { useAppearance } from '../context/ConfigContext';
import { useLocalization } from '../localization/LocalizationContext';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

type Theme = 'light' | 'dark' | 'system';
const THEMES = [
  { value: 'light', label: 'Light theme', icon: Sun },
  { value: 'dark', label: 'Dark theme', icon: Moon },
  { value: 'system', label: 'System theme', icon: Monitor },
] as const;

/** Light, Dark or System, from a toolbar pop-up; desktop hosts also offer it in the View menu. */
export function AppearanceMenu() {
  const { t } = useLocalization();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant='ghost'
            size='icon'
            aria-label={t('Appearance')}
            data-testid='appearance-menu-btn'
            className='text-label-secondary hover:text-label'
          />
        }
      >
        <SunMoon aria-hidden='true' />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='min-w-36'>
        <AppearanceMenuItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppearanceMenuItems() {
  const { t } = useLocalization();
  const { theme, updateConfig } = useAppearance();
  return (
    <DropdownMenuRadioGroup
      value={theme}
      onValueChange={value => updateConfig({ theme: value as Theme })}
    >
      {THEMES.map(({ value, label, icon: Icon }) => (
        <DropdownMenuRadioItem
          key={value}
          value={value}
          data-testid={`theme-option-${value}`}
          className='gap-2'
        >
          <Icon aria-hidden='true' className='size-3.5' />
          {t(label)}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}
