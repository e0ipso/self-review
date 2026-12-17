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
import { useGuide } from '../context/GuideContext';
import { useGuideChapters } from '../hooks/useGuideChapters';
import { useActiveChapter } from '../hooks/useActiveChapter';
import { getGuideAccentColor } from '../utils/guide-accents';
import { LiquidGlass } from './ui/liquid-glass';
import { cn } from '../lib/utils';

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
 * Publishes the combined height of the chrome stacked over one edge of the diff as a style
 * property on the pane: the toolbar, find strip and info bars as `--sr-content-inset-top`, and
 * the status strip as `--sr-content-inset-bottom`. A style property rather than state, so a
 * notice that wraps never re-renders the layout.
 */
function useContentInset(
  pane: RefObject<HTMLElement | null>,
  property: '--sr-content-inset-top' | '--sr-content-inset-bottom',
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
      target.style.setProperty(property, `${height}px`);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    elements.forEach(element => observer?.observe(element));
    return () => {
      observer?.disconnect();
      target.style.removeProperty(property);
    };
    // Ref objects are stable, and their elements mount once with the layout.
  }, [pane, property, ...chrome]);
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

/** The neutral ambient color: Flat mode, no guide, and the chapter of the files no group placed. */
const NEUTRAL_AMBIENT = 'var(--sr-tint)';

/**
 * A soft light under the sidebar pane's glass layers, for the frosted glass to pick up. In
 * Guided mode it takes the color of the chapter on stage. It is decoration only: styles.css
 * hides it under reduced transparency and fades its color changes unless the system reduces
 * motion.
 */
function SidebarAmbientLight() {
  const { mode } = useGuide();
  const chapters = useGuideChapters();
  const { active } = useActiveChapter(chapters);
  const chapter = mode === 'guided' ? chapters[active] : undefined;
  const color =
    chapter && !chapter.implicit
      ? getGuideAccentColor(chapter.groupIndex ?? active)
      : NEUTRAL_AMBIENT;
  return (
    <div
      aria-hidden='true'
      className='sidebar-ambient'
      data-testid='sidebar-ambient-light'
      style={{ '--sr-ambient-color': color } as React.CSSProperties}
    />
  );
}

/**
 * The review window: a floating Liquid Glass sidebar pane and a content pane with the toolbar
 * row, info bars, the diff and a status bar. The sidebar toggle stays at the window's leading edge,
 * clear of any native window controls on that edge. When the sidebar is hidden, the toolbar
 * makes room for the toggle.
 * The toolbar and the strips under it overlay the top of the diff, and the status strip its
 * bottom. The diff scrolls beneath them and rests between them.
 */
function Layout({ toolbar, toolbarAccessory, notices, statusBar, windowControls }: LayoutProps) {
  const expansion = useFileTreeExpansion();
  const portalContainer = usePortalContainer();
  const { t } = useLocalization();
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
  const statusRef = useRef<HTMLDivElement | null>(null);
  useContentInset(contentPaneRef, '--sr-content-inset-top', [toolbarRef, accessoryRef, noticesRef]);
  useContentInset(contentPaneRef, '--sr-content-inset-bottom', [statusRef]);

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
    <div className='titlebar-insets relative flex h-full min-h-0 w-full min-w-0 flex-1 bg-window text-label'>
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
          {/* The slot paints the window: the .self-review wrapper is display:contents, so
              anything translucent here would blend with the host page. The pane floats in
              it, 8 px from the top, leading and bottom edges; the gutter of the separator
              is its trailing space. The tree stays mounted while collapsed so search text,
              scroll position and review state survive the round trip; `inert` keeps the
              clipped content out of the tab order and off the accessibility tree while it
              is not visible. */}
          <div
            className='relative h-full overflow-hidden bg-window'
            // `|| undefined` rather than the bare boolean: React 18 stringifies
            // `false` into an `inert="false"` attribute, which browsers treat as
            // inert, and this package supports React 18 hosts.
            inert={fileTreeCollapsed || undefined}
          >
            <LiquidGlass
              as='aside'
              variant='sidebar'
              underlay={<SidebarAmbientLight />}
              active={!fileTreeCollapsed}
              aria-label={t('Changed files')}
              className='absolute inset-y-2 start-2 end-0 flex flex-col overflow-hidden rounded-3xl'
            >
              {/* Title bar area of the pane: window controls and the toggle sit over it. It
                  ends where the toolbar row ends, so they stay centered in that row. */}
              <div className='window-drag h-[calc(var(--sr-toolbar-height)-8px)] shrink-0' />
              <div className='min-h-0 flex-1'>
                <FileTree />
              </div>
            </LiquidGlass>
          </div>
        </Panel>

        {/* An 8 px gutter, not a line: floating panes are apart by space. A capsule
            grabber shows while the pointer is on it or drags it. While the sidebar is
            hidden the gutter closes, so the content meets the window edge; the panel
            library keeps a hit area around the separator, so a drag still restores it. */}
        <Separator
          className={cn(
            'focus-ring relative after:absolute after:inset-x-0.75 after:top-1/2 after:h-9 after:-translate-y-1/2 after:rounded-full after:transition-colors after:duration-150 after:content-[""] data-[separator=active]:after:bg-tint data-[separator=hover]:after:bg-label-tertiary',
            fileTreeCollapsed ? 'w-0' : 'w-2'
          )}
        />

        <Panel id={diffPanelId} minSize='360px'>
          {/* One column; rows: toolbar, accessory, notices, diff, status bar. The diff spans
              every row, so it scrolls under the chrome stacked over its top and bottom. Grid
              placement leaves the DOM order free: the accessory still comes last. */}
          <div
            ref={contentPaneRef}
            className='grid h-full min-w-0 grid-cols-1 grid-rows-[auto_auto_auto_minmax(0,1fr)_auto] bg-content'
          >
            {/* The soft scroll edge under the toolbar and the strips below it: the diff blurs
                beneath it and fades back in just below them. The toolbar has no fill. */}
            <div
              aria-hidden='true'
              className='scroll-edge-toolbar pointer-events-none z-10 col-start-1 row-start-1 row-end-4'
            />
            {/* Transparent over the scroll edge; opaque on Linux, beside the window controls
                overlay. */}
            <div
              ref={toolbarRef}
              className='window-drag z-20 col-start-1 row-start-1 flex h-(--sr-toolbar-height) items-center ps-3 pe-[max(12px,var(--sr-titlebar-inset-end))] linux:bg-window'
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
            <div className='relative isolate col-start-1 row-span-full min-h-0'>
              {/* Scroll padding keeps scrolled-to targets (files, focus, find matches)
                  between the chrome over the top and the status strip. */}
              <div
                className='relative h-full scroll-pt-(--sr-content-inset-top) scroll-pb-(--sr-content-inset-bottom) overflow-y-auto bg-content'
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
                  {/* Rests under the status strip, so the last rows scroll clear of it. */}
                  <div aria-hidden='true' className='h-(--sr-content-inset-bottom) shrink-0' />
                </div>
              </div>
            </div>
            <div ref={statusRef} className='z-20 col-start-1 row-start-5'>
              {statusBar}
            </div>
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
