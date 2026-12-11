import { describe, expect, it } from 'vitest';
import { hasOnlyPrimaryModifier, primaryModifierLabel, primaryShortcutLabel } from './platform';

const keys = { ctrlKey: false, metaKey: false, altKey: false, shiftKey: false };

describe('platform shortcut helpers', () => {
  it('uses Command on Apple platforms and Control elsewhere', () => {
    expect(hasOnlyPrimaryModifier({ ...keys, metaKey: true }, true)).toBe(true);
    expect(hasOnlyPrimaryModifier({ ...keys, ctrlKey: true }, true)).toBe(false);
    expect(hasOnlyPrimaryModifier({ ...keys, ctrlKey: true }, false)).toBe(true);
    expect(hasOnlyPrimaryModifier({ ...keys, metaKey: true }, false)).toBe(false);
  });

  it('rejects extra modifiers', () => {
    expect(hasOnlyPrimaryModifier({ ...keys, ctrlKey: true, shiftKey: true }, false)).toBe(false);
    expect(hasOnlyPrimaryModifier({ ...keys, metaKey: true, altKey: true }, true)).toBe(false);
    expect(hasOnlyPrimaryModifier({ ...keys, ctrlKey: true, metaKey: true }, false)).toBe(false);
    expect(hasOnlyPrimaryModifier(keys, false)).toBe(false);
  });

  it('labels the primary modifier for the platform', () => {
    expect(primaryModifierLabel(true)).toBe('⌘');
    expect(primaryModifierLabel(false)).toBe('Ctrl');
    expect(primaryShortcutLabel('F', true)).toBe('⌘F');
    expect(primaryShortcutLabel('F', false)).toBe('Ctrl+F');
  });
});
