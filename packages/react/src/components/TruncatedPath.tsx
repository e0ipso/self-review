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
  /** Classes for the directory part, which truncates before the file name. */
  directoryClassName?: string;
}

/** Forwards its ref and props so tooltip and popover triggers can render through it. */
const TruncatedPath = React.forwardRef<HTMLSpanElement, TruncatedPathProps>(
  ({ path, className, directoryClassName, ...props }, ref) => {
    const { dir, fileName } = splitPath(path);
    return (
      <span
        ref={ref}
        {...props}
        className={cn('flex-1 min-w-0 flex font-mono text-xs leading-tight', className)}
      >
        {dir && (
          <span className={cn('truncate text-label-secondary', directoryClassName)}>{dir}</span>
        )}
        <span className='truncate flex-shrink-0 max-w-full'>{fileName}</span>
      </span>
    );
  }
);
TruncatedPath.displayName = 'TruncatedPath';

/** True when any part of a rendered `TruncatedPath` is cut off by an ellipsis. */
export function isPathTruncated(element: HTMLElement | null): boolean {
  if (!element) return false;
  return Array.from(element.children).some(part => part.scrollWidth > part.clientWidth);
}

export default TruncatedPath;
