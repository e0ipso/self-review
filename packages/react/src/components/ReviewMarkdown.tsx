import React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { localContentUrlTransform, rehypePassiveContent } from '../utils/passive-content';
import { remarkEmoji } from '../utils/remark-emoji';
import { ReviewedImage } from './ReviewedMedia/ReviewedImage';
import { ReviewedLink } from './ReviewedLink';
import { GUIDE_OVERVIEW_PARTS } from './DiffViewer/GuideMarkdownParts';

// Module-level, so a re-render never hands react-markdown new plugin or component identities.
const REMARK_PLUGINS = [remarkGfm, remarkEmoji];
const REHYPE_PLUGINS = [rehypePassiveContent];
const FEEDBACK_COMPONENTS: Components = { a: ReviewedLink, img: ReviewedImage };
const GUIDE_COMPONENTS: Components = { ...FEEDBACK_COMPONENTS, ...GUIDE_OVERVIEW_PARTS };

/**
 * Passive Markdown for comment, reply and guide bodies. Reviewed HTML stays filtered and
 * images go through the host's snapshot reader. `guide` renders fenced Mermaid blocks,
 * ranks authored headings below the overview heading, and turns file paths in inline code
 * into jumps when a `GuideFileReferences` resolver is provided.
 */
export function ReviewMarkdown({ children, guide = false }: { children: string; guide?: boolean }) {
  return (
    <ReactMarkdown
      urlTransform={localContentUrlTransform}
      remarkPlugins={REMARK_PLUGINS}
      rehypePlugins={REHYPE_PLUGINS}
      components={guide ? GUIDE_COMPONENTS : FEEDBACK_COMPONENTS}
    >
      {children}
    </ReactMarkdown>
  );
}
