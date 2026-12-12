import React, { useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fitComposerHeight, useComposerHeight } from './useComposerHeight';

afterEach(cleanup);

const metrics = { chrome: 34, lineHeight: 18, padding: 20 };

describe('fitComposerHeight', () => {
  it('starts compact at three lines', () => {
    expect(fitComposerHeight({ ...metrics, content: 38 })).toEqual({
      height: 34 + 20 + 3 * 18,
      minHeight: 34 + 20 + 3 * 18,
    });
  });

  it('grows with the text', () => {
    expect(fitComposerHeight({ ...metrics, content: 20 + 5 * 18 }).height).toBe(34 + 20 + 5 * 18);
  });

  it('stops growing at twelve lines', () => {
    expect(fitComposerHeight({ ...metrics, content: 20 + 40 * 18 }).height).toBe(34 + 20 + 12 * 18);
  });

  it('falls back to a default line height when none is computed', () => {
    expect(fitComposerHeight({ chrome: 0, content: 0, lineHeight: NaN, padding: 0 }).height).toBe(
      54
    );
  });
});

/** A stand-in for the editor's DOM, with the layout jsdom does not compute. */
function Editor({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { height } = useComposerHeight(ref, text);
  return (
    <div ref={ref}>
      <output>{height}</output>
      <div className='w-md-editor'>
        <div className='w-md-editor-content'>
          <textarea className='w-md-editor-text-input' readOnly value={text} />
        </div>
        <div className='w-md-editor-bar' data-testid='bar' />
      </div>
    </div>
  );
}

function stubLayout() {
  const textarea = document.querySelector('textarea') as HTMLTextAreaElement;
  const lines = () => textarea.value.split('\n').length;
  Object.defineProperty(textarea, 'scrollHeight', { get: () => 20 + lines() * 18 });
  textarea.style.lineHeight = '18px';
  textarea.style.paddingTop = '10px';
  textarea.style.paddingBottom = '10px';
  Object.defineProperty(document.querySelector('.w-md-editor'), 'offsetHeight', {
    get: () => 134,
  });
  Object.defineProperty(document.querySelector('.w-md-editor-content'), 'clientHeight', {
    get: () => 100,
  });
}

describe('useComposerHeight', () => {
  it('follows the text until the reviewer drags the resize bar', () => {
    const view = render(<Editor text='' />);
    stubLayout();
    view.rerender(<Editor text={'a\nb\nc\nd\ne'} />);
    expect(screen.getByRole('status').textContent).toBe(String(34 + 20 + 5 * 18));

    fireEvent.mouseDown(screen.getByTestId('bar'));
    view.rerender(<Editor text={'a\nb\nc\nd\ne\nf\ng'} />);
    expect(screen.getByRole('status').textContent).toBe(String(34 + 20 + 5 * 18));
  });
});
