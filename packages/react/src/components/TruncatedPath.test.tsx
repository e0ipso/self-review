import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import TruncatedPath from './TruncatedPath';

describe('TruncatedPath', () => {
  it('forwards its ref and extra props to the root element', () => {
    const ref = React.createRef<HTMLSpanElement>();
    render(
      <TruncatedPath
        ref={ref}
        path='src/app/main.ts'
        id='trigger'
        data-state='closed'
        tabIndex={0}
      />
    );
    const root = screen.getByText('main.ts').parentElement as HTMLElement;
    expect(ref.current).toBe(root);
    expect(root.id).toBe('trigger');
    expect(root.dataset.state).toBe('closed');
    expect(screen.getByText('src/app/')).not.toBeNull();
  });
});
