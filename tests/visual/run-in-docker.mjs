#!/usr/bin/env node
/**
 * Runs the `visual` Playwright project inside the official Playwright image
 * whose version matches the installed @playwright/test, the same image the CI
 * job uses, so fonts and rendering match the committed baselines. Extra
 * arguments go to `playwright test`, for example `--update-snapshots`.
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { version } = createRequire(import.meta.url)('@playwright/test/package.json');
const image = `mcr.microsoft.com/playwright:v${version}-noble`;

const result = spawnSync(
  'docker',
  [
    'run',
    '--rm',
    '--init',
    '--ipc=host',
    '--volume',
    `${root}:${root}`,
    '--workdir',
    root,
    image,
    'sh',
    '-c',
    'npm run build --workspace @self-review/serve && exec npx playwright test --project visual "$@"',
    'self-review-visual',
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' }
);
if (result.error) {
  console.error(`test:visual: could not run docker: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
