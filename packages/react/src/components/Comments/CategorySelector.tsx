import React from 'react';
import { useCategories } from '../../context/ConfigContext';
import { useSurfaceTestId } from '../../context/CommentSurfaceContext';
import { useLocalization } from '../../localization/LocalizationContext';
import { getUsableCategories } from '../../utils/category-utils';
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group';
import { Tooltip, TooltipTrigger, TooltipContent } from '../ui/tooltip';

export interface CategorySelectorProps {
  value: string;
  onChange: (category: string) => void;
}

export default function CategorySelector({ value, onChange }: CategorySelectorProps) {
  const { t } = useLocalization();
  const categories = useCategories();
  const testId = useSurfaceTestId();
  const usableCategories = getUsableCategories(categories);

  if (usableCategories.length === 0) {
    return null;
  }

  return (
    <ToggleGroup
      size='sm'
      appearance='glass'
      value={value}
      onValueChange={next => {
        if (next && next !== value) onChange(next);
      }}
      aria-label={t('Comment category')}
      data-testid={testId('category-selector')}
      className='flex-wrap'
    >
      {usableCategories.map(cat => (
        <Tooltip key={cat.name}>
          <TooltipTrigger asChild>
            <ToggleGroupItem
              value={cat.name}
              data-testid={testId(`category-option-${cat.name}`)}
              data-hint-action='select-category'
            >
              <span
                aria-hidden='true'
                className='size-2 shrink-0 rounded-full'
                // Category colors come from config; the label keeps the theme color.
                style={{ backgroundColor: cat.color }}
              />
              {cat.name}
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent side='bottom'>{cat.description}</TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}
