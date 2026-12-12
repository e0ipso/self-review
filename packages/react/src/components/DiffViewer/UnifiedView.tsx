import React from 'react';
import { RawDiffView } from './RawDiffView';
import type { RawViewProps } from './raw-view-props';

export type UnifiedViewProps = RawViewProps;

export default function UnifiedView(props: UnifiedViewProps) {
  return <RawDiffView layout='unified' {...props} />;
}
