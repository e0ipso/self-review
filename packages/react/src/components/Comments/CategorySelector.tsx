import React from 'react';
import { useCategories } from '../../context/ConfigContext';
import { useLocalization } from '../../localization/LocalizationContext';
import { getUsableCategories } from '../../utils/category-utils';
import { Button } from '../ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '../ui/tooltip';

export interface CategorySelectorProps {
  value: string;
  onChange: (category: string) => void;
}

export default function CategorySelector({ value, onChange }: CategorySelectorProps) {
  const { t } = useLocalization();
  const categories = useCategories();
  const usableCategories = getUsableCategories(categories);

  if (usableCategories.length === 0) {
    return null;
  }

  return (
    <div
      role='group'
      aria-label={t('Comment category')}
      data-testid='category-selector'
      className='flex items-center gap-1'
    >
      {usableCategories.map(cat => {
        const isActive = value === cat.name;
        return (
          <Tooltip key={cat.name}>
            <TooltipTrigger asChild>
              <Button
                type='button'
                variant='ghost'
                size='sm'
                data-testid={`category-option-${cat.name}`}
                data-hint-action='select-category'
                aria-pressed={isActive}
                onClick={() => {
                  if (!isActive) onChange(cat.name);
                }}
                className='h-7 px-2 text-xs gap-1.5'
                style={
                  isActive
                    ? {
                        // Category colors come from config, so the text keeps the theme color.
                        backgroundColor: `${cat.color}20`,
                        borderColor: cat.color,
                        borderWidth: '1px',
                      }
                    : undefined
                }
              >
                <span
                  className='h-2 w-2 rounded-full flex-shrink-0'
                  style={{ backgroundColor: cat.color }}
                />
                {cat.name}
              </Button>
            </TooltipTrigger>
            <TooltipContent side='bottom'>{cat.description}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
