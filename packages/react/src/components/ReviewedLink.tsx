import React, { type ComponentPropsWithoutRef } from 'react';
import type { ExtraProps } from 'react-markdown';
import { usePlatform } from '../context/PlatformContext';

/** Leave the live browser review open when following an external document. */
export function ReviewedLink({
  href,
  node: _node,
  ...props
}: ComponentPropsWithoutRef<'a'> & ExtraProps) {
  const platform = usePlatform();
  const separateTab = platform === 'web' && /^(?:https?:)?\/\//i.test(href ?? '');
  return (
    <a
      {...props}
      href={href || undefined}
      target={separateTab ? '_blank' : undefined}
      rel={separateTab ? 'noopener noreferrer' : undefined}
    />
  );
}
