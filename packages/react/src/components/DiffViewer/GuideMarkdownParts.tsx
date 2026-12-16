import React, { createContext, useContext } from 'react';
import type { Components, ExtraProps } from 'react-markdown';
import { useLocalization } from '../../localization/LocalizationContext';
import { MarkdownCode } from './MarkdownCode';

/** Returns a jump for a path that names exactly one file on screen, or null. */
export type GuideFileReferenceResolver = (path: string) => (() => void) | null;

/** Set by the overview; inline code in its prose that names a file becomes a jump. */
export const GuideFileReferences = createContext<GuideFileReferenceResolver | null>(null);

const InsidePre = createContext(false);

function GuidePre({ node: _node, ...props }: React.HTMLAttributes<HTMLPreElement> & ExtraProps) {
  return (
    <InsidePre.Provider value={true}>
      <pre {...props} />
    </InsidePre.Provider>
  );
}

function GuideCode(props: React.HTMLAttributes<HTMLElement> & ExtraProps) {
  const { t } = useLocalization();
  const insidePre = useContext(InsidePre);
  const resolve = useContext(GuideFileReferences);
  const text = typeof props.children === 'string' ? props.children : null;
  const jump = !insidePre && !props.className && resolve && text ? resolve(text) : null;
  if (!jump || text === null) return <MarkdownCode {...props} />;
  return (
    <button
      type='button'
      className='guide-file-reference focus-ring'
      aria-label={t('Go to {path}', { path: text })}
      onClick={jump}
    >
      <code>{text}</code>
    </button>
  );
}

/** Authored headings rank below the overview's own heading in the document outline. */
function demotedHeading(level: 3 | 4 | 5 | 6) {
  const Tag = `h${level}` as const;
  function Heading({
    node: _node,
    ...props
  }: React.HTMLAttributes<HTMLHeadingElement> & ExtraProps) {
    return <Tag {...props} />;
  }
  Heading.displayName = `GuideHeading${level}`;
  return Heading;
}

export const GUIDE_OVERVIEW_PARTS: Components = {
  h1: demotedHeading(3),
  h2: demotedHeading(4),
  h3: demotedHeading(5),
  h4: demotedHeading(6),
  h5: demotedHeading(6),
  h6: demotedHeading(6),
  pre: GuidePre,
  code: GuideCode,
};
