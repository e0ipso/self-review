import React, { type ComponentPropsWithoutRef } from 'react';
import type { ExtraProps } from 'react-markdown';
import { usePlatform } from '../context/PlatformContext';

/** Keep the live browser review open when a link leaves the current document. */
export function ReviewedLink({
  href,
  node: _node,
  ...props
}: ComponentPropsWithoutRef<'a'> & ExtraProps) {
  const platform = usePlatform();
  const url = href?.trim() ?? '';
  const scheme = /^[a-z][a-z\d+.-]*:/i.exec(url)?.[0].toLowerCase();
  const separateTab =
    platform === 'web' &&
    url !== '' &&
    !url.startsWith('#') &&
    (scheme === undefined || scheme === 'http:' || scheme === 'https:');
  return (
    <a
      {...props}
      href={href || undefined}
      target={separateTab ? '_blank' : undefined}
      rel={separateTab ? 'noopener noreferrer' : undefined}
    />
  );
}
