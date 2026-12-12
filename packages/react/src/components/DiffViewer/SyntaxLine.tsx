import React, { useMemo } from 'react';
import { HIGHLIGHT_MAX_LINE_CHARS } from './highlight-budget';
import Prism from '../../utils/prism-languages';

export interface SyntaxLineProps {
  content: string;
  language: string;
  wordWrap?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\t/g, '    ');
}

function highlight(prism: typeof Prism, content: string, language: string): string | null {
  if (content.length > HIGHLIGHT_MAX_LINE_CHARS || language === 'plaintext') return null;
  try {
    const prismLanguage = prism.languages[language];
    if (!prismLanguage) return escapeHtml(content);
    return prism.highlight(content, prismLanguage, language);
  } catch (err) {
    console.error(`[Prism] Error for ${language}:`, err);
    return escapeHtml(content);
  }
}

const SyntaxLine = React.memo(function SyntaxLine({
  content,
  language,
  wordWrap,
}: SyntaxLineProps) {
  const html = useMemo(() => highlight(Prism, content, language), [content, language]);

  return (
    <code
      dir='ltr'
      className={`font-mono sr-diff-code block ${wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre'}${wordWrap === false ? ' w-max min-w-full px-3' : ''}`}
      dangerouslySetInnerHTML={html === null ? undefined : { __html: html }}
    >
      {html === null ? content.replace(/\t/g, '    ') : undefined}
    </code>
  );
});

export default SyntaxLine;
