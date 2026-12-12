import React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { localContentUrlTransform, rehypePassiveContent } from '../utils/passive-content';
import { remarkEmoji } from '../utils/remark-emoji';
import { ReviewedImage } from './ReviewedMedia/ReviewedImage';
import { ReviewedLink } from './ReviewedLink';
import { MarkdownCode } from './DiffViewer/MarkdownCode';

// Module-level, so a re-render never hands react-markdown new plugin or component identities.
const REMARK_PLUGINS = [remarkGfm, remarkEmoji];
const REHYPE_PLUGINS = [rehypePassiveContent];
const FEEDBACK_COMPONENTS: Components = { a: ReviewedLink, img: ReviewedImage };
const GUIDE_COMPONENTS: Components = { ...FEEDBACK_COMPONENTS, code: MarkdownCode };

/**
 * Passive Markdown for comment, reply and guide bodies. Reviewed HTML stays filtered and
 * images go through the host's snapshot reader. `diagrams` renders fenced Mermaid blocks.
 */
export function ReviewMarkdown({
  children,
  diagrams = false,
}: {
  children: string;
  diagrams?: boolean;
}) {
  return (
    <ReactMarkdown
      urlTransform={localContentUrlTransform}
      remarkPlugins={REMARK_PLUGINS}
      rehypePlugins={REHYPE_PLUGINS}
      components={diagrams ? GUIDE_COMPONENTS : FEEDBACK_COMPONENTS}
    >
      {children}
    </ReactMarkdown>
  );
}
