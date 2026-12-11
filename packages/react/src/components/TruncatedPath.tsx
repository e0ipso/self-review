import React from 'react';
import { cn } from '../lib/utils';

function splitPath(fullPath: string) {
  const lastSlash = fullPath.lastIndexOf('/');
  if (lastSlash === -1) return { dir: '', fileName: fullPath };
  return {
    dir: fullPath.slice(0, lastSlash + 1),
    fileName: fullPath.slice(lastSlash + 1),
  };
}

interface TruncatedPathProps extends React.HTMLAttributes<HTMLSpanElement> {
  path: string;
}

/** Forwards its ref and props so tooltip and popover triggers can render through it. */
const TruncatedPath = React.forwardRef<HTMLSpanElement, TruncatedPathProps>(
  ({ path, className, ...props }, ref) => {
    const { dir, fileName } = splitPath(path);
    return (
      <span
        ref={ref}
        {...props}
        className={cn('flex-1 min-w-0 flex font-mono text-xs leading-tight', className)}
      >
        {dir && <span className='truncate text-muted-foreground'>{dir}</span>}
        <span className='truncate flex-shrink-0 max-w-full'>{fileName}</span>
      </span>
    );
  }
);
TruncatedPath.displayName = 'TruncatedPath';

export default TruncatedPath;
