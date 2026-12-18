// packages/core/src/attachment-origins.ts
// Where resumed attachment bytes live, which references may be read, and how they follow a relocated output.

import * as path from 'path';
import { MAX_IMAGE_BYTES, MAX_PUBLICATION_ASSET_BYTES } from './input-budgets';
import { validateReviewForSerialization } from './review-state-validation';
import { readContainedFile, toSafeFsError } from './safe-fs';
import { canonicalSourcePath } from './source-identity';
import type { SafeFsErrorCode, FsLayer } from './safe-fs';
import type { BoundedAsyncReadFsLayer } from './safe-fs-read';
import { ASSET_DIR_NAME } from './attachment-planner';
import type { Attachment, ReviewComment, ReviewState } from './types';
import {
  attachmentLists,
  parseAttachmentReference,
  resolveAttachmentOriginsAtDirectory,
} from './attachment-origin-plan';
export { parseAttachmentReference } from './attachment-origin-plan';

/** Reference as the resumed document wrote it → absolute path beside that document. Session state only. */
export type AttachmentOrigins = ReadonlyMap<string, string>;

export type AttachmentReadFailureReason =
  | 'not-authorized'
  | 'not-found'
  | 'not-regular'
  | 'unsafe-link'
  | 'too-large'
  | 'io-error';

export type AttachmentReadResult =
  | { ok: true; data: ArrayBuffer }
  | { ok: false; reason: AttachmentReadFailureReason; message: string };

/** A physical directory resolved by the host's own filesystem. No native lookup is made. */
export interface ResolvedAttachmentLocation {
  documentDirectory: string;
}

/** Origins resolve against the resumed document's directory; an unrecorded reference is never read. */
export function resolveAttachmentOrigins(
  comments: readonly ReviewComment[],
  resumeDocumentPath: string,
  location: ResolvedAttachmentLocation
): { origins: Map<string, string>; diagnostics: string[] };
export function resolveAttachmentOrigins(
  comments: readonly ReviewComment[],
  resumeDocumentPath: string
): { origins: Map<string, string>; diagnostics: string[] };
export function resolveAttachmentOrigins(
  comments: readonly ReviewComment[],
  resumeDocumentPath: string,
  location: ResolvedAttachmentLocation | undefined = undefined
): { origins: Map<string, string>; diagnostics: string[] } {
  const directory =
    location === undefined
      ? canonicalSourcePath(path.dirname(path.resolve(resumeDocumentPath)))
      : location.documentDirectory;
  return resolveAttachmentOriginsAtDirectory(comments, directory);
}

const READ_FAILURES: Partial<Record<SafeFsErrorCode, AttachmentReadFailureReason>> = {
  'not-found': 'not-found',
  'unsafe-link': 'unsafe-link',
  'output-is-directory': 'not-regular',
  'not-regular': 'not-regular',
  'too-large': 'too-large',
};

/** Read one asset the caller authorized: the asset directory must not be a link, nor the leaf. */
export interface AttachmentReadOptions {
  fs?: FsLayer;
  /** Bounded read-only adapter, preferred over the legacy fs when both are supplied. */
  readFs?: BoundedAsyncReadFsLayer;
  signal?: AbortSignal;
  /** Remaining aggregate budget, in addition to the fixed per-image limit. */
  maxBytes?: number;
}

export async function readAssetFile(
  assetPath: string,
  options: AttachmentReadOptions = {}
): Promise<AttachmentReadResult> {
  options.signal?.throwIfAborted();
  const assetDir = path.dirname(assetPath);
  const rel = path.join(path.basename(assetDir), path.basename(assetPath));
  try {
    const content = await readContainedFile(
      path.dirname(assetDir),
      rel,
      Math.min(MAX_IMAGE_BYTES, options.maxBytes ?? MAX_IMAGE_BYTES),
      options
    );
    options.signal?.throwIfAborted();
    const data = content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength);
    return { ok: true, data: data as ArrayBuffer };
  } catch (error) {
    options.signal?.throwIfAborted();
    const fsError = toSafeFsError(error, assetPath, 'read');
    return {
      ok: false,
      reason: READ_FAILURES[fsError.code] ?? 'io-error',
      message: fsError.message,
    };
  }
}

/** The recorded origin of an imported reference, else the same name in `currentAssetDir`. */
export function authorizeAttachmentReference(
  reference: unknown,
  origins: AttachmentOrigins,
  currentAssetDir: string | null
): string | null {
  const name = parseAttachmentReference(reference);
  if (name === null) return null;
  const origin = origins.get(reference as string);
  if (origin !== undefined) return origin;
  return currentAssetDir ? path.join(currentAssetDir, name) : null;
}

export class AttachmentRelocationError extends Error {
  readonly reference: string;
  readonly origin: string;
  readonly reason: AttachmentReadFailureReason;

  constructor(
    reference: string,
    origin: string,
    reason: AttachmentReadFailureReason,
    detail: string
  ) {
    super(
      `Attachment ${reference} from the resumed review could not be copied beside the new output: ${detail}. ` +
        `Save next to the resumed review, or remove that attachment, and save again.`
    );
    this.name = 'AttachmentRelocationError';
    this.reference = reference;
    this.origin = origin;
    this.reason = reason;
  }
}

/**
 * Give every imported attachment whose origin is not beside `outputPath` its bytes, so the
 * publisher stages a copy. This compatibility API retains at most 64 MiB of attachment bytes;
 * publishReview instead plans references and stages one disk-derived buffer at a time. Unreadable ones throw: the old reference would resolve to the wrong file.
 */
export async function relocateAttachments(
  state: ReviewState,
  origins: AttachmentOrigins,
  outputPath: string,
  options: AttachmentReadOptions = {}
): Promise<ReviewState> {
  options.signal?.throwIfAborted();
  state = validateReviewForSerialization(state);
  if (origins.size === 0) return state;
  const outputDir = path.dirname(path.resolve(outputPath));
  const targetRoot = options.readFs
    ? await options.readFs.realpath(outputDir).catch(error => {
        options.signal?.throwIfAborted();
        throw error;
      })
    : options.fs
      ? options.fs.realpathSync(outputDir)
      : canonicalSourcePath(outputDir);
  options.signal?.throwIfAborted();
  const targetAssetDir = path.join(targetRoot, ASSET_DIR_NAME);
  let remaining = MAX_PUBLICATION_ASSET_BYTES;
  const allComments = [
    ...(state.reviewLevelComments ?? []),
    ...state.files.flatMap(file => file.comments),
  ];
  for (const { attachments } of attachmentLists(allComments)) {
    for (const attachment of attachments) {
      if (attachment.data) remaining -= new Uint8Array(attachment.data).byteLength;
    }
  }
  const read = new Map<string, ArrayBuffer>();

  const relocate = async (attachments: Attachment[]): Promise<Attachment[]> => {
    const result: Attachment[] = [];
    for (const attachment of attachments) {
      options.signal?.throwIfAborted();
      const origin = attachment.data ? undefined : origins.get(attachment.fileName);
      if (origin === undefined || path.dirname(origin) === targetAssetDir) {
        result.push(attachment);
        continue;
      }
      let data = read.get(origin);
      if (data === undefined) {
        const outcome = await readAssetFile(origin, { ...options, maxBytes: remaining });
        if (!outcome.ok) {
          throw new AttachmentRelocationError(
            attachment.fileName,
            origin,
            outcome.reason,
            outcome.message
          );
        }
        data = outcome.data;
        remaining -= data.byteLength;
        read.set(origin, data);
      }
      result.push({ ...attachment, data });
    }
    return result;
  };

  // Sequential, so the shared budget and the read cache see one asset at a time.
  const relocateComments = async (comments: ReviewComment[]): Promise<ReviewComment[]> => {
    const result: ReviewComment[] = [];
    for (const comment of comments) {
      const next: ReviewComment = { ...comment };
      if (comment.attachments) next.attachments = await relocate(comment.attachments);
      if (comment.replies) {
        next.replies = [];
        for (const reply of comment.replies) {
          next.replies.push(
            reply.attachments ? { ...reply, attachments: await relocate(reply.attachments) } : reply
          );
        }
      }
      result.push(next);
    }
    return result;
  };

  const reviewLevelComments = state.reviewLevelComments
    ? await relocateComments(state.reviewLevelComments)
    : undefined;
  const files = [];
  for (const file of state.files) {
    files.push({ ...file, comments: await relocateComments(file.comments) });
  }
  options.signal?.throwIfAborted();
  return { ...state, ...(reviewLevelComments ? { reviewLevelComments } : {}), files };
}
