import * as React from 'react';
import { GripVertical } from 'lucide-react';
import { Panel, Group, Separator } from 'react-resizable-panels';
import { cn } from '../../lib/utils';

const ResizablePanelGroup = ({ className, ...props }: React.ComponentProps<typeof Group>) => (
  <Group className={cn('flex h-full w-full', className)} {...props} />
);

const ResizablePanel = Panel;

const ResizableHandle = ({
  withHandle,
  className,
  ...props
}: React.ComponentProps<typeof Separator> & {
  withHandle?: boolean;
}) => (
  <Separator
    className={cn(
      'focus-ring relative flex w-px items-center justify-center bg-separator after:absolute after:inset-y-0 after:-start-1 after:-end-1 after:content-[""] [&[data-separator=active]]:bg-tint [&[data-separator=hover]]:bg-label-tertiary/60',
      className
    )}
    {...props}
  >
    {withHandle && (
      <div className='z-10 flex h-4 w-3.5 items-center justify-center rounded-sm border border-separator bg-control'>
        <GripVertical className='h-2.5 w-2.5' />
      </div>
    )}
  </Separator>
);

export { ResizablePanelGroup, ResizablePanel, ResizableHandle };
