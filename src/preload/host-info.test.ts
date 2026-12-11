import { expect, it } from 'vitest';
import { createDesktopHostInfo } from './host-info';

it('maps macOS to darwin and every other desktop to the Linux chrome', () => {
  expect(createDesktopHostInfo('darwin')).toEqual({ platform: 'darwin' });
  expect(createDesktopHostInfo('linux')).toEqual({ platform: 'linux' });
  expect(createDesktopHostInfo('freebsd')).toEqual({ platform: 'linux' });
});
