/**
 * The one place that reads the browser's platform for shortcut handling and labels.
 * Components call these helpers instead of `navigator`, so a host-supplied platform can
 * replace the detection here without touching them.
 */

interface ModifierState {
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

export function isApplePlatform(): boolean {
  return typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform ?? '');
}

/** The primary shortcut modifier as shown in labels: ⌘ on Apple platforms, Ctrl elsewhere. */
export function primaryModifierLabel(apple = isApplePlatform()): string {
  return apple ? '⌘' : 'Ctrl';
}

/** A primary-modifier shortcut as shown in labels: ⌘F on Apple platforms, Ctrl+F elsewhere. */
export function primaryShortcutLabel(key: string, apple = isApplePlatform()): string {
  return apple ? `⌘${key}` : `Ctrl+${key}`;
}

/** True when only the platform's primary modifier is held: ⌘ on Apple platforms, Ctrl elsewhere. */
export function hasOnlyPrimaryModifier(event: ModifierState, apple = isApplePlatform()): boolean {
  if (event.altKey || event.shiftKey) return false;
  return apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
}
