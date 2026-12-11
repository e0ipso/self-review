import { useMemo, useState } from 'react';
import type { DiffFile } from '@self-review/types';
import type { FilePreviewDescriptor } from '../../services/content-preview';
import { diffFilePath } from '../../utils/diff-path';

const NO_CONTENT: readonly string[] = [];

function sameLines(a: readonly string[], b: readonly string[]): boolean {
  return a === b || (a.length === b.length && a.every((line, index) => line === b[index]));
}

// Feedback/viewed updates replace DiffFile objects too. Reset only for a change in reviewed
// content or preview policy, without remounting the section's expansion or comment composers.
export function useFilePreviewMode(file: DiffFile, preview: FilePreviewDescriptor) {
  // Hunks are immutable session data, so lines are flattened once per hunks array. Value
  // comparison then ignores a new array that carries the same source.
  const content = useMemo(
    () =>
      preview.available
        ? file.hunks.flatMap(hunk => hunk.lines.map(line => line.content))
        : NO_CONTENT,
    [file.hunks, preview.available]
  );
  const path = diffFilePath(file);
  const policy = {
    path,
    content,
    binary: file.isBinary,
    changeType: file.changeType,
    kind: preview.builtIn.kind,
    renderer: preview.renderer,
  };
  const [state, setState] = useState(() => ({ ...policy, mode: preview.defaultMode }));
  const changed =
    state.path !== path ||
    !sameLines(state.content, content) ||
    state.binary !== file.isBinary ||
    state.changeType !== file.changeType ||
    state.kind !== preview.builtIn.kind ||
    state.renderer !== preview.renderer;
  // Adjusting state from changed props during render avoids one commit with a stale mode.
  if (changed) setState({ ...policy, mode: preview.defaultMode });
  else if (state.content !== content) setState(current => ({ ...current, content }));
  return {
    renderViewMode: changed ? preview.defaultMode : state.mode,
    setRenderViewMode: (mode: 'raw' | 'rendered') => setState(current => ({ ...current, mode })),
  };
}
