import React, { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface NoticeArea {
  container: HTMLElement | null;
  setContainer: (element: HTMLElement | null) => void;
  statusContainer: HTMLElement | null;
  setStatusContainer: (element: HTMLElement | null) => void;
}

const NoticeAreaContext = createContext<NoticeArea | null>(null);

/**
 * Lets session-level notices find the info bar area and the status bar of the shell rendered
 * below them.
 */
export function ReviewNoticeAreaProvider({ children }: { children: ReactNode }) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [statusContainer, setStatusContainer] = useState<HTMLElement | null>(null);
  const value = useMemo(
    () => ({ container, setContainer, statusContainer, setStatusContainer }),
    [container, statusContainer]
  );
  return <NoticeAreaContext.Provider value={value}>{children}</NoticeAreaContext.Provider>;
}

/** Ref callback for the element that hosts info bars, directly under the toolbar. */
export function useNoticeAreaRef(): ((element: HTMLElement | null) => void) | undefined {
  return useContext(NoticeAreaContext)?.setContainer;
}

/** Ref callback for the status bar element that hosts session-level status items. */
export function useStatusAreaRef(): ((element: HTMLElement | null) => void) | undefined {
  return useContext(NoticeAreaContext)?.setStatusContainer;
}

/** Renders its children in the shell's status bar. Without a mounted shell it renders in place. */
export function ReviewStatusItem({ children }: { children: ReactNode }) {
  const container = useContext(NoticeAreaContext)?.statusContainer;
  return container ? createPortal(children, container) : <>{children}</>;
}

/**
 * Renders its children in the shell's info bar area, under the toolbar, so a notice never
 * pushes the window chrome down. Without a mounted shell it renders in place.
 */
export function ReviewNotice({ children }: { children: ReactNode }) {
  const container = useContext(NoticeAreaContext)?.container;
  return container ? createPortal(children, container) : <>{children}</>;
}
