import Prism from 'prismjs';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SuggestionBlock from './SuggestionBlock';
import type { Suggestion } from '@self-review/types';

describe('SuggestionBlock', () => {
  it('keeps source literal when the highlighter fails', () => {
    const highlight = vi.spyOn(Prism, 'highlight').mockImplementation(() => {
      throw new Error('highlight failed');
    });
    try {
      const source = '<img src=x onerror=alert(1)> & <script>alert(1)</script>';
      const { container } = render(
        <SuggestionBlock suggestion={{ originalCode: source, proposedCode: source }} />
      );
      expect(container.querySelector('img, script')).toBeNull();
      // Markers are named images, so copied text holds only the source.
      expect(container.querySelector('.suggestion-deletion')?.textContent).toBe(source);
      expect(container.querySelector('.suggestion-addition')?.textContent).toBe(source);
      expect(
        screen.getAllByRole('img', { name: 'Removed line' }).length +
          screen.getAllByRole('img', { name: 'Added line' }).length
      ).toBe(2);
    } finally {
      highlight.mockRestore();
    }
  });

  it('preserves leading whitespace in original and proposed code', () => {
    const suggestion: Suggestion = {
      originalCode: '    const x = 1;',
      proposedCode: '    const x = 2;',
    };

    render(<SuggestionBlock suggestion={suggestion} language='typescript' />);

    const block = screen.getByTestId('suggestion-block');
    const deletionLine = block.querySelector('.suggestion-deletion code');
    const additionLine = block.querySelector('.suggestion-addition code');

    expect(deletionLine?.className).toContain('whitespace-pre');
    expect(additionLine?.className).toContain('whitespace-pre');
  });

  it('renders multi-line suggestions with indentation', () => {
    const suggestion: Suggestion = {
      originalCode: 'if (true) {\n  doSomething();\n}',
      proposedCode: 'if (true) {\n  doSomethingElse();\n  doMore();\n}',
    };

    render(<SuggestionBlock suggestion={suggestion} language='typescript' />);

    const block = screen.getByTestId('suggestion-block');
    const deletions = block.querySelectorAll('.suggestion-deletion');
    const additions = block.querySelectorAll('.suggestion-addition');

    expect(deletions).toHaveLength(3);
    expect(additions).toHaveLength(4);
  });
});

it('bounds suggestion highlighting across both sides while retaining all literal code', () => {
  const highlight = vi.spyOn(Prism, 'highlight');
  const last = '<img src=x onerror=alert(1)>literal last line';
  const original = Array.from({ length: 1005 }, (_, i) =>
    i === 1004 ? last : `const a${i} = 1;`
  ).join('\n');
  const { container } = render(
    <SuggestionBlock
      suggestion={{ originalCode: original, proposedCode: 'proposed after budget' }}
    />
  );
  expect(highlight.mock.calls.length).toBeLessThanOrEqual(1000);
  expect(container.querySelectorAll('.suggestion-deletion')).toHaveLength(1005);
  expect(container.querySelectorAll('.suggestion-deletion')[1004]?.textContent).toContain(last);
  expect(container.querySelector('.suggestion-addition')?.textContent).toContain(
    'proposed after budget'
  );
  expect(container.querySelector('img')).toBeNull();
  expect(screen.getByRole('status').textContent).toContain('All code remains available');
  highlight.mockRestore();
});

it('never highlights an oversized suggestion line', () => {
  const highlight = vi.spyOn(Prism, 'highlight');
  const source = '<script>literal</script>' + 'x'.repeat(2000);
  const { container } = render(
    <SuggestionBlock suggestion={{ originalCode: source, proposedCode: source }} />
  );
  expect(highlight).not.toHaveBeenCalled();
  expect(container.querySelector('script')).toBeNull();
  expect(container.querySelector('.suggestion-addition')?.textContent).toBe(source);
  highlight.mockRestore();
});

it("highlights with the language of the comment's file", () => {
  const highlight = vi.spyOn(Prism, 'highlight');
  try {
    render(
      <SuggestionBlock
        suggestion={{ originalCode: 'def a(): pass', proposedCode: 'def b(): pass' }}
        filePath='tools/build.py'
      />
    );
    expect(highlight).toHaveBeenCalledWith('def a(): pass', Prism.languages.python, 'python');
  } finally {
    highlight.mockRestore();
  }
});

it('is a rounded inset with a quiet caption, no outline and no header bar', () => {
  render(<SuggestionBlock suggestion={{ originalCode: 'a', proposedCode: 'b' }} />);
  const block = screen.getByTestId('suggestion-block');
  expect(block.className).toMatch(/\brounded-xl\b/);
  expect(block.className).not.toMatch(/\bborder(-|\b)/);
  const caption = screen.getByText('Suggested change');
  expect(caption.className).not.toMatch(/\bborder(-|\b)/);
  expect(caption.className).not.toMatch(/\bbg-/);
  expect(caption.className).not.toMatch(/\bfont-semibold\b/);
  expect(caption.className).toMatch(/\btext-caption\b/);
});
