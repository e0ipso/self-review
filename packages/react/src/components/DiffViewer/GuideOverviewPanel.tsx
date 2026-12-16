import React, { useId, useState } from 'react';
import { useGuide } from '../../context/GuideContext';
import GuideOverviewContent from './GuideOverviewContent';

/**
 * The walkthrough's opening panel above the first chapter in Guided mode.
 * It shows for every guide with at least one visible stop, with or without
 * authored prose. The reviewer can fold it to its heading row for the rest
 * of the session; the same content opens from the status bar's Guide button.
 */
export default function GuideOverviewPanel() {
  const { guide, mode } = useGuide();
  const headingId = useId();
  // Session state only, like the Guided/Flat mode.
  const [collapsed, setCollapsed] = useState(false);

  if (mode !== 'guided' || !guide || (guide.groups.length === 0 && !guide.overview)) return null;

  return (
    <section
      aria-labelledby={headingId}
      className='border-b border-separator bg-window/40'
      data-testid='guide-overview'
    >
      <div className={`mx-auto max-w-4xl px-6 ${collapsed ? 'py-3' : 'pb-6 pt-5'}`}>
        <GuideOverviewContent
          variant='panel'
          headingId={headingId}
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed(value => !value)}
        />
      </div>
    </section>
  );
}
