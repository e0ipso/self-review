import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useId,
  type ReactNode,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { Group, Panel, Separator, type PanelImperativeHandle } from 'react-resizable-panels';
import FileTree from './FileTree';
import DiffViewer from './DiffViewer/DiffViewer';
import FileTreeToggle from './FileTreeToggle';
import { LoadingState } from './EmptyState';
import { useFileTreeExpansion } from '../context/FileTreeExpansionContext';
import { usePortalContainer } from '../context/ConfigContext';
import { useNoticeAreaRef } from '../context/ReviewNoticeContext';
import { useReviewSource } from '../context/ReviewContext';
import { useReviewLoadState } from '../context/ReviewLoadContext';
import { useLocalization } from '../localization/LocalizationContext';

export interface LayoutProps {
  /** Content of the unified toolbar row above the content pane. */
  toolbar?: ReactNode;
  /** A strip shown under the toolbar, above the info bars, such as a find bar. It comes last in
   *  the DOM, after the status bar. */
  toolbarAccessory?: ReactNode;
  /** Info bars under the toolbar. Session notices join them through `ReviewNotice`. */
  notices?: ReactNode;
  /** Bottom bar of the content pane. */
  statusBar?: ReactNode;
  /** Host controls beside the sidebar toggle, such as an application menu button. */
  windowControls?: ReactNode;
}

/** Width of the controls with their title bar padding. */
function useInlineSize(ref: RefObject<HTMLElement | null>): number | undefined {
  const [size, setSize] = useState<number>();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setSize(element.offsetWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element, { box: 'border-box' });
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/**
 * Publishes the combined height of the chrome stacked over the diff (toolbar, find strip,
 * info bars) as `--sr-content-inset-top` on the pane. A style property rather than state, so
 * a notice that wraps never re-renders the layout.
 */
function useContentInset(
  pane: RefObject<HTMLElement | null>,
  chrome: ReadonlyArray<RefObject<HTMLElement | null>>
) {
  useLayoutEffect(() => {
    const target = pane.current;
    const elements = chrome
      .map(ref => ref.current)
      .filter((element): element is HTMLElement => element !== null);
    if (!target) return;
    const measure = () => {
      const height = elements.reduce(
        (total, element) => total + element.getBoundingClientRect().height,
        0
      );
      target.style.setProperty('--sr-content-inset-top', `${height}px`);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    elements.forEach(element => observer.observe(element));
    return () => observer.disconnect();
    // Ref objects are stable, and their elements mount once with the layout.
  }, [pane, ...chrome]);
}

/** The diff, or a progress indicator until the first payload. A load failure shows as an info bar. */
function ReviewContent() {
  const source = useReviewSource();
  const { loadError } = useReviewLoadState();
  const { t } = useLocalization();
  if (source.type === 'loading')
    return loadError ? null : <LoadingState label={t('Loading review')} />;
  return <DiffViewer />;
}

/**
 * The review window: a full-height sidebar and a content pane with the toolbar row, info
 * bars, the diff and a status bar. The sidebar toggle stays at the window's leading edge,
 * clear of any native window controls on that edge. When the sidebar is hidden, the toolbar
 * makes room for the toggle.
 * The toolbar and the strips under it overlay the diff, which scrolls beneath the toolbar's
 * material and rests below them.
 */
function Layout({ toolbar, toolbarAccessory, notices, statusBar, windowControls }: LayoutProps) {
  const expansion = useFileTreeExpansion();
  const portalContainer = usePortalContainer();
  const noticeAreaRef = useNoticeAreaRef();
  const panelId = useId();
  const fileTreePanelId = `${panelId}-file-tree`;
  const diffPanelId = `${panelId}-diff-viewer`;
  const fileTreePanel = useRef<PanelImperativeHandle | null>(null);
  const windowControlsRef = useRef<HTMLDivElement | null>(null);
  const windowControlsWidth = useInlineSize(windowControlsRef);
  const [fileTreeCollapsed, setFileTreeCollapsed] = useState(false);
  const contentPaneRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const accessoryRef = useRef<HTMLDivElement | null>(null);
  const noticesRef = useRef<HTMLDivElement | null>(null);
  useContentInset(contentPaneRef, [toolbarRef, accessoryRef, noticesRef]);

  // The panel itself holds the authoritative collapsed state; mirroring it into
  // React state keeps the toggle's icon, label and the sidebar's inert flag in
  // step whether the change came from the button or from dragging the separator
  // past the panel's minimum size.
  const syncCollapsed = useCallback(() => {
    setFileTreeCollapsed(fileTreePanel.current?.isCollapsed() ?? false);
  }, []);

  const toggleFileTree = useCallback(() => {
    const panel = fileTreePanel.current;
    if (!panel) return;
    if (panel.isCollapsed()) {
      panel.expand();
    } else {
      panel.collapse();
    }
    syncCollapsed();
  }, [syncCollapsed]);

  // The layout owns the panel library and commits its restore before acknowledging measurement.
  const expandFileTree = useCallback(() => {
    const panel = fileTreePanel.current;
    if (!panel) return false;
    if (panel.isCollapsed()) {
      flushSync(() => {
        panel.expand();
        syncCollapsed();
      });
    }
    return !panel.isCollapsed();
  }, [syncCollapsed]);
  useLayoutEffect(
    () => expansion?.register({ expand: expandFileTree, toggle: toggleFileTree }),
    [expansion, expandFileTree, toggleFileTree]
  );
  useLayoutEffect(() => {
    expansion?.setCollapsed(fileTreeCollapsed);
  }, [expansion, fileTreeCollapsed]);
  // Embedded controls can still request expansion through this review's root.
  useEffect(() => {
    portalContainer?.addEventListener('expand-file-tree', expandFileTree);
    return () => portalContainer?.removeEventListener('expand-file-tree', expandFileTree);
  }, [expandFileTree, portalContainer]);

  return (
    // On macOS the window is clear behind the sidebar, so its material shows the vibrancy.
    <div className='titlebar-insets relative flex h-full min-h-0 w-full min-w-0 flex-1 bg-window text-label mac:bg-transparent'>
      <div
        ref={windowControlsRef}
        className='window-drag absolute start-0 top-0 z-30 flex h-(--sr-toolbar-height) items-center gap-1 ps-[calc(var(--sr-titlebar-inset-start)+12px)] pe-2'
      >
        <FileTreeToggle
          collapsed={fileTreeCollapsed}
          controls={fileTreePanelId}
          onToggle={toggleFileTree}
        />
        {windowControls}
      </div>
      <Group orientation='horizontal' className='min-h-0 flex-1'>
        <Panel
          id={fileTreePanelId}
          panelRef={fileTreePanel}
          collapsible
          collapsedSize='0px'
          defaultSize='260px'
          minSize='200px'
          maxSize='420px'
          onResize={syncCollapsed}
        >
          {/* Opaque sidebar token, except on macOS, where the material lets the
              native sidebar vibrancy through (opaque again under reduced
              transparency). Elsewhere the .self-review wrapper is
              display:contents, so anything translucent here would blend with the
              host page behind the panel. The tree stays mounted while
              collapsed so search text, scroll position and review state survive
              the round trip; `inert` keeps the clipped content out of the tab
              order and off the accessibility tree while it is not visible. */}
          <div
            className='flex h-full flex-col overflow-hidden bg-sidebar text-sidebar-foreground mac:material'
            // `|| undefined` rather than the bare boolean: React 18 stringifies
            // `false` into an `inert="false"` attribute, which browsers treat as
            // inert, and this package supports React 18 hosts.
            inert={fileTreeCollapsed || undefined}
          >
            {/* Title bar area of the sidebar: window controls and the toggle sit over it. */}
            <div className='window-drag h-(--sr-toolbar-height) shrink-0' />
            <div className='min-h-0 flex-1'>
              <FileTree />
            </div>
          </div>
        </Panel>

        <Separator className='focus-ring relative w-px bg-separator transition-colors duration-150 before:absolute before:inset-y-0 before:-start-1 before:w-2 before:content-[""] data-[separator=active]:bg-tint data-[separator=hover]:bg-label-tertiary' />

        <Panel id={diffPanelId} minSize='360px'>
          {/* One column; rows: toolbar, accessory, notices, diff, status bar. The diff spans
              the first four rows, so it scrolls under the chrome stacked over it. Grid
              placement leaves the DOM order free: the accessory still comes last. */}
          <div
            ref={contentPaneRef}
            className='grid h-full min-w-0 grid-cols-1 grid-rows-[auto_auto_auto_minmax(0,1fr)_auto] bg-content'
          >
            <div
              ref={toolbarRef}
              className='window-drag material-toolbar z-20 col-start-1 row-start-1 flex h-(--sr-toolbar-height) items-center border-b border-separator ps-3 pe-[max(12px,var(--sr-titlebar-inset-end))]'
              style={
                fileTreeCollapsed && windowControlsWidth
                  ? { paddingInlineStart: windowControlsWidth }
                  : undefined
              }
            >
              {toolbar}
            </div>
            <div ref={noticesRef} className='z-20 col-start-1 row-start-3 flex flex-col'>
              {notices}
              {/* Session notices portal here; React never manages this element's children. */}
              <div ref={noticeAreaRef} className='contents' />
            </div>
            {/* `relative` keeps absolutely positioned descendants (sr-only labels) clipped
                here; otherwise they overflow the window column, which then scrolls on focus.
                `isolate` keeps sticky headers under the toolbar when a section pushes its
                header up. */}
            <div className='relative isolate col-start-1 row-start-1 row-end-5 min-h-0'>
              {/* Scroll padding keeps scrolled-to targets (files, focus, find matches)
                  below the chrome. */}
              <div
                className='relative h-full scroll-pt-(--sr-content-inset-top) overflow-y-auto bg-content'
                data-scroll-container='diff'
              >
                <div className='flex min-h-full flex-col'>
                  {/* Rests under the chrome; window-colored so the toolbar matches the
                      window until code scrolls beneath it. */}
                  <div
                    aria-hidden='true'
                    className='h-(--sr-content-inset-top) shrink-0 bg-window'
                  />
                  <ReviewContent />
                </div>
              </div>
            </div>
            <div className='col-start-1 row-start-5'>{statusBar}</div>
            {/* Shown under the toolbar but last in the DOM: native Find counts a find field's
                own text as a match, and the field must be the last match for the counter. */}
            <div ref={accessoryRef} className='z-20 col-start-1 row-start-2 flex flex-col'>
              {toolbarAccessory}
            </div>
          </div>
        </Panel>
      </Group>
    </div>
  );
}

export default React.memo(Layout);
