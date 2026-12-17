// packages/core/src/guide-mode.ts
// Guide mode: a lone guide path on the command line names the diff to review. Detection, the
// strict guide read and source classification are shared by desktop and serve; failures are
// typed GuideModeErrors and nothing here calls `process.exit`.

import { open } from 'fs/promises';
import { resolve } from 'path';
import {
  READ_FLAGS,
  readFileWithinBudget,
  readIntoAsync,
  type AsyncBoundedReadOptions,
  type BoundedReadResult,
} from './bounded-read';
import { FULL_COMMIT_SHA } from './commit-sha';
import { isCommandCancelled } from './forge-provider';
import { gitDiffArgsSyntaxError, tokenizeGitDiffArgs } from './git-argument-text';
import { classifyGitDiffArgs, parseGitDiffArgs } from './git-argument-policy';
import { parseGuideXml } from './guide-parser';
import { formatBytes, MAX_GUIDE_BYTES } from './input-budgets';
import { checkLoadingCancelled } from './local-loading-lifetime';
import type { GuideProvenance, RemoteForge, ReviewGuide } from './types';

export const GUIDE_NAMESPACE = 'urn:self-review-guide:v2';

/** Enough for a declaration, a licence comment and the root start tag. */
export const GUIDE_SNIFF_BYTES = 4 * 1024;

export type GuideModeErrorCode =
  /** Not well-formed, or fails the guide XSD. */
  | 'invalid-guide'
  | 'guide-too-large'
  /** Missing, unreadable, or not a regular file. */
  | 'unreadable-guide'
  /** The attributes for any source type are absent. */
  | 'missing-provenance'
  /** The attributes contradict each other or a SHA is malformed. */
  | 'invalid-provenance'
  /** The `git-diff-args` label holds a pathspec or a diff option. */
  | 'unsupported-label'
  /** Diff arguments next to a guide path. */
  | 'extra-arguments'
  /** Neither the launch repository nor the `repository` hint holds the pinned commits. */
  | 'commits-not-found';

/** One actionable line that names the guide; hosts map `code` to their exit status. */
export class GuideModeError extends Error {
  readonly code: GuideModeErrorCode;
  readonly guidePath: string;

  constructor(code: GuideModeErrorCode, guidePath: string, message: string) {
    super(message.replace(/\s*[\r\n]+\s*/g, ' '));
    this.name = 'GuideModeError';
    this.code = code;
    this.guidePath = guidePath;
  }
}

export type GuideInvocation = { kind: 'legacy' } | { kind: 'guide'; path: string };

export type GuidePrefixResult = { kind: 'ok'; content: Buffer } | { kind: 'not-regular' };

/**
 * Reads at most `maxBytes` from the start of a regular file without blocking on a FIFO. Rejects
 * filesystem errors with Node-style errno codes. A supplied probe is authoritative.
 */
export interface GuidePrefixProbe {
  readPrefix(
    path: string,
    maxBytes: number,
    options?: { signal?: AbortSignal }
  ): Promise<GuidePrefixResult>;
}

/** Same contract as the guide loader's reader: bounded, regular files only, errno rejections. */
export interface GuideDocumentReader {
  read(
    path: string,
    maxBytes: number,
    options?: AsyncBoundedReadOptions
  ): Promise<BoundedReadResult>;
}

export interface DetectGuideInvocationOptions {
  /** Resolves a relative positional. Defaults to process.cwd(). */
  cwd?: string;
  probe?: GuidePrefixProbe;
  signal?: AbortSignal;
}

export interface LoadGuideDocumentOptions {
  reader?: GuideDocumentReader;
  signal?: AbortSignal;
}

export type GuideSource =
  | { kind: 'local-committed'; baseSha: string; headSha: string; repository?: string }
  | {
      kind: 'local-uncommitted';
      baseSha: string;
      fingerprint: string;
      diffArgs: string[];
      repository?: string;
    }
  | { kind: 'remote'; url: string; forge: RemoteForge; baseSha: string; headSha: string };

const nativePrefixProbe: GuidePrefixProbe = {
  async readPrefix(path, maxBytes, options = {}) {
    checkLoadingCancelled(options.signal);
    const handle = await open(path, READ_FLAGS);
    try {
      const stats = await handle.stat();
      checkLoadingCancelled(options.signal);
      if (!stats.isFile()) return { kind: 'not-regular' };
      const buffer = Buffer.alloc(maxBytes);
      const filled = await readIntoAsync(handle, buffer, 0, maxBytes, options.signal);
      return { kind: 'ok', content: buffer.subarray(0, filled) };
    } finally {
      await handle.close();
    }
  },
};

const nativeDocumentReader: GuideDocumentReader = { read: readFileWithinBudget };

/**
 * Guide mode only for exactly one positional before `--`, naming a regular file whose root
 * element is in the guide namespace. Everything else, including a guide after `--`, is legacy.
 * A detected guide with any other argument is refused rather than silently reinterpreted.
 */
export async function detectGuideInvocation(
  argsBeforeDashDash: readonly string[],
  argsAfterDashDash: readonly string[],
  options: DetectGuideInvocationOptions = {}
): Promise<GuideInvocation> {
  checkLoadingCancelled(options.signal);
  const { positionalIndices } = classifyGitDiffArgs([...argsBeforeDashDash]);
  if (positionalIndices.length !== 1) return { kind: 'legacy' };

  const path = resolve(options.cwd ?? process.cwd(), argsBeforeDashDash[positionalIndices[0]]);
  if (!(await sniffGuide(path, options))) return { kind: 'legacy' };

  if (argsBeforeDashDash.length !== 1 || argsAfterDashDash.length > 0) {
    throw new GuideModeError(
      'extra-arguments',
      path,
      `Refusing guide ${path}: a guide defines its own diff, so pass it as the only argument ` +
        `(found extra arguments; use \`-- ${argsBeforeDashDash[positionalIndices[0]]}\` to review the file itself).`
    );
  }
  return { kind: 'guide', path };
}

/** {@link detectGuideInvocation} on one git argv, split at the classifier's `--`. */
export function detectGuideInvocationInArgs(
  gitDiffArgs: readonly string[],
  options: DetectGuideInvocationOptions = {}
): Promise<GuideInvocation> {
  const { separatorIndex } = parseGitDiffArgs(gitDiffArgs);
  return separatorIndex === null
    ? detectGuideInvocation(gitDiffArgs, [], options)
    : detectGuideInvocation(
        gitDiffArgs.slice(0, separatorIndex),
        gitDiffArgs.slice(separatorIndex + 1),
        options
      );
}

async function sniffGuide(path: string, options: DetectGuideInvocationOptions): Promise<boolean> {
  const probe = options.probe ?? nativePrefixProbe;
  try {
    const prefix = await probe.readPrefix(path, GUIDE_SNIFF_BYTES, { signal: options.signal });
    checkLoadingCancelled(options.signal);
    return prefix.kind === 'ok' && rootIsInGuideNamespace(prefix.content);
  } catch (error) {
    if (isCommandCancelled(error)) throw error;
    checkLoadingCancelled(options.signal);
    // Unreadable or missing: the legacy path reports it in its own terms.
    return false;
  }
}

const NAME = '[A-Za-z_][\\w.-]*';
const ROOT_START_TAG = new RegExp(
  `^<(?:(${NAME}):)?${NAME}((?:\\s+[^\\s=/>]+\\s*=\\s*(?:"[^"]*"|'[^']*'))*)\\s*/?>`
);
const ATTRIBUTE = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

/** Looks only at the prolog and the root start tag; the XSD decides validity later. */
export function rootIsInGuideNamespace(prefix: Buffer): boolean {
  let text = prefix.toString('utf-8').replace(/^\uFEFF/, '');
  for (;;) {
    text = text.trimStart();
    const end = text.startsWith('<?')
      ? text.indexOf('?>') + 2
      : text.startsWith('<!--')
        ? text.indexOf('-->') + 3
        : 0;
    if (end === 0) break;
    if (end < 3) return false;
    text = text.slice(end);
  }

  const tag = ROOT_START_TAG.exec(text);
  if (!tag) return false;
  const declaration = tag[1] ? `xmlns:${tag[1]}` : 'xmlns';
  for (const attribute of tag[2].matchAll(ATTRIBUTE)) {
    if (attribute[1] === declaration) return (attribute[2] ?? attribute[3]) === GUIDE_NAMESPACE;
  }
  return false;
}

/** Reads the guide once within {@link MAX_GUIDE_BYTES} and validates it against the XSD. */
export async function loadGuideDocument(
  path: string,
  options: LoadGuideDocumentOptions = {}
): Promise<ReviewGuide> {
  const reader = options.reader ?? nativeDocumentReader;
  let read: BoundedReadResult;
  try {
    read = await reader.read(path, MAX_GUIDE_BYTES, { signal: options.signal });
  } catch (error) {
    if (isCommandCancelled(error)) throw error;
    checkLoadingCancelled(options.signal);
    const code = (error as NodeJS.ErrnoException).code ?? 'unknown error';
    throw new GuideModeError('unreadable-guide', path, `Cannot read guide ${path} (${code}).`);
  }
  checkLoadingCancelled(options.signal);

  // A supplied reader may under-enforce the budget.
  if (read.kind === 'ok' && read.content.length > MAX_GUIDE_BYTES) {
    read = { kind: 'too-large', size: read.content.length };
  }
  if (read.kind === 'too-large') {
    throw new GuideModeError(
      'guide-too-large',
      path,
      `Guide ${path} is too large (${formatBytes(read.size)}, over the ` +
        `${formatBytes(MAX_GUIDE_BYTES)} guide budget).`
    );
  }
  if (read.kind === 'not-regular') {
    throw new GuideModeError(
      'unreadable-guide',
      path,
      `Cannot read guide ${path}: not a regular file.`
    );
  }

  const result = await parseGuideXml(read.content.toString('utf-8').replace(/^\uFEFF/, ''));
  checkLoadingCancelled(options.signal);
  if (result.ok === false) {
    throw new GuideModeError('invalid-guide', path, `Invalid guide ${path}: ${result.reason}`);
  }
  return result.guide;
}

const SHA256_HEX = /^[0-9a-f]{64}$/;
const UNCOMMITTED_FLAGS = new Set(['--staged', '--cached']);
const REGENERATE = 'regenerate the guide with the self-review-guide skill';

/** Which diff the guide pins, from its provenance attributes alone. */
export function classifyGuideSource(guide: ReviewGuide, guidePath: string): GuideSource {
  const provenance = guide.provenance ?? {};
  const source =
    provenance.remoteUrl !== undefined ||
    provenance.remoteForge !== undefined ||
    provenance.remoteBaseSha !== undefined ||
    provenance.remoteHeadSha !== undefined
      ? classifyRemote(provenance, guidePath)
      : classifyLocal(provenance, guidePath);
  const flags = checkLabel(provenance.gitDiffArgs, guidePath);
  if (source.kind === 'local-uncommitted') {
    // The label's revision is display-only; pinning the base makes `--staged <base>` compare the
    // index and a bare `<base>` compare the working tree against the commit the guide recorded.
    source.diffArgs = [...flags, source.baseSha];
  }
  return source;
}

function classifyRemote(provenance: GuideProvenance, guidePath: string): GuideSource {
  const { remoteUrl, remoteForge, remoteBaseSha, remoteHeadSha } = provenance;
  if (
    remoteUrl === undefined ||
    remoteForge === undefined ||
    remoteBaseSha === undefined ||
    remoteHeadSha === undefined
  ) {
    const missing = Object.entries({
      'remote-url': remoteUrl,
      'remote-forge': remoteForge,
      'remote-base-sha': remoteBaseSha,
      'remote-head-sha': remoteHeadSha,
    }).filter(([, value]) => value === undefined);
    throw missingProvenance(guidePath, missing.map(([name]) => name).join(', '));
  }
  if (
    provenance.baseSha !== undefined ||
    provenance.headSha !== undefined ||
    provenance.diffFingerprint !== undefined
  ) {
    throw invalidProvenance(guidePath, 'it mixes remote-* with base-sha/head-sha/diff-fingerprint');
  }
  // The XSD types remote SHAs as plain strings, like review XML v3.
  requireSha(guidePath, 'remote-base-sha', remoteBaseSha, FULL_COMMIT_SHA);
  requireSha(guidePath, 'remote-head-sha', remoteHeadSha, FULL_COMMIT_SHA);
  return {
    kind: 'remote',
    url: remoteUrl,
    forge: remoteForge,
    baseSha: remoteBaseSha,
    headSha: remoteHeadSha,
  };
}

function classifyLocal(provenance: GuideProvenance, guidePath: string): GuideSource {
  const { baseSha, headSha, diffFingerprint, repository } = provenance;
  if (baseSha === undefined) {
    const needs =
      headSha === undefined && diffFingerprint === undefined
        ? 'base-sha with head-sha or diff-fingerprint, or the remote-* attributes'
        : 'base-sha';
    throw missingProvenance(guidePath, needs);
  }
  requireSha(guidePath, 'base-sha', baseSha, FULL_COMMIT_SHA);
  if (headSha !== undefined && diffFingerprint !== undefined) {
    throw invalidProvenance(guidePath, 'it has both head-sha and diff-fingerprint');
  }
  const withRepository = repository === undefined ? {} : { repository };
  if (headSha !== undefined) {
    requireSha(guidePath, 'head-sha', headSha, FULL_COMMIT_SHA);
    return { kind: 'local-committed', baseSha, headSha, ...withRepository };
  }
  if (diffFingerprint === undefined) {
    throw missingProvenance(guidePath, 'head-sha or diff-fingerprint');
  }
  requireSha(guidePath, 'diff-fingerprint', diffFingerprint, SHA256_HEX);
  return {
    kind: 'local-uncommitted',
    baseSha,
    fingerprint: diffFingerprint,
    diffArgs: [],
    ...withRepository,
  };
}

/**
 * Plain revision labels only: at most two revisions (a range counts as two) and, with at most
 * one revision, `--staged`/`--cached`. Returns those flags.
 */
function checkLabel(label: string | undefined, guidePath: string): string[] {
  if (label === undefined) return [];
  const refuse = (why: string) =>
    new GuideModeError(
      'unsupported-label',
      guidePath,
      `Refusing guide ${guidePath}: git-diff-args ${JSON.stringify(label)} ${why}; guide mode ` +
        `supports plain revisions, ranges and --staged/--cached only, so ${REGENERATE}.`
    );
  if (gitDiffArgsSyntaxError(label) !== null) throw refuse('cannot be split into arguments');

  const flags: string[] = [];
  let revisions = 0;
  for (const token of tokenizeGitDiffArgs(label)) {
    if (UNCOMMITTED_FLAGS.has(token)) flags.push(token);
    else if (token.startsWith('-')) throw refuse(`contains the option ${JSON.stringify(token)}`);
    else revisions += token.includes('..') ? 2 : 1;
  }
  if (revisions > 2 || (flags.length > 0 && revisions > 1)) {
    throw refuse('names more than one comparison or a pathspec');
  }
  return flags;
}

/** Throws `invalid-provenance` unless `value` is a full lowercase commit object name. */
export function requireCommitSha(guidePath: string, name: string, value: string): void {
  requireSha(guidePath, name, value, FULL_COMMIT_SHA);
}

function requireSha(guidePath: string, name: string, value: string, pattern: RegExp): void {
  if (!pattern.test(value)) {
    throw invalidProvenance(guidePath, `${name} is not a lowercase hex object name`);
  }
}

function missingProvenance(guidePath: string, needs: string): GuideModeError {
  return new GuideModeError(
    'missing-provenance',
    guidePath,
    `Guide ${guidePath} does not pin its diff (missing ${needs}); ${REGENERATE}.`
  );
}

function invalidProvenance(guidePath: string, why: string): GuideModeError {
  return new GuideModeError(
    'invalid-provenance',
    guidePath,
    `Guide ${guidePath} has unusable provenance (${why}); ${REGENERATE}.`
  );
}
