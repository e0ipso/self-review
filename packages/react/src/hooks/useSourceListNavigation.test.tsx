import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useSourceListNavigation, type SourceListRow } from './useSourceListNavigation';

const rows: SourceListRow[] = [
  { key: 'a:0', path: 'a.ts' },
  { key: 'a:1', path: 'a.ts' },
  { key: 'b:0', path: 'b.ts' },
];

function List({
  selected,
  open,
  toggle,
}: {
  selected: string | null;
  open: () => void;
  toggle: () => void;
}) {
  const navigation = useSourceListNavigation(rows, selected, { open, toggle });
  return (
    <div role='tree' onKeyDown={navigation.onKeyDown} onFocus={navigation.onFocus}>
      {rows.map(row => (
        <div
          key={row.key}
          role='treeitem'
          aria-selected={false}
          data-testid={row.key}
          data-row-key={row.key}
          data-file-path={row.path}
          tabIndex={navigation.tabStopKey === row.key ? 0 : -1}
        >
          <button type='button' tabIndex={-1} data-testid={`${row.key}-button`}>
            toggle
          </button>
        </div>
      ))}
    </div>
  );
}

describe('useSourceListNavigation', () => {
  it('puts the tab stop on the selected row, then on the last focused row', () => {
    render(<List selected='b.ts' open={vi.fn()} toggle={vi.fn()} />);
    expect(screen.getByTestId('b:0').tabIndex).toBe(0);
    act(() => screen.getByTestId('a:1').focus());
    expect(screen.getByTestId('a:1').tabIndex).toBe(0);
    expect(screen.getByTestId('b:0').tabIndex).toBe(-1);
  });

  it('keeps duplicate paths as separate tab stops', () => {
    render(<List selected='a.ts' open={vi.fn()} toggle={vi.fn()} />);
    expect(screen.getAllByRole('treeitem').map(row => row.tabIndex)).toEqual([0, -1, -1]);
  });

  it('opens with Enter and toggles with Space on the focused row', () => {
    const open = vi.fn();
    const toggle = vi.fn();
    render(<List selected={null} open={open} toggle={toggle} />);
    fireEvent.keyDown(screen.getByTestId('b:0'), { key: 'Enter' });
    fireEvent.keyDown(screen.getByTestId('a:0'), { key: ' ' });
    expect(open).toHaveBeenCalledWith('b.ts');
    expect(toggle).toHaveBeenCalledWith('a.ts');
  });

  it('leaves Enter and Space to a control inside the row', () => {
    const open = vi.fn();
    const toggle = vi.fn();
    render(<List selected={null} open={open} toggle={toggle} />);
    const button = screen.getByTestId('a:0-button');
    expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(button, { key: ' ' })).toBe(true);
    expect(open).not.toHaveBeenCalled();
    expect(toggle).not.toHaveBeenCalled();
  });

  it('ignores modified arrow keys', () => {
    render(<List selected={null} open={vi.fn()} toggle={vi.fn()} />);
    const first = screen.getByTestId('a:0');
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowDown', metaKey: true });
    expect(document.activeElement).toBe(first);
  });
});
