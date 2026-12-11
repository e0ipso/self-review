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
          // Yellow with black text stays legible over either theme.
          className='absolute rounded-sm bg-yellow-400 px-[3px] py-px font-mono text-[11px] font-bold leading-none text-black'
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
