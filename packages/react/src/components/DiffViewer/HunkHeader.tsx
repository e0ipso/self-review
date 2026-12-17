import React from 'react';

export interface HunkHeaderProps {
  header: string;
}

export default function HunkHeader({ header }: HunkHeaderProps) {
  return (
    <div className='hunk-header truncate bg-diff-hunk px-3 font-mono text-caption leading-row text-label-secondary'>
      {header}
    </div>
  );
}
