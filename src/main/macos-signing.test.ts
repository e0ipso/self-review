import { expect, it } from 'vitest';
import { existsSync, readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse } from 'yaml';
import { macosSigningOptions } from '../../macos-signing';

const credentials = {
  SELF_REVIEW_MAC_RELEASE: '1',
  APPLE_SIGNING_IDENTITY: 'Developer ID Application: Example (TEAM)',
  APPLE_SIGNING_KEYCHAIN: '/temporary/signing.keychain-db',
  APPLE_ID: 'example@example.test',
  APPLE_APP_SPECIFIC_PASSWORD: 'test-only',
  APPLE_TEAM_ID: 'TEAM',
};
it('leaves unsigned development usable and requires complete credentials for macOS releases', () => {
  expect(macosSigningOptions('linux', {})).toEqual({});
  expect(macosSigningOptions('darwin', {})).toEqual({});
  expect(() => macosSigningOptions('linux', credentials)).toThrow(/requires macOS/);
  for (const name of Object.keys(credentials).filter(name => name !== 'SELF_REVIEW_MAC_RELEASE')) {
    expect(() => macosSigningOptions('darwin', { ...credentials, [name]: '' })).toThrow(name);
  }
  expect(() =>
    macosSigningOptions('darwin', { ...credentials, APPLE_SIGNING_IDENTITY: '-' })
  ).toThrow(/Developer ID/);
  const options = macosSigningOptions('darwin', credentials);
  expect(options.osxNotarize).toEqual({
    appleId: credentials.APPLE_ID,
    appleIdPassword: credentials.APPLE_APP_SPECIFIC_PASSWORD,
    teamId: credentials.APPLE_TEAM_ID,
  });
  expect(options.osxSign).toMatchObject({
    identity: credentials.APPLE_SIGNING_IDENTITY,
    keychain: credentials.APPLE_SIGNING_KEYCHAIN,
    preAutoEntitlements: false,
  });
  if (!options.osxSign || options.osxSign === true)
    throw new Error('Missing signing configuration');
  const perFile = options.osxSign.optionsForFile!('Self Review.app');
  expect(perFile.hardenedRuntime).toBe(true);
  expect(readFileSync(perFile.entitlements as string, 'utf8')).toContain(
    'com.apple.security.cs.allow-jit'
  );
  expect(readFileSync(perFile.entitlements as string, 'utf8')).not.toMatch(
    /camera|audio|usb|disable-library|unsigned-executable/
  );
});

interface Step {
  name?: string;
  run?: string;
  uses?: string;
  env?: Record<string, string>;
  if?: string;
}
interface Job {
  environment?: string;
  needs?: string;
  steps: Step[];
}
const workflow = parse(readFileSync(resolve('.github/workflows/release-darwin.yml'), 'utf8')) as {
  jobs: { build: Job; upload: Job };
};
const steps = workflow.jobs.build.steps;
const stepIndex = (name: string): number => steps.findIndex(step => step.name === name);
const script = (name: string): string => steps[stepIndex(name)]?.run ?? 'exit 99';
const verification = script('Verify the archive contents');
const certificateImport = script('Import the signing certificate');
const keychainCleanup = script('Delete the signing keychain');

it('signs releases with Apple secrets scoped to the macOS build job', () => {
  const { build, upload } = workflow.jobs;
  expect(build.environment).toBe('macos-signing');
  expect(upload.environment).toBeUndefined();
  expect(upload.needs).toBe('build');
  expect(JSON.stringify(upload)).not.toMatch(/(secrets|vars)\.APPLE_/);

  const signedBuild = steps[stepIndex('Build signed macOS package')];
  expect(signedBuild.run).toBe('npm run make');
  expect(signedBuild.env?.SELF_REVIEW_MAC_RELEASE).toBe('1');
  // The import step supplies the keychain through GITHUB_ENV; the build gets the rest.
  expect(
    Object.keys(signedBuild.env ?? {})
      .concat('APPLE_SIGNING_KEYCHAIN')
      .sort()
  ).toEqual(Object.keys(credentials).sort());
  const publicValues = ['APPLE_SIGNING_IDENTITY', 'APPLE_TEAM_ID'];
  for (const [name, value] of Object.entries(signedBuild.env ?? {})) {
    if (name === 'SELF_REVIEW_MAC_RELEASE') continue;
    const source = publicValues.includes(name) ? 'vars' : 'secrets';
    expect(value).toBe(`\${{ ${source}.${name} }}`);
  }

  const order = [
    'Build workspace packages',
    'Import the signing certificate',
    'Build signed macOS package',
    'Verify the archive contents',
  ].map(stepIndex);
  const uploadAt = steps.findIndex(step => step.uses?.startsWith('actions/upload-artifact@'));
  expect(order.every(index => index >= 0)).toBe(true);
  expect([...order, uploadAt]).toEqual([...order, uploadAt].sort((a, b) => a - b));
  expect(steps[uploadAt].if).toBeUndefined();
  expect(stepIndex('Delete the signing keychain')).toBe(steps.length - 1);
  expect(steps[steps.length - 1].if).toBe('always()');

  for (const step of steps.filter(step => step.run)) {
    expect(step.run).not.toContain('${{');
    expect(spawnSync('bash', ['-n'], { input: step.run, encoding: 'utf8' }).status).toBe(0);
  }
});

function withStubs(
  stubs: Record<string, string>,
  test: (root: string, run: (script: string, env?: Record<string, string>) => number) => void
): void {
  const root = mkdtempSync(join(tmpdir(), 'macos-release-'));
  try {
    mkdirSync(join(root, 'bin'));
    for (const [tool, body] of Object.entries(stubs)) {
      writeFileSync(join(root, 'bin', tool), `#!/bin/bash\nset -e\n${body}\n`, { mode: 0o700 });
    }
    test(root, (script, env = {}) => {
      const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
        cwd: root,
        env: {
          ...process.env,
          PATH: `${root}/bin:${process.env.PATH}`,
          HOME: root,
          RUNNER_TEMP: root,
          GITHUB_ENV: join(root, 'github-env'),
          ...env,
        },
        encoding: 'utf8',
      });
      return result.status ?? -1;
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const securityStub = `printf '%s\\n' "$*" >> "$RUNNER_TEMP/security.log"
if [ "$1" = import ]; then cp "$2" "$RUNNER_TEMP/imported.p12"; fi
if [ "$1" = "$FAIL_SECURITY" ]; then exit 1; fi`;
const certificateSecrets = {
  CERTIFICATE_P12_BASE64: Buffer.from('controlled certificate').toString('base64'),
  CERTIFICATE_PASSWORD: 'test-only',
};

it.each([
  ['CERTIFICATE_P12_BASE64', certificateSecrets.CERTIFICATE_PASSWORD],
  ['CERTIFICATE_PASSWORD', certificateSecrets.CERTIFICATE_P12_BASE64],
])('refuses to import a certificate when %s is missing', (missing, present) => {
  withStubs({ security: securityStub, openssl: 'echo keychain-password' }, (root, run) => {
    const other =
      missing === 'CERTIFICATE_PASSWORD' ? 'CERTIFICATE_P12_BASE64' : 'CERTIFICATE_PASSWORD';
    expect(run(certificateImport, { [missing]: '', [other]: present })).toBe(1);
    expect(existsSync(join(root, 'security.log'))).toBe(false);
  });
});

it('imports the certificate into a temporary keychain and exports its path', () => {
  withStubs({ security: securityStub, openssl: 'echo keychain-password' }, (root, run) => {
    expect(run(certificateImport, certificateSecrets)).toBe(0);
    const keychain = join(root, 'self-review-signing.keychain-db');
    expect(readFileSync(join(root, 'imported.p12'), 'utf8')).toBe('controlled certificate');
    expect(existsSync(join(root, 'self-review-signing.p12'))).toBe(false);
    const log = readFileSync(join(root, 'security.log'), 'utf8');
    expect(log).toContain(`create-keychain -p keychain-password ${keychain}`);
    expect(log).toContain(`-k ${keychain} -P test-only -f pkcs12 -T /usr/bin/codesign`);
    expect(log).toContain(`list-keychains -d user -s ${keychain}`);
    expect(readFileSync(join(root, 'github-env'), 'utf8')).toBe(
      `APPLE_SIGNING_KEYCHAIN=${keychain}\n`
    );
  });
});

it('removes the decoded certificate when the import fails', () => {
  withStubs({ security: securityStub, openssl: 'echo keychain-password' }, (root, run) => {
    expect(run(certificateImport, { ...certificateSecrets, FAIL_SECURITY: 'import' })).not.toBe(0);
    expect(existsSync(join(root, 'self-review-signing.p12'))).toBe(false);
    expect(existsSync(join(root, 'github-env'))).toBe(false);
  });
});

it.each([true, false])('deletes the signing keychain when it exists: %s', exists => {
  withStubs({ security: securityStub }, (root, run) => {
    const keychain = join(root, 'self-review-signing.keychain-db');
    if (exists) writeFileSync(keychain, 'keychain');
    writeFileSync(join(root, 'self-review-signing.p12'), 'certificate');
    expect(run(keychainCleanup)).toBe(0);
    expect(existsSync(join(root, 'self-review-signing.p12'))).toBe(false);
    const log = existsSync(join(root, 'security.log'))
      ? readFileSync(join(root, 'security.log'), 'utf8')
      : '';
    expect(log).toBe(exists ? `delete-keychain ${keychain}\n` : '');
  });
});

const failWhen = (tool: string): string => `if [ "$FIXTURE" = "${tool}" ]; then exit 1; fi`;
const archiveStubs = {
  ditto: `${failWhen('ditto')}
mkdir -p "$4"
if [ "$FIXTURE" != 'missing-application' ]; then cp -R "$FIXTURE_APPS/Self Review.app" "$4/"; fi
if [ "$FIXTURE" = 'multiple-applications' ]; then mkdir -p "$4/Other.app"; fi`,
  plutil: `${failWhen('plutil')}\ntest -f "$6"\nprintf "Self Review\\n"`,
  codesign: `${failWhen('codesign')}\ntest -d "\${@: -1}"`,
  spctl: `${failWhen('spctl')}\ntest -d "\${@: -1}"`,
  xcrun: `${failWhen('stapler')}\ntest "$1 $2" = 'stapler validate'\ntest -d "$3"`,
};

it.each([
  'valid',
  'missing-archive',
  'missing-application',
  'multiple-applications',
  'missing-executable',
  'non-executable',
  'ditto',
  'plutil',
  'codesign',
  'spctl',
  'stapler',
])('validates signed archive contents: %s', fixture => {
  withStubs(archiveStubs, (root, run) => {
    mkdirSync(join(root, 'out/make/zip/darwin/arm64'), { recursive: true });
    if (fixture !== 'missing-archive') {
      writeFileSync(join(root, 'out/make/zip/darwin/arm64/app.zip'), 'controlled archive');
    }
    const app = join(root, 'fixture/Self Review.app/Contents');
    mkdirSync(join(app, 'MacOS'), { recursive: true });
    writeFileSync(join(app, 'Info.plist'), 'controlled plist');
    if (fixture !== 'missing-executable') {
      writeFileSync(join(app, 'MacOS/Self Review'), '#!/bin/sh\nexit 0\n', {
        mode: fixture === 'non-executable' ? 0o600 : 0o700,
      });
    }
    expect(run(verification, { FIXTURE: fixture, FIXTURE_APPS: join(root, 'fixture') })).toBe(
      fixture === 'valid' ? 0 : 1
    );
  });
});
