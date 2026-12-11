import React from 'react';
import { AlertTriangle } from 'lucide-react';

export interface DiffDiagnosticsProps {
  diagnostics: string[];
  title: string;
}

/** Shown instead of "no changes" or as a banner, so a failed load never reads as an empty review. */
export function DiffDiagnostics({ diagnostics, title }: DiffDiagnosticsProps) {
  if (diagnostics.length === 0) return null;
  return (
    <div
      role='alert'
      data-testid='diff-diagnostics'
      className='rounded-md border border-warning/40 bg-warning/10 p-3 text-body text-label'
    >
      <div className='flex items-center gap-2 font-medium'>
        <AlertTriangle className='size-4 text-warning' aria-hidden />
        <span>{title}</span>
      </div>
      <ul className='mt-2 list-disc space-y-1 pl-6 text-label-secondary'>
        {diagnostics.map((message, index) => (
          <li key={index} className='font-mono text-callout break-words'>
            {message}
          </li>
        ))}
      </ul>
    </div>
  );
}
