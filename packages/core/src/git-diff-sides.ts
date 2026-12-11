import { parseGitDiffArgs } from './git-argument-policy';

/** One side as the arguments describe it, before resolution; `implicit` is the HEAD git assumes. */
export type GitDiffSideSpec =
  | { kind: 'working-tree' }
  | { kind: 'index' }
  | { kind: 'revision'; rev: string; implicit: boolean }
  | { kind: 'merge-base'; left: string; right: string }
  | { kind: 'unknown'; reason: string };

export interface GitDiffSides {
  oldSide: GitDiffSideSpec;
  newSide: GitDiffSideSpec;
}

const WORKING_TREE: GitDiffSideSpec = { kind: 'working-tree' };
const INDEX: GitDiffSideSpec = { kind: 'index' };
const HEAD: GitDiffSideSpec = { kind: 'revision', rev: 'HEAD', implicit: true };

function revision(rev: string): GitDiffSideSpec {
  return rev === '' ? HEAD : { kind: 'revision', rev, implicit: false };
}

function mergeBase(left: string, right: string): GitDiffSideSpec {
  return { kind: 'merge-base', left: left || 'HEAD', right: right || 'HEAD' };
}

function unknownSides(reason: string): GitDiffSides {
  return { oldSide: { kind: 'unknown', reason }, newSide: { kind: 'unknown', reason } };
}

/**
 * The two snapshots a `git diff` argv compares. Pure: runs no git and checks no revision.
 * Uses the classifier's arity rules, so `-S --cached` is not a flag. `--no-index`, three
 * or more revisions and `--cached` with a range are `unknown`.
 */
export function describeGitDiffSides(argv: readonly string[]): GitDiffSides {
  const parsed = parseGitDiffArgs(argv);
  const names = new Set(parsed.options.map(option => option.name));
  if (names.has('--no-index')) return unknownSides('--no-index compares paths, not snapshots');
  const revs = parsed.positionalIndices
    .filter(index => parsed.separatorIndex === null || index < parsed.separatorIndex)
    .map(index => argv[index]);
  const cached = names.has('--cached') || names.has('--staged');
  const reverse = names.has('-R');
  const useMergeBase = names.has('--merge-base');

  const sides = describeRevisionSides(revs, cached, useMergeBase);
  return reverse ? { oldSide: sides.newSide, newSide: sides.oldSide } : sides;
}

function describeRevisionSides(
  revs: readonly string[],
  cached: boolean,
  useMergeBase: boolean
): GitDiffSides {
  if (revs.length === 0) {
    if (useMergeBase) return unknownSides('--merge-base requires a revision');
    return cached ? { oldSide: HEAD, newSide: INDEX } : { oldSide: INDEX, newSide: WORKING_TREE };
  }

  if (revs.length === 1) {
    const rev = revs[0];
    const symmetric = rev.indexOf('...');
    if (symmetric !== -1) {
      if (cached) return unknownSides('--cached does not accept a revision range');
      const left = rev.slice(0, symmetric);
      const right = rev.slice(symmetric + 3);
      return { oldSide: mergeBase(left, right), newSide: revision(right) };
    }
    const range = rev.indexOf('..');
    if (range !== -1) {
      if (cached) return unknownSides('--cached does not accept a revision range');
      return { oldSide: revision(rev.slice(0, range)), newSide: revision(rev.slice(range + 2)) };
    }
    const oldSide = useMergeBase ? mergeBase(rev, 'HEAD') : revision(rev);
    return { oldSide, newSide: cached ? INDEX : WORKING_TREE };
  }

  if (revs.length === 2) {
    if (cached) return unknownSides('--cached does not accept two revisions');
    const [left, right] = revs;
    return {
      oldSide: useMergeBase ? mergeBase(left, right) : revision(left),
      newSide: revision(right),
    };
  }

  return unknownSides(`a combined diff of ${revs.length} revisions has no single old side`);
}
