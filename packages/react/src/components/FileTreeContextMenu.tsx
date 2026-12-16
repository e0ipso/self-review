import React, { useEffect, useRef, useState, type HTMLAttributes, type MouseEvent } from 'react';
import { useLocalization } from '../localization/LocalizationContext';
import { useAdapter } from '../context/ReviewAdapterContext';
import { writeClipboard } from '../utils/clipboard';
import { useFileExpansion } from '../context/ReviewDisplayContext';
import { useDiffNavigationCommands } from '../context/DiffNavigationContext';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from './ui/context-menu';

export interface FileTreeMenuTarget {
  /** Row key, to mark the right-clicked row. */
  key: string;
  path: string;
}

export interface FileTreeMenuActions {
  isViewed: (path: string) => boolean;
  toggleViewed: (path: string) => void;
}

interface FileTreeContextMenuProps extends HTMLAttributes<HTMLDivElement> {
  target: FileTreeMenuTarget | null;
  onTargetChange: (target: FileTreeMenuTarget | null) => void;
  actions: FileTreeMenuActions;
}

const ROW_SELECTOR = '[role="treeitem"]';
// The file section owns its comment composer; the menu presses the same
// control the `f` hints press.
const ADD_FILE_COMMENT_SELECTOR = '[data-hint-action="add-file-comment"]';

/** Copies through the host clipboard; a failure stays visible until the next attempt. */
function useCopyPath() {
  const adapter = useAdapter();
  const attempt = useRef(0);
  const [failed, setFailed] = useState(false);
  useEffect(
    () => () => {
      attempt.current++;
    },
    []
  );
  const copy = async (path: string) => {
    const current = ++attempt.current;
    setFailed(false);
    try {
      await writeClipboard(path, adapter);
    } catch {
      if (attempt.current === current) setFailed(true);
    }
  };
  return { copy, failed };
}

function RowMenuItems({
  path,
  entryKey,
  actions,
  onCopy,
  onAfterClose,
}: {
  path: string;
  entryKey: string;
  actions: FileTreeMenuActions;
  onCopy: (path: string) => void;
  onAfterClose: (action: () => void) => void;
}) {
  const { t } = useLocalization();
  const { scrollToFile, canShowFile } = useDiffNavigationCommands();
  const { expanded, setExpanded } = useFileExpansion(path);
  const viewed = actions.isViewed(path);
  return (
    <>
      <ContextMenuItem onClick={() => onCopy(path)}>{t('Copy file path')}</ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onClick={() => actions.toggleViewed(path)}>
        {t(viewed ? 'Mark as needs review' : 'Mark as done reviewing')}
      </ContextMenuItem>
      <ContextMenuItem
        // A file in another guide chapter is not rendered yet: its chapter comes on stage first.
        disabled={!canShowFile(path, entryKey)}
        // After the menu returns focus, so the composer keeps the focus it takes.
        onClick={() =>
          onAfterClose(() =>
            scrollToFile(path, entryKey, section =>
              section.querySelector<HTMLElement>(ADD_FILE_COMMENT_SELECTOR)?.click()
            )
          )
        }
      >
        {t('Add file comment')}
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem
        onClick={() => {
          setExpanded(path, !expanded);
          scrollToFile(path, entryKey);
        }}
      >
        {t(expanded ? 'Collapse' : 'Expand')}
      </ContextMenuItem>
    </>
  );
}

/** The file list as a right-click area with one shared row menu. */
export function FileTreeContextMenu({
  target,
  onTargetChange,
  actions,
  children,
  ...treeProps
}: FileTreeContextMenuProps) {
  const { t } = useLocalization();
  const afterClose = useRef<(() => void) | null>(null);
  const copyPath = useCopyPath();
  const captureTarget = (event: MouseEvent<HTMLDivElement>) => {
    const row =
      event.target instanceof Element ? event.target.closest<HTMLElement>(ROW_SELECTOR) : null;
    const key = row?.dataset.rowKey;
    const path = row?.dataset.filePath;
    // Headers and gaps have no menu.
    if (key === undefined || path === undefined) {
      event.stopPropagation();
      return;
    }
    onTargetChange({ key, path });
  };
  return (
    <ContextMenu
      onOpenChangeComplete={open => {
        if (open) return;
        onTargetChange(null);
        const action = afterClose.current;
        afterClose.current = null;
        action?.();
      }}
    >
      <ContextMenuTrigger {...treeProps} onContextMenuCapture={captureTarget}>
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent sideOffset={0}>
        {target && (
          <RowMenuItems
            key={target.key}
            path={target.path}
            entryKey={target.key}
            actions={actions}
            onCopy={copyPath.copy}
            onAfterClose={action => {
              afterClose.current = action;
            }}
          />
        )}
      </ContextMenuContent>
      {copyPath.failed && (
        <p role='alert' className='sticky bottom-0 bg-sidebar px-4 py-1.5 text-caption text-danger'>
          {t('The path could not be copied. Try again or copy it manually.')}
        </p>
      )}
    </ContextMenu>
  );
}
