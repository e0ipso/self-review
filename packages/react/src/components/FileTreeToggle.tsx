import React from 'react';
import { PanelLeft } from 'lucide-react';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { useLocalization } from '../localization/LocalizationContext';

export interface FileTreeToggleProps {
  /** True while the file tree panel is collapsed to zero width. */
  collapsed: boolean;
  /** DOM id of the panel this control shows and hides. */
  controls: string;
  onToggle: () => void;
}

/**
 * Shows and hides the sidebar. It stays at the window's leading edge, beside the window
 * controls, in both states, and carries `aria-expanded`/`aria-controls` because the panel
 * it operates on is a sibling rather than its own child.
 */
export default function FileTreeToggle({ collapsed, controls, onToggle }: FileTreeToggleProps) {
  const { t } = useLocalization();
  const label = t(collapsed ? 'Show file tree' : 'Hide file tree');

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className='text-label-secondary hover:text-label'
          data-testid='file-tree-toggle'
          data-review-navigation=''
          aria-expanded={!collapsed}
          aria-controls={controls}
          aria-label={label}
          onClick={onToggle}
        >
          <PanelLeft aria-hidden='true' />
        </Button>
      </TooltipTrigger>
      <TooltipContent side='bottom'>{label}</TooltipContent>
    </Tooltip>
  );
}
