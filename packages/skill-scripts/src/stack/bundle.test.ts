import { spawnSync } from 'child_process';
import { copyFileSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { build } from 'tsup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  GUIDE_BUNDLE_FILE,
  GUIDE_BUNDLE_OUT_DIR,
  guideBundleOptions,
  STACK_BUNDLE_FILE,
  STACK_BUNDLE_OUT_DIR,
  stackBundleOptions,
} from '../../tsup.config';
import { gitSync, withoutGitRepoEnv } from '../../../core/src/test-support/git-env';
import { loadFingerprintedLocalReview } from '../../../core/src/guide-local';
import { createDefaultConfig } from '../../../config/src/index';

const PACKAGE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const COMMITTED_BUNDLE = path.join(PACKAGE_DIR, STACK_BUNDLE_OUT_DIR, STACK_BUNDLE_FILE);
const COMMITTED_GUIDE_BUNDLE = path.join(PACKAGE_DIR, GUIDE_BUNDLE_OUT_DIR, GUIDE_BUNDLE_FILE);
const staleMessage = (file: string) =>
  `${file} is stale: run npm run build:skills --workspace @self-review/skill-scripts`;

const scratch: string[] = [];

function scratchDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix));
  scratch.push(dir);
  return dir;
}

function readOrNull(file: string): Buffer | null {
  try {
    return readFileSync(file);
  } catch {
    return null;
  }
}

let originalCwd: string;

beforeAll(() => {
  // tsup resolves the tsconfig and esbuild writes its `// path` comments relative to the
  // working directory, so the fresh build must run where `npm run build:skills` does.
  originalCwd = process.cwd();
  process.chdir(PACKAGE_DIR);
});

afterAll(() => {
  process.chdir(originalCwd);
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

describe('stack.cjs bundle', () => {
  it('matches a fresh build of the source', async () => {
    const outDir = scratchDir('skill-scripts-build-');
    await build({ ...stackBundleOptions(outDir), config: false, silent: true });

    const fresh = readFileSync(path.join(outDir, STACK_BUNDLE_FILE));
    const committed = readOrNull(COMMITTED_BUNDLE);
    expect(committed !== null && fresh.equals(committed), staleMessage(STACK_BUNDLE_FILE)).toBe(
      true
    );
  }, 60_000);

  describe('copied alone outside the repository', () => {
    let bundle: string;
    let repo: string;

    beforeAll(() => {
      bundle = path.join(scratchDir('skill-scripts-bundle-'), STACK_BUNDLE_FILE);
      copyFileSync(COMMITTED_BUNDLE, bundle);
      repo = scratchDir('skill-scripts-repo-');
      gitSync(['init', '-q'], { cwd: repo });
      writeFileSync(path.join(repo, 'file.txt'), 'one\n');
      gitSync(['add', 'file.txt'], { cwd: repo });
      gitSync(
        [
          '-c',
          'user.name=Test',
          '-c',
          'user.email=test@example.com',
          '-c',
          'commit.gpgsign=false',
          'commit',
          '-q',
          '-m',
          'one',
        ],
        { cwd: repo }
      );
      writeFileSync(path.join(repo, 'file.txt'), 'two\n');
      gitSync(['add', 'file.txt'], { cwd: repo });
    });

    function runBundle(args: string[]) {
      return spawnSync(process.execPath, [bundle, ...args], {
        cwd: repo,
        encoding: 'utf-8',
        env: withoutGitRepoEnv(),
      });
    }

    it('resolves a staged diff with no node_modules in reach', () => {
      const result = runBundle(['resolve', '--staged']);

      expect(result.stderr).toBe('');
      expect(result.stdout).toMatch(/^M\tfile\.txt$/m);
      expect(result.status).toBe(0);
    });

    it('refuses an unknown subcommand with usage on stderr', () => {
      const result = runBundle(['frobnicate']);

      expect(result.stdout).toBe('');
      expect(result.stderr).toMatch(/^usage: stack\.cjs /m);
      expect(result.status).toBe(2);
    });
  });
});

describe('fingerprint.cjs bundle', () => {
  it('matches a fresh build of the source', async () => {
    const outDir = scratchDir('skill-scripts-build-');
    await build({ ...guideBundleOptions(outDir), config: false, silent: true });

    const fresh = readFileSync(path.join(outDir, GUIDE_BUNDLE_FILE));
    const committed = readOrNull(COMMITTED_GUIDE_BUNDLE);
    expect(committed !== null && fresh.equals(committed), staleMessage(GUIDE_BUNDLE_FILE)).toBe(
      true
    );
  }, 60_000);

  it('copied alone, prints the base and the fingerprint core computes', async () => {
    const bundle = path.join(scratchDir('skill-scripts-bundle-'), GUIDE_BUNDLE_FILE);
    copyFileSync(COMMITTED_GUIDE_BUNDLE, bundle);
    const home = scratchDir('skill-scripts-home-');
    const repo = realpathSync(scratchDir('skill-scripts-repo-'));
    const commit = ['-c', 'user.name=Test', '-c', 'user.email=test@example.com'];
    gitSync(['init', '-q'], { cwd: repo });
    writeFileSync(path.join(repo, 'file.txt'), 'one\n');
    gitSync(['add', 'file.txt'], { cwd: repo });
    gitSync([...commit, '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'one'], { cwd: repo });
    writeFileSync(path.join(repo, 'file.txt'), 'two\n');
    writeFileSync(path.join(repo, 'untracked.txt'), 'new\n');

    const result = spawnSync(process.execPath, [bundle, '--guide', 'review.guide.xml'], {
      cwd: repo,
      encoding: 'utf-8',
      env: { ...withoutGitRepoEnv(), HOME: home },
    });

    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    const base = gitSync(['rev-parse', 'HEAD'], { cwd: repo }).trim();
    const core = await loadFingerprintedLocalReview([base], createDefaultConfig(), repo, () => {}, {
      fingerprintExclusions: [path.join(repo, 'review.guide.xml'), path.join(repo, 'review.xml')],
    });
    expect(result.stdout).toBe(`base-sha ${base}\ndiff-fingerprint ${core.fingerprint}\n`);
  });
});
