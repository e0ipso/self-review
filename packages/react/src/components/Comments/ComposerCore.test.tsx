import React, { useState } from 'react';
import type { Attachment } from '@self-review/types';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ComposerCore } from './ComposerCore';
import { ConfigProvider } from '../../context/ConfigContext';

function Composer({ compact }: { compact?: boolean }) {
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  return (
    <ConfigProvider>
      <ComposerCore
        body={body}
        onBodyChange={setBody}
        attachments={attachments}
        setAttachments={setAttachments}
        placeholder='Write'
        testId='composer'
        onSubmit={vi.fn()}
        compact={compact}
      >
        <div data-testid='actions' />
      </ComposerCore>
    </ConfigProvider>
  );
}

describe('ComposerCore glass card', () => {
  it('renders the composer as a composer glass card with a concentric radius', () => {
    render(<Composer />);
    const card = screen.getByTestId('composer');
    expect(card.dataset.variant).toBe('composer');
    expect(card.classList).toContain('liquid-glass');
    expect(card.classList).toContain('rounded-2xl');
    expect(screen.getByTestId('composer-editor').classList).toContain('rounded-xl');
  });

  it('uses a smaller radius for a compact (reply) composer', () => {
    render(<Composer compact />);
    expect(screen.getByTestId('composer').classList).toContain('rounded-xl');
    expect(screen.getByTestId('composer-editor').classList).toContain('rounded-lg');
  });

  it('separates the editor, attachments and actions by space, not hairlines', () => {
    render(<Composer />);
    const card = screen.getByTestId('composer');
    expect(card.querySelector('.border-t')).toBeNull();
    expect(card.classList).not.toContain('border');
  });

  it('shows a drag over the card as a tint ring, not a border swap', () => {
    render(<Composer />);
    const card = screen.getByTestId('composer');
    expect(card.dataset.dragging).toBeUndefined();
    fireEvent.dragEnter(screen.getByRole('textbox'), { dataTransfer: { types: ['Files'] } });
    expect(card.dataset.dragging).toBe('true');
    expect(card.classList).toContain('outline-tint');
    expect(card.classList).not.toContain('border-tint');
  });
});
