import type { ReactNode } from 'react';
import type { DiffFile, LineRange } from '@self-review/types';
import type { DragState, DragStartHandler } from './useDragSelection';
import type { ExpansionDirection, ExpansionPosition } from './expansion-plan';
import type { GuideHunkPart } from '../../../../core/src/guide-chapters';

/** The interaction contract both raw layouts (unified and split) share. */
export interface RawViewProps {
  file: DiffFile;
  /** The lines to show, for a guide chapter's slice of the file. Unset shows every hunk. */
  hunkParts?: GuideHunkPart[];
  /** Content above the part at an index of `hunkParts`, such as a guide chapter marker. */
  renderPartLead?: (partIndex: number) => ReactNode;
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
