import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRef } from 'react';
import { useDragSelection } from './useDragSelection';
import type { DiffFile } from '@self-review/types';

function makeFile(
  lines: { type: 'addition' | 'deletion' | 'context'; old: number | null; new: number | null }[]
): DiffFile {
  return {
    oldPath: 'src/foo.ts',
    newPath: 'src/foo.ts',
    changeType: 'modified',
    isBinary: false,
    hunks: [
      {
        header: '@@ -1,3 +1,3 @@',
        oldStart: 1,
        oldLines: lines.length,
        newStart: 1,
        newLines: lines.length,
        lines: lines.map(l => ({
          type: l.type,
          content: 'x',
          oldLineNumber: l.old,
          newLineNumber: l.new,
        })),
      },
    ],
  };
}

const file = makeFile([
  { type: 'context', old: 1, new: 1 },
  { type: 'addition', old: null, new: 2 },
  { type: 'context', old: 3, new: 3 },
]);

// A bare vi.fn() infers Mock<Procedure | Constructable>, which no specific
// signature accepts, so the mocked callback needs its type written out. The
// hook's own params type is module-private, hence the local copy.
type CommentRangeHandler = (start: number, end: number, side: 'old' | 'new') => void;

describe('useDragSelection', () => {
  let onCommentRange: Mock<CommentRangeHandler>;

  beforeEach(() => {
    onCommentRange = vi.fn<CommentRangeHandler>();
  });

  it('starts with null drag state', () => {
    const { result } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(null);
      return useDragSelection({
        sectionRef: ref,
        effectiveViewMode: 'split',
        file,
        filePath: 'src/foo.ts',
        onCommentRange,
      });
    });
    expect(result.current.dragState).toBeNull();
  });

  it('sets drag state on handleDragStart', () => {
    const { result } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(null);
      return useDragSelection({
        sectionRef: ref,
        effectiveViewMode: 'split',
        file,
        filePath: 'src/foo.ts',
        onCommentRange,
      });
    });

    act(() => {
      result.current.handleDragStart(2, 'new');
    });

    expect(result.current.dragState).toEqual({
      startLine: 2,
      currentLine: 2,
      side: 'new',
    });
  });

  it('commits range on mouseup after drag start', () => {
    const { result } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(null);
      return useDragSelection({
        sectionRef: ref,
        effectiveViewMode: 'split',
        file,
        filePath: 'src/foo.ts',
        onCommentRange,
      });
    });

    act(() => {
      result.current.handleDragStart(1, 'new');
    });

    act(() => {
      document.dispatchEvent(new MouseEvent('mouseup'));
    });

    expect(onCommentRange).toHaveBeenCalledWith(1, 1, 'new');
    expect(result.current.dragState).toBeNull();
  });

  it('mouseup without prior drag is a no-op', () => {
    renderHook(() => {
      const ref = useRef<HTMLDivElement>(null);
      return useDragSelection({
        sectionRef: ref,
        effectiveViewMode: 'split',
        file,
        filePath: 'src/foo.ts',
        onCommentRange,
      });
    });

    act(() => {
      document.dispatchEvent(new MouseEvent('mouseup'));
    });

    expect(onCommentRange).not.toHaveBeenCalled();
  });

  it.each(['unified', 'split'] as const)('keeps a %s drag in the initiating section', mode => {
    const section = document.createElement('div');
    const other = document.createElement('div');
    const row = document.createElement('div');
    row.setAttribute('data-line-number', '1');
    row.setAttribute('data-line-side', 'new');
    row.setAttribute('data-row-index', '0');
    other.appendChild(row);
    const hitTest = vi.fn(() => row);
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hitTest });
    const { result } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(section);
      return useDragSelection({
        sectionRef: ref,
        effectiveViewMode: mode,
        file,
        filePath: 'src/foo.ts',
        onCommentRange,
      });
    });
    act(() => {
      result.current.handleDragStart(mode === 'unified' ? 2 : 3, 'new');
    });
    act(() => {
      document.dispatchEvent(new MouseEvent('mousemove', { clientX: 30, clientY: 200 }));
    });
    act(() => {
      document.dispatchEvent(new MouseEvent('mouseup'));
    });
    expect(onCommentRange).toHaveBeenCalledWith(3, 3, 'new');
    delete (document as unknown as { elementFromPoint?: unknown }).elementFromPoint;
  });

  it.each(['unified', 'split'] as const)(
    'does not render again when a %s drag stays on the same clamped line',
    mode => {
      const section = document.createElement('div');
      const row = document.createElement('div');
      row.dataset.lineNumber = '3';
      row.dataset.lineSide = 'new';
      row.dataset.rowIndex = '2';
      section.append(row);
      const originalHitTest = document.elementFromPoint;
      document.elementFromPoint = () => row;
      let renders = 0;
      try {
        const { result } = renderHook(() => {
          renders++;
          return useDragSelection({
            sectionRef: useRef<HTMLElement>(section),
            effectiveViewMode: mode,
            file,
            filePath: 'src/foo.ts',
            onCommentRange,
          });
        });
        act(() => result.current.handleDragStart(mode === 'unified' ? 0 : 1, 'new'));
        const move = () => document.dispatchEvent(new MouseEvent('mousemove'));
        act(move);
        const afterFirstMove = renders;
        act(move);
        expect(renders).toBe(afterFirstMove);
        act(() => document.dispatchEvent(new MouseEvent('mouseup')));
        expect(onCommentRange).toHaveBeenCalledWith(1, 3, 'new');
      } finally {
        document.elementFromPoint = originalHitTest;
      }
    }
  );

  it('trigger-line-comment event starts a range', () => {
    const section = document.createElement('div');
    renderHook(() => {
      const ref = useRef<HTMLDivElement>(section);
      return useDragSelection({
        sectionRef: ref,
        effectiveViewMode: 'split',
        file,
        filePath: 'src/foo.ts',
        onCommentRange,
      });
    });

    act(() => {
      section.dispatchEvent(
        new CustomEvent('trigger-line-comment', {
          detail: { filePath: 'src/foo.ts', lineNumber: 3, side: 'new' },
        })
      );
    });

    expect(onCommentRange).toHaveBeenCalledWith(3, 3, 'new');
  });

  it('ignores trigger-line-comment for different file', () => {
    const section = document.createElement('div');
    renderHook(() => {
      const ref = useRef<HTMLDivElement>(section);
      return useDragSelection({
        sectionRef: ref,
        effectiveViewMode: 'split',
        file,
        filePath: 'src/foo.ts',
        onCommentRange,
      });
    });

    act(() => {
      section.dispatchEvent(
        new CustomEvent('trigger-line-comment', {
          detail: { filePath: 'src/other.ts', lineNumber: 3, side: 'new' },
        })
      );
    });

    expect(onCommentRange).not.toHaveBeenCalled();
  });
});

describe('useDragSelection keyboard ranges and listeners', () => {
  const twoHunks: DiffFile = {
    ...file,
    hunks: [
      file.hunks[0],
      {
        header: '@@ -20,2 +20,2 @@',
        oldStart: 20,
        oldLines: 2,
        newStart: 20,
        newLines: 2,
        lines: [
          { type: 'context', content: 'x', oldLineNumber: 20, newLineNumber: 20 },
          { type: 'addition', content: 'x', oldLineNumber: null, newLineNumber: 21 },
        ],
      },
    ],
  };

  function setup(commentRange: { start: number; end: number; side: 'old' | 'new' } | null) {
    const onCommentRange = vi.fn<CommentRangeHandler>();
    const { result } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(null);
      return useDragSelection({
        sectionRef: ref,
        effectiveViewMode: 'split',
        file: twoHunks,
        filePath: 'src/foo.ts',
        commentRange,
        onCommentRange,
      });
    });
    return { result, onCommentRange };
  }

  it('extends the current range within its hunk with Shift', () => {
    const { result, onCommentRange } = setup({ start: 1, end: 1, side: 'new' });
    act(() => result.current.handleDragStart(3, 'new', true, true));
    expect(onCommentRange).toHaveBeenCalledWith(1, 3, 'new');
  });

  it('starts a new range when Shift targets another hunk or side', () => {
    const { result, onCommentRange } = setup({ start: 1, end: 2, side: 'new' });
    act(() => result.current.handleDragStart(21, 'new', true, true));
    expect(onCommentRange).toHaveBeenLastCalledWith(21, 21, 'new');
    act(() => result.current.handleDragStart(3, 'old', true, true));
    expect(onCommentRange).toHaveBeenLastCalledWith(3, 3, 'old');
  });

  it('listens on the document only while a drag is active', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    try {
      const { result } = setup(null);
      const moves = () => add.mock.calls.filter(([type]) => type === 'mousemove').length;
      expect(moves()).toBe(0);
      act(() => result.current.handleDragStart(2, 'new'));
      expect(moves()).toBe(1);
      act(() => {
        document.dispatchEvent(new MouseEvent('mouseup'));
      });
      expect(remove.mock.calls.some(([type]) => type === 'mousemove')).toBe(true);
    } finally {
      add.mockRestore();
      remove.mockRestore();
    }
  });
});
