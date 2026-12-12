import React, { type ReactNode } from 'react';
import { ConfigProvider } from '../context/ConfigContext';
import { PlatformProvider, type ReviewPlatform } from '../context/PlatformContext';

/**
 * Design-token scope for host screens shown before or instead of a review (connecting,
 * failed, saved). It follows the system appearance, since no review configuration exists yet.
 */
export function ReviewSurface({
  platform = 'web',
  children,
}: {
  platform?: ReviewPlatform;
  children: ReactNode;
}) {
  return (
    <PlatformProvider platform={platform}>
      <ConfigProvider>{children}</ConfigProvider>
    </PlatformProvider>
  );
}
