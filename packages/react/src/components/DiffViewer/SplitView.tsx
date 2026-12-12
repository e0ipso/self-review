import React from 'react';
import { RawDiffView } from './RawDiffView';
import type { RawViewProps } from './raw-view-props';

export type SplitViewProps = RawViewProps;

export default function SplitView(props: SplitViewProps) {
  return <RawDiffView layout='split' {...props} />;
}
