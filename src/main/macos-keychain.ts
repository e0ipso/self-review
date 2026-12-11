/**
 * Keep Chromium's storage key out of the macOS login Keychain. The app stores no credentials, and
 * a change of code signature makes the real Keychain ask for the login password. Must run before
 * `app.whenReady()`.
 */
export function useMockKeychain(
  commandLine: Pick<Electron.CommandLine, 'appendSwitch'>,
  platform: NodeJS.Platform = process.platform
): void {
  if (platform === 'darwin') commandLine.appendSwitch('use-mock-keychain');
}
