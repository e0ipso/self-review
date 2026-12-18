import { createContext, useCallback, useContext } from 'react';

/** Where comment threads render: the diff, or the comments sheet, which repeats inline threads. */
export type CommentSurface = 'diff' | 'sheet';

export const CommentSurfaceContext = createContext<CommentSurface>('diff');

export function useCommentSurface(): CommentSurface {
  return useContext(CommentSurfaceContext);
}

/**
 * Test ids of the sheet's copies take a `sheet-` prefix, so a thread shown in the diff and in
 * the sheet keeps unique ids and the diff's ids stay as they are.
 */
export function useSurfaceTestId(): (id: string) => string {
  const surface = useCommentSurface();
  return useCallback((id: string) => (surface === 'sheet' ? `sheet-${id}` : id), [surface]);
}
