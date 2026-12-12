import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const electronExecutable = require('electron') as string;
const root = resolve(__dirname, '../../.webpack');

export function findElectronBundle(): string | undefined {
  // Forge places packaged output under the architecture and dev output directly under .webpack.
  return [join(root, process.arch, 'main', 'index.js'), join(root, 'main', 'index.js')].find(
    existsSync
  );
}

const containerFlags = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-setuid-sandbox',
  '--disable-gpu',
  '--disable-namespace-sandbox',
];

export function electronArguments(args: string[], flags = containerFlags): string[] {
  const bundle = findElectronBundle();
  if (!bundle) throw new Error(`Cannot find webpack main bundle in ${root}. Run npm run package.`);
  return [...flags, bundle, ...args];
}
