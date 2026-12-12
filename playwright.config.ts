import { defineConfig } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const bddTestDir = defineBddConfig({
  features: 'tests/features/**/*.feature',
  steps: 'tests/steps/**/*.ts',
  outputDir: '.features-gen/electron',
});

const webappBddTestDir = defineBddConfig({
  features: 'tests/webapp-features/**/*.feature',
  steps: 'tests/webapp-steps/**/*.ts',
  outputDir: '.features-gen/webapp',
});

export default defineConfig({
  retries: process.env.CI ? 2 : 1,
  workers: 1,
  projects: [
    {
      name: 'electron',
      testDir: bddTestDir,
      timeout: process.env.CI ? 90_000 : 30_000,
      use: {
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
      },
    },
    {
      name: 'e2e',
      testDir: webappBddTestDir,
      timeout: 60_000,
      use: {
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
      },
    },
    {
      // Serve mode: the built executable run as an ordinary child process,
      // driven through a browser, asserted on the document it writes. Its own
      // project because it needs neither the Electron package nor the webapp
      // fixture server — only `packages/serve/dist`.
      name: 'serve',
      testDir: 'tests/serve',
      timeout: 120_000,
      use: {
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
      },
    },
    {
      // Screenshot regression tests over the webapp harness and serve. Baselines are
      // rendered in the Playwright Docker image; run through
      // `npm run test:visual` so fonts match CI.
      name: 'visual',
      testDir: 'tests/visual',
      timeout: 120_000,
      retries: 0,
      snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
      expect: {
        toHaveScreenshot: {
          animations: 'disabled',
          caret: 'hide',
          scale: 'css',
          // Same image, same pixels: a small per-pixel threshold still catches token changes.
          threshold: 0.05,
          maxDiffPixelRatio: 0.001,
        },
      },
      use: {
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        // Jumps to a file scroll instantly, so every capture starts at the same offset.
        contextOptions: { reducedMotion: 'reduce' },
        trace: 'retain-on-failure',
      },
    },
    {
      name: 'recording',
      testDir: 'tests/recording',
      timeout: 120_000,
    },
    {
      name: 'screenshots',
      testDir: 'tests/screenshots',
      timeout: 120_000,
    },
    {
      name: 'ui-gallery',
      testDir: 'tests/ui-gallery',
      timeout: 120_000,
      retries: 0,
    },
  ],
});
