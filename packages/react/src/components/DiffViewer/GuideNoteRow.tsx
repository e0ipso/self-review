import React, { useId, useRef } from 'react';
import { BookOpen } from 'lucide-react';
import { useLocalization } from '../../localization/LocalizationContext';
import { useGuide } from '../../context/GuideContext';
import type { GuideChapterNote } from '../../../../core/src/guide-chapters';
import { Checkbox } from '../ui/checkbox';
import { useGuideNoteRevealFocus } from './guide-note-reveal';

/** The DOM id of a note's row. Note ids hold paths, so they are encoded to stay free of spaces. */
export function guideNoteDomId(noteId: string): string {
  return `guide-note-${encodeURIComponent(noteId)}`;
}

interface GuideNoteRowProps {
  note: GuideChapterNote;
  layout: 'unified' | 'split';
}

/**
 * A guide note between diff rows: a book icon in the line-number gutter, the
 * note, and its optional check. Note and check are untrusted plain text. The
 * check state lives in the guide context only, never in the review.
 */
export const GuideNoteRow = React.memo(function GuideNoteRow({ note, layout }: GuideNoteRowProps) {
  const { t } = useLocalization();
  const { checkedCheckIds, toggleCheck } = useGuide();
  const checkLabelId = useId();
  const rowRef = useRef<HTMLElement>(null);
  useGuideNoteRevealFocus(note.id, rowRef);
  const checked = checkedCheckIds.has(note.id);
  return (
    <aside
      ref={rowRef}
      id={guideNoteDomId(note.id)}
      aria-label={t('Guide note')}
      data-guide-note={note.id}
      className='flex border-y border-guide-note-separator bg-guide-note py-2.5 font-sans text-body text-label'
    >
      {/* Spans the gutters and the change marker column, so the prose starts with the code. */}
      <div className={`flex shrink-0 justify-end pe-2 ${layout === 'unified' ? 'w-24' : 'w-14'}`}>
        <BookOpen aria-hidden='true' className='mt-0.5 size-4 text-label-secondary' />
      </div>
      <div className='min-w-0 max-w-[72ch] flex-1 px-3'>
        {note.fallbackToTop && (
          <p className='text-caption text-label-secondary'>
            {t('Line {line} is not shown here', { line: note.line })}
          </p>
        )}
        <p className='whitespace-pre-line break-words'>{note.text}</p>
        {note.check && (
          <label className='mt-1.5 flex w-fit items-start gap-2 text-callout'>
            <Checkbox
              className='mt-0.5'
              checked={checked}
              onCheckedChange={() => toggleCheck(note.id)}
              aria-labelledby={checkLabelId}
            />
            <span
              id={checkLabelId}
              className={`break-words ${checked ? 'text-label-secondary' : 'text-label'}`}
            >
              {note.check}
            </span>
          </label>
        )}
      </div>
    </aside>
  );
});
