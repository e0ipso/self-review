import React, { type ReactNode } from 'react';
import { useLocalization, type MessageKey } from '../../localization/LocalizationContext';
import { useLineCommentNavigation } from './useLineCommentNavigation';
import { rawScrollWidthProperty, useRawHorizontalScroll } from './useRawHorizontalScroll';
import type { DiffFile } from '@self-review/types';

const scrollLabels = {
  unified: 'Scroll long lines horizontally',
  old: 'Scroll old lines horizontally',
  new: 'Scroll new lines horizontally',
} satisfies Record<string, MessageKey>;

interface RawDiffViewportProps {
  layout: 'unified' | 'split';
  hunks: DiffFile['hunks'];
  wordWrap: boolean;
  children: ReactNode;
}

export function RawDiffViewport({ layout, hunks, wordWrap, children }: RawDiffViewportProps) {
  const { t } = useLocalization();
  const navigation = useLineCommentNavigation();
  useRawHorizontalScroll(navigation.ref, hunks, wordWrap);
  const panes = layout === 'unified' ? (['unified'] as const) : (['old', 'new'] as const);

  return (
    <div className={`${layout}-view`} {...navigation}>
      {children}
      {!wordWrap && (
        // The rails stick to the bottom of the visible diff, above the status strip.
        <div className='sticky bottom-(--sr-content-inset-bottom) z-[1] flex bg-content'>
          {panes.map(pane => (
            <div key={pane} className='min-w-0 flex-1'>
              <div
                dir='ltr'
                role='region'
                aria-label={t(scrollLabels[pane])}
                aria-hidden='true'
                tabIndex={-1}
                data-raw-scrollbar={pane}
                className={`focus-ring overflow-x-auto ${pane === 'unified' ? 'ms-24' : 'ms-14'}`}
              >
                <div className='h-px' style={{ width: `var(${rawScrollWidthProperty(pane)})` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
