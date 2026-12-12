import type { DiffFile, LineRange } from '@self-review/types';
import type { DragState, DragStartHandler } from './useDragSelection';
import type { ExpansionDirection, ExpansionPosition } from './expansion-plan';

/** The interaction contract both raw layouts (unified and split) share. */
export interface RawViewProps {
  file: DiffFile;
  commentRange: LineRange | null;
  dragState: DragState;
  onDragStart: DragStartHandler;
  onCancelComment: () => void;
  onCommentSaved: () => void;
  onExpandContext?: (
    direction: ExpansionDirection,
    hunkIndex: number,
    position: ExpansionPosition
  ) => void;
  isExpandable?: boolean;
  expandLoading?: boolean;
  totalLines?: number | null;
}
