import { useMemo, useState } from 'react';
import { createReviewStateQueries } from '../context/review-state-queries';
import { createReviewStateCommands } from '../context/review-state-commands';
import { useReviewServices } from '../context/ReviewServicesContext';
import type {
  Attachment,
  FileReviewState,
  Reply,
  ReviewComment,
  LineRange,
  Suggestion,
} from '@self-review/types';

export interface UseReviewStateReturn {
  files: FileReviewState[];
  setFiles: React.Dispatch<React.SetStateAction<FileReviewState[]>>;
  /** See `ReviewState.reviewLevelComments`. `addComment('', ...)` appends here. */
  reviewLevelComments: ReviewComment[];
  setReviewLevelComments: React.Dispatch<React.SetStateAction<ReviewComment[]>>;
  addComment: (
    filePath: string,
    lineRange: LineRange | null,
    body: string,
    category: string,
    suggestion: Suggestion | null,
    attachments?: Attachment[]
  ) => void;
  updateComment: (id: string, updates: Partial<ReviewComment>) => void;
  deleteComment: (id: string) => void;
  addReply: (commentId: string, body: string, author?: string, attachments?: Attachment[]) => void;
  updateReply: (commentId: string, replyId: string, updates: Partial<Reply>) => void;
  deleteReply: (commentId: string, replyId: string) => void;
  toggleViewed: (filePath: string) => void;
  getCommentsForFile: (filePath: string) => ReviewComment[];
  getCommentsForLine: (
    filePath: string,
    lineNumber: number,
    side: 'old' | 'new'
  ) => ReviewComment[];
}

type ReviewStateOwner = Pick<
  UseReviewStateReturn,
  'files' | 'setFiles' | 'reviewLevelComments' | 'setReviewLevelComments'
>;

export function useReviewState(
  owner?: Pick<UseReviewStateReturn, 'files' | 'setFiles'> & Partial<ReviewStateOwner>
): UseReviewStateReturn {
  const [localFiles, setLocalFiles] = useState<FileReviewState[]>([]);
  const [localReviewLevel, setLocalReviewLevel] = useState<ReviewComment[]>([]);
  return useReviewStateOperations({
    files: owner?.files ?? localFiles,
    setFiles: owner?.setFiles ?? setLocalFiles,
    reviewLevelComments: owner?.reviewLevelComments ?? localReviewLevel,
    setReviewLevelComments: owner?.setReviewLevelComments ?? setLocalReviewLevel,
  });
}

export function useReviewStateOperations(owner: ReviewStateOwner): UseReviewStateReturn {
  const { files, setFiles, reviewLevelComments, setReviewLevelComments } = owner;
  const { createId } = useReviewServices();
  const commands = useMemo(
    () => createReviewStateCommands(setFiles, setReviewLevelComments, createId),
    [setFiles, setReviewLevelComments, createId]
  );

  const queries = useMemo(() => createReviewStateQueries(files), [files]);

  return {
    files,
    setFiles,
    reviewLevelComments,
    setReviewLevelComments,
    ...commands,
    ...queries,
  };
}
