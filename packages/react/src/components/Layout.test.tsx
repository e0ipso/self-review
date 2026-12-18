import { ReviewTestProviders } from '../ReviewTestProviders';
import { testDiffFile } from '../test-helpers';
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';

import Layout from './Layout';
import { KeyboardNavigationManager } from './KeyboardNavigationManager';
import { DiffNavigationProvider } from '../context/DiffNavigationContext';
import { ReviewShortcutToggle } from './ReviewShortcutToggle';
import { ReviewNotice, ReviewNoticeAreaProvider } from '../context/ReviewNoticeContext';
import { useFileTreeCollapsed, useFileTreeExpansion } from '../context/FileTreeExpansionContext';
import { GuideProvider, useGuide } from '../context/GuideContext';

const file: DiffFile = testDiffFile('src/foo.ts');

function renderLayout(children: React.ReactNode = null) {
  return render(
    <ReviewTestProviders initialFiles={[file]}>
      <DiffNavigationProvider>
        <Layout />
        {children}
      </DiffNavigationProvider>
    </ReviewTestProviders>
  );
}

let hideLayout: () => void = () => {};
function LayoutWhile() {
  const [shown, setShown] = React.useState(true);
  hideLayout = () => setShown(false);
  return shown ? <Layout /> : null;
}

function fileTreePanel(): HTMLElement {
  const panel = document.querySelector<HTMLElement>('[id$="-file-tree"]');
  if (!panel) throw new Error('file tree panel not rendered');
  return panel;
}

function pane(): HTMLElement {
  const el = fileTreePanel().querySelector<HTMLElement>('[data-variant="sidebar"]');
  if (!el) throw new Error('sidebar pane not rendered');
  return el;
}

/** The slot of the sidebar panel: it holds the pane. */
function sidebar(): HTMLElement {
  const el = pane().parentElement;
  if (!el) throw new Error('sidebar slot not rendered');
  return el;
}

it('opens file hints while the file tree navigation toggle retains keyboard focus', () => {
  renderLayout(<KeyboardNavigationManager />);
  const toggle = screen.getByTestId('file-tree-toggle');
  fireEvent.click(toggle);
  act(() => toggle.focus());
  const entry = screen.getByTestId('file-tree').querySelector<HTMLElement>('[data-file-path]')!;
  vi.spyOn(entry, 'getBoundingClientRect').mockReturnValue({
    top: 10,
    left: 10,
    bottom: 30,
    right: 210,
    width: 200,
    height: 20,
  } as DOMRect);
  const section = screen.getByTestId('file-section-src/foo.ts');
  section.scrollIntoView = vi.fn();

  fireEvent.keyDown(toggle, { key: 'g' });
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByTestId('hint-overlay')).toBeTruthy();
  fireEvent.keyDown(toggle, { key: 'a' });
  expect(section.scrollIntoView).toHaveBeenCalledOnce();
  expect(screen.queryByTestId('hint-overlay')).toBeNull();
});

it('keeps already handled navigation keys with their control', () => {
  renderLayout(<KeyboardNavigationManager />);
  const toggle = screen.getByTestId('file-tree-toggle');
  fireEvent.click(toggle);
  act(() => toggle.focus());
  const event = new KeyboardEvent('keydown', { key: 'g', bubbles: true, cancelable: true });
  event.preventDefault();
  fireEvent(toggle, event);
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
});

it('honors shortcut opt-out while navigation retains focus and resumes on opt-in', () => {
  renderLayout(
    <>
      <KeyboardNavigationManager />
      <ReviewShortcutToggle />
    </>
  );
  const navigation = screen.getByTestId('file-tree-toggle');
  const policy = screen.getByRole('button', { name: 'Keyboard shortcuts (f, g, j, k)' });
  fireEvent.click(navigation);
  fireEvent.click(policy);
  act(() => navigation.focus());
  fireEvent.keyDown(navigation, { key: 'g' });
  expect(navigation.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(policy);
  fireEvent.keyDown(navigation, { key: 'g' });
  expect(navigation.getAttribute('aria-expanded')).toBe('true');
});

describe('Layout file tree collapse', () => {
  it('starts expanded and offers a collapse control', () => {
    renderLayout();
    const toggle = screen.getByTestId('file-tree-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Hide file tree');
    expect(toggle.getAttribute('aria-controls')).toBe(fileTreePanel().id);
    expect(fileTreePanel().style.flexGrow).not.toBe('0');
  });

  it('collapses the file tree panel when the control is activated', () => {
    renderLayout();
    fireEvent.click(screen.getByTestId('file-tree-toggle'));

    expect(fileTreePanel().style.flexGrow).toBe('0');
    const toggle = screen.getByTestId('file-tree-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Show file tree');
  });

  it('restores the panel to its previous size on a second activation', () => {
    renderLayout();
    const before = fileTreePanel().style.flexGrow;

    fireEvent.click(screen.getByTestId('file-tree-toggle'));
    fireEvent.click(screen.getByTestId('file-tree-toggle'));

    expect(fileTreePanel().style.flexGrow).toBe(before);
    expect(screen.getByTestId('file-tree-toggle').getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps the tree mounted but inert while collapsed', () => {
    renderLayout();
    expect(screen.getByTestId('file-tree')).toBeTruthy();
    expect(sidebar().hasAttribute('inert')).toBe(false);

    fireEvent.click(screen.getByTestId('file-tree-toggle'));

    // Still mounted, so the review state it holds survives the collapse.
    expect(screen.getByTestId('file-tree')).toBeTruthy();
    expect(sidebar().hasAttribute('inert')).toBe(true);

    fireEvent.click(screen.getByTestId('file-tree-toggle'));
    expect(sidebar().hasAttribute('inert')).toBe(false);
  });

  it('preserves the file filter typed before collapsing', () => {
    renderLayout();
    const filter = screen.getByPlaceholderText('Filter files…');
    fireEvent.change(filter, { target: { value: 'foo' } });

    fireEvent.click(screen.getByTestId('file-tree-toggle'));
    fireEvent.click(screen.getByTestId('file-tree-toggle'));

    expect(screen.getByPlaceholderText<HTMLInputElement>('Filter files…').value).toBe('foo');
  });

  it('exposes the control as a keyboard-operable button', () => {
    renderLayout();
    const toggle = screen.getByTestId('file-tree-toggle');
    expect(toggle.tagName).toBe('BUTTON');
    expect(toggle.hasAttribute('disabled')).toBe(false);

    toggle.focus();
    expect(document.activeElement).toBe(toggle);

    // Native buttons translate Enter and Space into a click; assert the
    // handler is wired to click rather than to a pointer-only path.
    fireEvent.click(toggle);
    expect(fileTreePanel().style.flexGrow).toBe('0');
  });
});

// SR-0043: the `g` hint key collects file-tree targets by their rects, and a
// collapsed panel renders every entry at zero width, so hint-file mode found
// nothing. enterHintMode asks Layout to restore the panel first through the
// review's file tree expansion operation.
//
// These tests cover the request and the restore. They do not cover what the
// hint collector then measures: jsdom performs no layout, so every rect is
// zero here and only a browser can show whether the collector sees the
// restored panel.
describe('file tree expansion request', () => {
  let expansion: ReturnType<typeof useFileTreeExpansion> = null;
  function CaptureExpansion() {
    expansion = useFileTreeExpansion();
    return null;
  }
  function requestExpand(): void {
    expansion!.expand();
  }

  // Runs fn with React's act environment off, so a render React schedules
  // during fn is flushed by React's own scheduling rather than by act().
  function withoutActEnvironment(fn: () => void): void {
    const global = globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean };
    const previous = global.IS_REACT_ACT_ENVIRONMENT;
    global.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      fn();
    } finally {
      global.IS_REACT_ACT_ENVIRONMENT = previous;
    }
  }

  it('restores a collapsed panel', () => {
    renderLayout(<CaptureExpansion />);
    fireEvent.click(screen.getByTestId('file-tree-toggle'));
    expect(fileTreePanel().style.flexGrow).toBe('0');

    act(requestExpand);

    expect(fileTreePanel().style.flexGrow).not.toBe('0');
    expect(screen.getByTestId('file-tree-toggle').getAttribute('aria-expanded')).toBe('true');
    expect(sidebar().hasAttribute('inert')).toBe(false);
  });

  it('commits the restored width before the request returns', () => {
    // The requester reads rects on the statement after expand() returns, so
    // the restore has to reach the DOM inside the call. jsdom performs no
    // layout, so this pins the commit ordering, not the rects a browser would
    // then report. Called outside act() on purpose: act() flushes the pending
    // render for us and would hide the very gap under test.
    renderLayout(<CaptureExpansion />);
    fireEvent.click(screen.getByTestId('file-tree-toggle'));
    expect(fileTreePanel().style.flexGrow).toBe('0');

    let acknowledged: boolean | undefined;
    withoutActEnvironment(() => {
      acknowledged = expansion!.expand();
    });

    expect(acknowledged).toBe(true);
    expect(fileTreePanel().style.flexGrow).not.toBe('0');
  });

  it('leaves an already expanded panel at its current size', () => {
    renderLayout(<CaptureExpansion />);
    const before = fileTreePanel().style.flexGrow;

    act(requestExpand);

    expect(fileTreePanel().style.flexGrow).toBe(before);
    expect(screen.getByTestId('file-tree-toggle').getAttribute('aria-expanded')).toBe('true');
  });

  it('unregisters once Layout unmounts', () => {
    const { unmount } = render(
      <ReviewTestProviders initialFiles={[file]}>
        <DiffNavigationProvider>
          <CaptureExpansion />
          <LayoutWhile />
        </DiffNavigationProvider>
      </ReviewTestProviders>
    );
    fireEvent.click(screen.getByTestId('file-tree-toggle'));
    act(() => hideLayout());
    // A registration surviving unmount would reach into a detached panel handle.
    expect(expansion!.expand()).toBeUndefined();
    unmount();
  });

  it('restores the sidebar for an embedded control using the root event', () => {
    renderLayout();
    fireEvent.click(screen.getByTestId('file-tree-toggle'));
    act(() => {
      document.querySelector('.self-review')!.dispatchEvent(new CustomEvent('expand-file-tree'));
    });
    expect(fileTreePanel().style.flexGrow).not.toBe('0');
  });

  it('restores the panel when the g shortcut runs for real', () => {
    renderLayout(<KeyboardNavigationManager />);
    fireEvent.click(screen.getByTestId('file-tree-toggle'));
    expect(fileTreePanel().style.flexGrow).toBe('0');

    fireEvent.keyDown(document, { key: 'g' });

    expect(fileTreePanel().style.flexGrow).not.toBe('0');
    expect(screen.getByTestId('file-tree-toggle').getAttribute('aria-expanded')).toBe('true');
  });

  it('leaves the panel alone for the other shortcuts', () => {
    renderLayout(<KeyboardNavigationManager />);
    fireEvent.click(screen.getByTestId('file-tree-toggle'));

    // j/k are left out on purpose: they call Element.scrollBy, which jsdom
    // does not implement, and the panel is not their concern.
    for (const key of ['f', 'Escape', 'x']) {
      fireEvent.keyDown(document, { key });
      expect(fileTreePanel().style.flexGrow).toBe('0');
    }
  });

  it('does not fire g while a text input has focus', () => {
    renderLayout(<KeyboardNavigationManager />);
    fireEvent.click(screen.getByTestId('file-tree-toggle'));

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    fireEvent.keyDown(document, { key: 'g' });
    document.body.removeChild(input);

    expect(fileTreePanel().style.flexGrow).toBe('0');
  });
});

// First-party navigation uses the scoped operation and must commit panel geometry before
// collecting any hint rectangle.
it('acknowledges first-party expansion before measurements without a string event', () => {
  const view = renderLayout(<KeyboardNavigationManager />);
  const toggle = screen.getByTestId('file-tree-toggle');
  fireEvent.click(toggle);
  const root = view.container.querySelector<HTMLElement>('.self-review')!;
  const dispatch = vi.spyOn(root, 'dispatchEvent');
  const entry = screen.getByTestId('file-tree').querySelector<HTMLElement>('[data-file-path]')!;
  let measured = false;
  vi.spyOn(entry, 'getBoundingClientRect').mockImplementation(() => {
    expect(fileTreePanel().style.flexGrow).not.toBe('0');
    expect(sidebar().hasAttribute('inert')).toBe(false);
    measured = true;
    return { top: 10, left: 10, bottom: 30, right: 210, width: 200, height: 20 } as DOMRect;
  });
  fireEvent.keyDown(document, { key: 'g' });
  expect(measured).toBe(true);
  expect(dispatch.mock.calls.some(([event]) => event.type === 'expand-file-tree')).toBe(false);
});

it.each(['ltr', 'rtl'] as const)(
  'keeps typed expansion scoped to the active %s panel',
  direction => {
    const a = renderLayout(<KeyboardNavigationManager />);
    const b = renderLayout(<KeyboardNavigationManager />);
    a.container.dir = direction;
    b.container.dir = direction;
    const first = within(a.container).getByTestId('file-tree-toggle');
    const second = within(b.container).getByTestId('file-tree-toggle');
    fireEvent.click(first);
    fireEvent.click(second);
    fireEvent.pointerDown(second);
    fireEvent.keyDown(document, { key: 'g' });
    expect(first.getAttribute('aria-expanded')).toBe('false');
    expect(second.getAttribute('aria-expanded')).toBe('true');
    // The closed dock sheet is inert too, so look at the sidebar pane only.
    expect(b.container.querySelector('aside')!.closest('[inert]')).toBeNull();
    expect(a.container.querySelector('aside')!.closest('[inert]')).toBeTruthy();
    fireEvent.click(second);
    const input = within(b.container).getByPlaceholderText('Filter files…');
    act(() => input.focus());
    fireEvent.keyDown(input, { key: 'g' });
    expect(second.getAttribute('aria-expanded')).toBe('false');
  }
);

describe('Layout window chrome', () => {
  function Notice() {
    return (
      <ReviewNotice>
        <div data-testid='session-notice'>Session notice</div>
      </ReviewNotice>
    );
  }

  function renderWindow() {
    return render(
      <ReviewNoticeAreaProvider>
        <ReviewTestProviders initialFiles={[file]}>
          <DiffNavigationProvider>
            <Layout
              toolbar={<div data-testid='toolbar-content'>Toolbar</div>}
              notices={<div data-testid='host-notice'>Host notice</div>}
              statusBar={<div data-testid='status-content'>Status</div>}
              windowControls={<button type='button'>Menu</button>}
            />
            <Notice />
          </DiffNavigationProvider>
        </ReviewTestProviders>
      </ReviewNoticeAreaProvider>
    );
  }

  const position = (a: Element, b: Element) => a.compareDocumentPosition(b);

  it('stacks toolbar, notices, diff and status bar in the content pane', () => {
    renderWindow();
    const toolbar = screen.getByTestId('toolbar-content');
    const hostNotice = screen.getByTestId('host-notice');
    const sessionNotice = screen.getByTestId('session-notice');
    const diff = document.querySelector('[data-scroll-container="diff"]')!;
    const status = screen.getByTestId('status-content');
    for (const [before, after] of [
      [toolbar, hostNotice],
      [hostNotice, sessionNotice],
      [sessionNotice, diff],
      [diff, status],
    ])
      expect(position(before, after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(fileTreePanel().contains(toolbar)).toBe(false);
  });

  it('keeps the sidebar toggle and host controls outside the collapsible sidebar', () => {
    renderWindow();
    const toggle = screen.getByTestId('file-tree-toggle');
    const menu = screen.getByRole('button', { name: 'Menu' });
    fireEvent.click(toggle);
    expect(sidebar().hasAttribute('inert')).toBe(true);
    expect(fileTreePanel().contains(toggle)).toBe(false);
    expect(fileTreePanel().contains(menu)).toBe(false);
  });

  it('makes room for the window controls in the toolbar row while the sidebar is hidden', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(96);
    try {
      renderWindow();
      const row = screen.getByTestId('toolbar-content').parentElement!;
      expect(row.style.paddingInlineStart).toBe('');
      fireEvent.click(screen.getByTestId('file-tree-toggle'));
      expect(row.style.paddingInlineStart).toBe('96px');
    } finally {
      width.mockRestore();
    }
  });

  it('publishes the height of the chrome over the diff for its offsets', () => {
    // jsdom performs no layout: the toolbar, find strip and info bar rows get fixed heights.
    const rows: Array<[string, number]> = [
      ['row-start-1', 52],
      ['row-start-2', 36],
      ['row-start-3', 30],
    ];
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        const height = rows.find(([row]) => this.classList.contains(row))?.[1] ?? 0;
        return { top: 0, bottom: height, left: 0, right: 0, width: 0, height } as DOMRect;
      });
    try {
      renderWindow();
      const pane = document.querySelector<HTMLElement>('[data-scroll-container="diff"]')!
        .parentElement!.parentElement!;
      // The diff spans the toolbar rows; only the chrome rows add to the inset.
      expect(pane.style.getPropertyValue('--sr-content-inset-top')).toBe('118px');
    } finally {
      rect.mockRestore();
    }
  });

  /** jsdom performs no layout: the chrome rows get the heights in `rows`, which tests change. */
  function measureRows(rows: Record<string, number>) {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      const row = Object.keys(rows).find(name => this.classList.contains(name));
      const height = row ? rows[row] : 0;
      return { top: 0, bottom: height, left: 0, right: 0, width: 0, height } as DOMRect;
    });
    const observers: ResizeObserverCallback[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          observers.push(callback);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
    return () => act(() => observers.forEach(callback => callback([], {} as ResizeObserver)));
  }

  function contentPane(): HTMLElement {
    return document.querySelector<HTMLElement>('[data-scroll-container="diff"]')!.parentElement!
      .parentElement!;
  }

  describe('bottom inset', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it('publishes the height of the status strip over the diff and follows its resizes', () => {
      const rows = { 'row-start-1': 52, 'row-start-5': 28 };
      const resize = measureRows(rows);
      renderWindow();
      expect(contentPane().style.getPropertyValue('--sr-content-inset-bottom')).toBe('28px');

      rows['row-start-5'] = 44;
      resize();
      expect(contentPane().style.getPropertyValue('--sr-content-inset-bottom')).toBe('44px');
      // The status strip is not chrome over the top of the diff.
      expect(contentPane().style.getPropertyValue('--sr-content-inset-top')).toBe('52px');
    });

    it('removes both insets when the layout unmounts', () => {
      measureRows({ 'row-start-1': 52, 'row-start-5': 28 });
      const { unmount } = renderWindow();
      const pane = contentPane();
      unmount();
      expect(pane.style.getPropertyValue('--sr-content-inset-bottom')).toBe('');
      expect(pane.style.getPropertyValue('--sr-content-inset-top')).toBe('');
    });

    it('extends the diff under the status strip and pads its end by the inset', () => {
      renderWindow();
      const scroller = document.querySelector<HTMLElement>('[data-scroll-container="diff"]')!;
      const status = screen.getByTestId('status-content').parentElement!;
      // The diff spans every row of the pane, the status strip's included, and the strip
      // stacks over it.
      expect(scroller.parentElement!.className).toContain('row-span-full');
      expect(status.className).toContain('z-20');
      expect(scroller.className).toContain('scroll-pb-(--sr-content-inset-bottom)');
      const column = scroller.firstElementChild!;
      expect(column.lastElementChild!.className).toContain('h-(--sr-content-inset-bottom)');
    });
  });

  it('renders session notices in place without a shell', () => {
    render(
      <ReviewNoticeAreaProvider>
        <Notice />
      </ReviewNoticeAreaProvider>
    );
    expect(screen.getByTestId('session-notice')).toBeTruthy();
  });

  it('lets menus outside the layout toggle the sidebar and read its state', () => {
    let expansion: ReturnType<typeof useFileTreeExpansion> = null;
    let collapsed = false;
    function Probe() {
      expansion = useFileTreeExpansion();
      collapsed = useFileTreeCollapsed();
      return null;
    }
    renderLayout(<Probe />);
    expect(collapsed).toBe(false);
    act(() => expansion!.toggle());
    expect(collapsed).toBe(true);
    expect(screen.getByTestId('file-tree-toggle').getAttribute('aria-expanded')).toBe('false');
    act(() => expansion!.toggle());
    expect(collapsed).toBe(false);
  });

  it('divides the panes with a transparent gutter that shows a grabber only on hover or drag', () => {
    renderLayout();
    const separator = document.querySelector<HTMLElement>('[data-separator]')!;
    const classes = separator.className.split(/\s+/);
    expect(classes).toContain('w-2');
    expect(classes).toContain('focus-ring');
    // No permanent line: the gutter itself has no fill.
    expect(classes.some(name => /^bg-/.test(name))).toBe(false);
    expect(classes).toContain('data-[separator=hover]:after:bg-label-tertiary');
    expect(classes).toContain('data-[separator=active]:after:bg-tint');
    expect(separator.querySelector('svg')).toBeNull();
  });

  it('closes the gutter while the sidebar is hidden, so the content meets the window edge', () => {
    renderLayout();
    fireEvent.click(screen.getByTestId('file-tree-toggle'));
    const classes = document.querySelector('[data-separator]')!.className.split(/\s+/);
    expect(classes).toContain('w-0');
    expect(classes).not.toContain('w-2');
  });
});

describe('Layout sidebar pane', () => {
  const files = [testDiffFile('src/core.ts'), testDiffFile('src/core.test.ts')];
  const guide: GuideLoadPayload = {
    groups: [
      { name: 'Core', implicit: false, slices: [{ path: 'src/core.ts', notes: [] }] },
      { name: 'Tests', implicit: false, slices: [{ path: 'src/core.test.ts', notes: [] }] },
    ],
  };

  let current: ReturnType<typeof useGuide>;
  function CaptureGuide() {
    current = useGuide();
    return null;
  }

  function renderGuided() {
    return render(
      <ReviewTestProviders initialFiles={files}>
        <GuideProvider initialGuide={guide}>
          <DiffNavigationProvider>
            <Layout />
            <CaptureGuide />
          </DiffNavigationProvider>
        </GuideProvider>
      </ReviewTestProviders>
    );
  }

  function ambientColor(): string {
    const light = sidebar().querySelector<HTMLElement>('[data-testid="sidebar-ambient-light"]');
    if (!light) throw new Error('ambient light not rendered');
    expect(light.getAttribute('aria-hidden')).toBe('true');
    return light.style.getPropertyValue('--sr-ambient-color');
  }

  it('floats the file tree in a named Liquid Glass pane inside the sidebar panel', () => {
    renderLayout();
    const glass = pane();
    expect(glass.tagName).toBe('ASIDE');
    expect(glass.getAttribute('aria-label')).toBe('Changed files');
    expect(glass.className).toContain('rounded-3xl');
    expect(glass.contains(screen.getByTestId('file-tree'))).toBe(true);
    expect(fileTreePanel().contains(glass)).toBe(true);
  });

  it('turns the pane glass off while the sidebar is collapsed', () => {
    renderLayout();
    expect(pane().dataset.active).toBe('true');
    fireEvent.click(screen.getByTestId('file-tree-toggle'));
    expect(pane().dataset.active).toBe('false');
  });

  it('lights the pane in the color of the chapter on stage in Guided mode', () => {
    renderGuided();
    expect(ambientColor()).toBe('var(--sr-guide-1)');

    act(() => current.setActiveChapterKey(1));
    expect(ambientColor()).toBe('var(--sr-guide-2)');
  });

  it('lights the pane in the neutral tint in Flat mode', () => {
    renderGuided();
    act(() => current.setMode('flat'));
    expect(ambientColor()).toBe('var(--sr-tint)');
  });

  it('lights the pane in the neutral tint without a guide', () => {
    renderLayout();
    expect(ambientColor()).toBe('var(--sr-tint)');
  });
});
