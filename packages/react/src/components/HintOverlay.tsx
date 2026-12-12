import React from 'react';
import { createPortal } from 'react-dom';
import { usePortalContainer } from '../context/ConfigContext';

interface HintItem {
  label: string;
  element: HTMLElement;
  rect: DOMRect;
}

interface HintOverlayProps {
  hints: HintItem[];
  inputBuffer: string;
}

export function HintOverlay({ hints, inputBuffer }: HintOverlayProps) {
  const portalContainer = usePortalContainer();
  const visibleHints = inputBuffer ? hints.filter(h => h.label.startsWith(inputBuffer)) : hints;

  if (visibleHints.length === 0) return null;

  return createPortal(
    <div data-testid='hint-overlay' className='pointer-events-none fixed inset-0 z-[9999]'>
      {visibleHints.map(hint => (
        <span
          key={hint.label}
          data-testid={`hint-label-${hint.label}`}
          // The accent fill with its own label color is AA in both themes.
          className='absolute rounded-sm bg-tint px-1 py-px font-mono text-caption font-semibold text-tint-foreground shadow-popover'
          style={{ left: hint.rect.left, top: hint.rect.top }}
        >
          <span className='opacity-40'>{hint.label.slice(0, inputBuffer.length)}</span>
          <span>{hint.label.slice(inputBuffer.length)}</span>
        </span>
      ))}
    </div>,
    portalContainer ?? document.body
  );
}
