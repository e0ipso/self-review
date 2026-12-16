import { useLocalization } from '../localization/LocalizationContext';
import React from 'react';
import { Layers } from 'lucide-react';
import { getGuideAccent } from '../utils/guide-accents';

export interface GuideStationProps {
  /** Zero-based position among the visible stops; the marker shows it plus one. */
  position: number;
  /** Payload index that selects the stop's color. */
  accentIndex: number;
  /** True for the trailing group of files the guide did not place. */
  implicit: boolean;
  /** True when every file in the group has been marked viewed. */
  complete?: boolean;
  /**
   * Background class matching the surface the station sits on, so the
   * marker masks the route line behind it. Ignored when complete (the
   * station fills solid).
   */
  surfaceClassName?: string;
  /** Extra classes (positioning, z-index). */
  className?: string;
}

/**
 * Stop marker for the guided walkthrough: a ring in the stop's color with
 * its number. A finished stop fills solid and keeps its number, so the
 * numbering never changes during a review. The group of files the guide did
 * not place shows a layers glyph instead of a number.
 *
 * Decorative: every surface that shows it also names the stop and its count.
 */
export function GuideStation({
  position,
  accentIndex,
  implicit,
  complete = false,
  surfaceClassName = 'bg-content',
  className = '',
}: GuideStationProps) {
  const { number } = useLocalization();
  const accent = getGuideAccent(accentIndex, implicit);
  const fill = complete
    ? implicit
      ? 'bg-label-tertiary text-content'
      : `${accent.dot} text-guide-foreground`
    : `${surfaceClassName} ${accent.text}`;

  return (
    <span
      className={`flex size-5.5 shrink-0 items-center justify-center rounded-full text-caption font-semibold tabular-nums ring-2 ${accent.ring} ${fill} ${className}`}
      aria-hidden='true'
    >
      {implicit ? <Layers className='h-3 w-3' /> : number(position + 1)}
    </span>
  );
}
