import React, { type ComponentProps } from 'react';
import { ConfigProvider } from './context/ConfigContext';
import { ReviewProvider } from './context/ReviewContext';

/** A review with the real providers and the default configuration. */
export function ReviewTestProviders(props: ComponentProps<typeof ReviewProvider>) {
  return (
    <ConfigProvider>
      <ReviewProvider {...props} />
    </ConfigProvider>
  );
}
