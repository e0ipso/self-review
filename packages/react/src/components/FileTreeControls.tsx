import React from 'react';
import { useLocalization } from '../localization/LocalizationContext';
import { useDiffReview } from '../context/ReviewContext';
import { useReviewExpansion } from '../context/ReviewDisplayContext';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react';

/** Bulk expand and collapse for the file list. View options live in the toolbar. */
export default function FileTreeControls() {
  const { t } = useLocalization();
  const { diffFiles } = useDiffReview();
  const { expanded, setAllExpanded } = useReviewExpansion();
  const paths = diffFiles.map(file => file.newPath || file.oldPath);
  const allExpanded = paths.length > 0 && paths.every(path => expanded.get(path));
  const label = t(allExpanded ? 'Collapse all files' : 'Expand all files');
  return (
    <div className='flex items-center gap-1'>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant='ghost'
            size='icon-sm'
            data-testid={allExpanded ? 'collapse-all-btn' : 'expand-all-btn'}
            onClick={() => setAllExpanded(!allExpanded, paths)}
            aria-label={label}
            className='text-label-secondary hover:text-label'
          >
            {allExpanded ? (
              <ChevronsDownUp aria-hidden='true' />
            ) : (
              <ChevronsUpDown aria-hidden='true' />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </div>
  );
}
