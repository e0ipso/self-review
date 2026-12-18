// packages/core/src/guide-mode.ts
// Guide mode: a lone guide path on the command line names the diff to review. Shared by desktop
// and serve; failures are typed GuideModeErrors and nothing here calls `process.exit`.

import { open, stat } from 'fs/promises';
import { resolve } from 'path';
import { READ_FLAGS, readFileWithinBudget, readIntoAsync } from './bounded-read';
import { FULL_COMMIT_SHA } from './commit-sha';
import { isCommandCancelled } from './forge-provider';
import { gitDiffArgsSyntaxError, tokenizeGitDiffArgs } from './git-argument-text';
import { classifyGitDiffArgs, parseGitDiffArgs } from './git-argument-policy';
import { parseGuideXml } from './guide-parser';
import { formatBytes, MAX_GUIDE_BYTES } from './input-budgets';
import { checkLoadingCancelled } from './local-loading-lifetime';
import type { RemoteForge, ReviewGuide } from './types';

const GUIDE_NAMESPACE = 'urn:self-review-guide:v2';
/** Enough for a declaration, a licence comment and the root start tag. */
const GUIDE_SNIFF_BYTES = 4 * 1024;

export type GuideModeErrorCode =
  | 'invalid-guide'
  | 'guide-too-large'
  | 'unreadable-guide'
  | 'missing-provenance'
  | 'invalid-provenance'
  | 'unsupported-label'
  | 'extra-arguments'
  | 'guide-is-output'
  | 'commits-not-found';

/** One actionable line that names the guide; hosts map `code` to their exit status. */
export class GuideModeError extends Error {
  constructor(
    readonly code: GuideModeErrorCode,
    readonly guidePath: string,
    message: string
  ) {
    super(message.replace(/\s*[\r\n]+\s*/g, ' '));
    this.name = 'GuideModeError';
  }
}

export type GuideInvocation = { kind: 'legacy' } | { kind: 'guide'; path: string };

/** Reads up to `maxBytes` of a regular file without blocking on a FIFO; null for non-files. */
export interface GuidePrefixProbe {
  readPrefix(
    path: string,
    maxBytes: number,
    options?: { signal?: AbortSignal }
  ): Promise<Buffer | null>;
}

export interface DetectGuideInvocationOptions {
  /** Resolves a relative positional. Defaults to process.cwd(). */
  cwd?: string;
  probe?: GuidePrefixProbe;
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
      if (!(await handle.stat()).isFile()) return null;
      const buffer = Buffer.alloc(maxBytes);
      return buffer.subarray(0, await readIntoAsync(handle, buffer, 0, maxBytes, options.signal));
    } finally {
      await handle.close();
    }
  },
};

/**
 * Guide mode only for exactly one positional before `--`, naming a regular file whose root
 * element is in the guide namespace. A detected guide with any other argument is refused.
 */
export async function detectGuideInvocation(
  argsBeforeDashDash: readonly string[],
  argsAfterDashDash: readonly string[],
  options: DetectGuideInvocationOptions = {}
): Promise<GuideInvocation> {
  checkLoadingCancelled(options.signal);
  const { positionalIndices } = classifyGitDiffArgs([...argsBeforeDashDash]);
  if (positionalIndices.length !== 1) return { kind: 'legacy' };

  const positional = argsBeforeDashDash[positionalIndices[0]];
  const path = resolve(options.cwd ?? process.cwd(), positional);
  if (!(await sniffGuide(path, options))) return { kind: 'legacy' };

  if (argsBeforeDashDash.length !== 1 || argsAfterDashDash.length > 0) {
    throw new GuideModeError(
      'extra-arguments',
      path,
      `Refusing guide ${path}: a guide defines its own diff, so pass it as the only argument ` +
        `(use \`-- ${positional}\` to review the file itself).`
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
  const split = separatorIndex ?? gitDiffArgs.length;
  return detectGuideInvocation(gitDiffArgs.slice(0, split), gitDiffArgs.slice(split + 1), options);
}

async function sniffGuide(path: string, options: DetectGuideInvocationOptions): Promise<boolean> {
  try {
    const prefix = await (options.probe ?? nativePrefixProbe).readPrefix(path, GUIDE_SNIFF_BYTES, {
      signal: options.signal,
    });
    checkLoadingCancelled(options.signal);
    return prefix !== null && rootIsInGuideNamespace(prefix);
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
function rootIsInGuideNamespace(prefix: Buffer): boolean {
  let text = prefix.toString('utf-8').replace(/^\uFEFF/, '');
  for (;;) {
    text = text.trimStart();
    const close = text.startsWith('<?') ? '?>' : text.startsWith('<!--') ? '-->' : null;
    if (close === null) break;
    const end = text.indexOf(close);
    if (end === -1) return false;
    text = text.slice(end + close.length);
  }

  const tag = ROOT_START_TAG.exec(text);
  if (!tag) return false;
  const declaration = tag[1] ? `xmlns:${tag[1]}` : 'xmlns';
  for (const attribute of tag[2].matchAll(ATTRIBUTE)) {
    if (attribute[1] === declaration) return (attribute[2] ?? attribute[3]) === GUIDE_NAMESPACE;
  }
  return false;
}

/**
 * Reads the guide once within {@link MAX_GUIDE_BYTES} and validates it against the XSD. Refuses a
 * guide that is also the review output, which publishing would overwrite.
 */
export async function loadGuideDocument(
  path: string,
  options: { signal?: AbortSignal; outputPath?: string } = {}
): Promise<ReviewGuide> {
  const fail = (code: GuideModeErrorCode, message: string) =>
    new GuideModeError(code, path, message);
  if (options.outputPath !== undefined && (await isSameFile(path, options.outputPath))) {
    throw fail(
      'guide-is-output',
      `Refusing guide ${path}: it is also the review output path; pass a different -o <file>.`
    );
  }
  let read;
  try {
    read = await readFileWithinBudget(path, MAX_GUIDE_BYTES, options);
  } catch (error) {
    if (isCommandCancelled(error)) throw error;
    checkLoadingCancelled(options.signal);
    const code = (error as NodeJS.ErrnoException).code ?? 'unknown error';
    throw fail('unreadable-guide', `Cannot read guide ${path} (${code}).`);
  }
  if (read.kind === 'too-large') {
    throw fail(
      'guide-too-large',
      `Guide ${path} is too large (${formatBytes(read.size)}, over the ` +
        `${formatBytes(MAX_GUIDE_BYTES)} guide budget).`
    );
  }
  if (read.kind === 'not-regular') {
    throw fail('unreadable-guide', `Cannot read guide ${path}: not a regular file.`);
  }

  const result = await parseGuideXml(read.content.toString('utf-8').replace(/^\uFEFF/, ''));
  checkLoadingCancelled(options.signal);
  if (result.ok === false) throw fail('invalid-guide', `Invalid guide ${path}: ${result.reason}`);
  return result.guide;
}

async function isSameFile(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([stat(a), stat(b)].map(p => p.catch(() => null)));
  return x !== null && y !== null && x.dev === y.dev && x.ino === y.ino;
}

const SHA256_HEX = /^[0-9a-f]{64}$/;
const REGENERATE = 'regenerate the guide with the self-review-guide skill';

/** Which diff the guide pins, from its provenance attributes alone. */
export function classifyGuideSource(guide: ReviewGuide, guidePath: string): GuideSource {
  const p = guide.provenance ?? {};
  const missing = (needs: string) =>
    new GuideModeError(
      'missing-provenance',
      guidePath,
      `Guide ${guidePath} does not pin its diff (missing ${needs}); ${REGENERATE}.`
    );
  const invalid = (why: string) => invalidProvenance(guidePath, why);
  const sha = (name: string, value: string, pattern = FULL_COMMIT_SHA) => {
    if (!pattern.test(value)) throw invalid(`${name} is not a lowercase hex object name`);
    return value;
  };

  const remote = {
    'remote-url': p.remoteUrl,
    'remote-forge': p.remoteForge,
    'remote-base-sha': p.remoteBaseSha,
    'remote-head-sha': p.remoteHeadSha,
  };
  const absent = Object.keys(remote).filter(
    name => remote[name as keyof typeof remote] === undefined
  );
  if (absent.length < 4) {
    if (absent.length > 0) throw missing(absent.join(', '));
    if ((p.baseSha ?? p.headSha ?? p.diffFingerprint) !== undefined) {
      throw invalid('it mixes remote-* with base-sha/head-sha/diff-fingerprint');
    }
    checkLabel(p.gitDiffArgs, guidePath);
    return {
      kind: 'remote',
      url: p.remoteUrl!,
      forge: p.remoteForge!,
      // The XSD types remote SHAs as plain strings, like review XML v3.
      baseSha: sha('remote-base-sha', p.remoteBaseSha!),
      headSha: sha('remote-head-sha', p.remoteHeadSha!),
    };
  }

  const { baseSha, headSha, diffFingerprint, repository } = p;
  if (baseSha === undefined) {
    throw missing('base-sha with head-sha or diff-fingerprint, or the remote-* attributes');
  }
  sha('base-sha', baseSha);
  if (headSha !== undefined && diffFingerprint !== undefined) {
    throw invalid('it has both head-sha and diff-fingerprint');
  }
  const flags = checkLabel(p.gitDiffArgs, guidePath);
  const withRepository = repository === undefined ? {} : { repository };
  if (headSha !== undefined) {
    return {
      kind: 'local-committed',
      baseSha,
      headSha: sha('head-sha', headSha),
      ...withRepository,
    };
  }
  if (diffFingerprint === undefined) throw missing('head-sha or diff-fingerprint');
  return {
    kind: 'local-uncommitted',
    baseSha,
    fingerprint: sha('diff-fingerprint', diffFingerprint, SHA256_HEX),
    // The label's revision is display-only; pinning the base makes `--staged <base>` compare the
    // index and a bare `<base>` compare the working tree against the recorded commit.
    diffArgs: [...flags, baseSha],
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
    if (token === '--staged' || token === '--cached') flags.push(token);
    else if (token.startsWith('-')) throw refuse(`contains the option ${JSON.stringify(token)}`);
    else if (/[*?[]/.test(token)) throw refuse(`contains the pathspec ${JSON.stringify(token)}`);
    else revisions += token.includes('..') ? 2 : 1;
  }
  if (revisions > 2 || (flags.length > 0 && revisions > 1)) {
    throw refuse('names more than one comparison or a pathspec');
  }
  return flags;
}

/** Throws `invalid-provenance` unless `value` is a full lowercase commit object name. */
export function requireCommitSha(guidePath: string, name: string, value: string): void {
  if (!FULL_COMMIT_SHA.test(value)) {
    throw invalidProvenance(guidePath, `${name} is not a lowercase hex object name`);
  }
}

function invalidProvenance(guidePath: string, why: string): GuideModeError {
  return new GuideModeError(
    'invalid-provenance',
    guidePath,
    `Guide ${guidePath} has unusable provenance (${why}); ${REGENERATE}.`
  );
}
