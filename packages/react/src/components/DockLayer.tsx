import React, { useRef, type ReactNode } from 'react';
import { useScrollerBottomInset } from '../hooks/useScrollerBottomInset';

export interface DockLayerProps {
  /** Whether a sheet is open: the scrim dims the diff. */
  open: boolean;
  /** Close the open sheet: the scrim was clicked. */
  onDismiss: () => void;
  /** The dock's sheets, placed above the bar. */
  sheets: ReactNode;
  /** The bar. */
  children: ReactNode;
  'data-testid': string;
}

/**
 * The row of a floating Liquid Glass dock at the bottom center of the diff,
 * above the status strip (`--sr-content-inset-bottom`), with its sheets above
 * the bar and a scrim under them. Render it as the last child of the diff,
 * after the content it floats over.
 */
export function DockLayer({
  open,
  onDismiss,
  sheets,
  children,
  'data-testid': testId,
}: DockLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  useScrollerBottomInset(layerRef);
  return (
    <div
      ref={layerRef}
      className='@container/dock pointer-events-none sticky bottom-(--sr-content-inset-bottom) z-30 mt-auto flex justify-center px-3 pt-4 pb-4.5'
      data-dock-layer=''
      data-testid={testId}
    >
      <div
        aria-hidden='true'
        className='dock-scrim absolute inset-x-0 bottom-0'
        data-open={open}
        onClick={onDismiss}
      />
      <div className='relative flex w-full max-w-160 justify-center'>
        {sheets}
        {children}
      </div>
    </div>
  );
}

/** Places a sheet over the dock bar, as wide as the bar's row. */
export const DOCK_SHEET_PLACEMENT =
  'pointer-events-auto absolute inset-x-0.75 bottom-[calc(100%+0.5625rem)]';
