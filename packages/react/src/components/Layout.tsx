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
  /** A strip attached under the toolbar, above the info bars, such as a find bar. */
  toolbarAccessory?: ReactNode;
  /** Info bars under the toolbar. Session notices join them through `ReviewNotice`. */
  notices?: ReactNode;
  /** Bottom bar of the content pane. */
  statusBar?: ReactNode;
  /** Host controls beside the sidebar toggle, such as an application menu button. */
  windowControls?: ReactNode;
}

/** Inline size of an element, kept current while it resizes. */
function useInlineSize(ref: RefObject<HTMLElement | null>): number | undefined {
  const [size, setSize] = useState<number>();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setSize(element.offsetWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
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
 * after the macOS traffic lights; when the sidebar is hidden, the toolbar makes room for it.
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

  // Compatibility for embedded controls that still request expansion through the scoped root.
  useEffect(() => {
    const legacyExpand = () => {
      expandFileTree();
    };
    portalContainer?.addEventListener('expand-file-tree', legacyExpand);
    return () => portalContainer?.removeEventListener('expand-file-tree', legacyExpand);
  }, [expandFileTree, portalContainer]);

  return (
    // On macOS the window is clear behind the sidebar, so its material shows the vibrancy.
    <div className='relative flex h-full min-h-0 w-full min-w-0 flex-1 bg-window text-label mac:bg-transparent'>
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

        <Separator className='focus-ring relative w-px bg-separator outline-none transition-colors duration-150 before:absolute before:inset-y-0 before:-start-1 before:w-2 before:content-[""] data-[separator=active]:bg-tint data-[separator=hover]:bg-label-tertiary' />

        <Panel id={diffPanelId} minSize='360px'>
          <div className='flex h-full min-w-0 flex-col bg-content'>
            <div
              className='window-drag flex h-(--sr-toolbar-height) shrink-0 items-center border-b border-separator bg-window ps-3 pe-[max(12px,var(--sr-titlebar-inset-end))]'
              style={
                fileTreeCollapsed && windowControlsWidth
                  ? { paddingInlineStart: windowControlsWidth }
                  : undefined
              }
            >
              {toolbar}
            </div>
            {toolbarAccessory}
            <div className='flex shrink-0 flex-col'>
              {notices}
              {/* Session notices portal here; React never manages this element's children. */}
              <div ref={noticeAreaRef} className='contents' />
            </div>
            <div className='relative min-h-0 flex-1'>
              {/* `relative` keeps absolutely positioned descendants (sr-only labels) clipped
                  here; otherwise they overflow the window column, which then scrolls on focus. */}
              <div
                className='relative h-full overflow-y-auto bg-content'
                data-scroll-container='diff'
              >
                <ReviewContent />
              </div>
            </div>
            {statusBar}
          </div>
        </Panel>
      </Group>
    </div>
  );
}

export default React.memo(Layout);
