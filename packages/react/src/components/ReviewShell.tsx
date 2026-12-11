import React, { type ReactNode } from 'react';
import Layout from './Layout';
import StatusBar from './StatusBar';
import RemoteDriftBanner from './RemoteDriftBanner';
import ImportDiagnosticsBanner from './ImportDiagnosticsBanner';
import { KeyboardNavigationManager } from './KeyboardNavigationManager';
import { ReviewShellErrorBoundary } from './ReviewShellErrorBoundary';
import { DeletionUndoNotice } from './DeletionUndoNotice';

export interface ReviewShellProps {
  /** Toolbar row content, usually `<Toolbar onFinishReview={…} />`. */
  toolbar?: ReactNode;
  /** A host strip attached under the toolbar, above the info bars, such as a find bar. */
  toolbarAccessory?: ReactNode;
  /** Host info bars under the toolbar, after the session's own. */
  notices?: ReactNode;
  /** Host save state, shown in the status bar. */
  saveStatus?: ReactNode;
  /** Host controls beside the sidebar toggle, such as an application menu button. */
  windowControls?: ReactNode;
  /** The host's save action. The failure fallback offers it, so a display failure never strands feedback. */
  onSave?: () => void;
}

/**
 * The review window every host shares: sidebar, toolbar, info bars, diff, status bar and the
 * undo notice after a delete.
 * Render it inside the review providers, so a render failure keeps the session and its comments.
 */
export function ReviewShell({
  toolbar,
  toolbarAccessory,
  notices,
  saveStatus,
  windowControls,
  onSave,
}: ReviewShellProps) {
  return (
    <ReviewShellErrorBoundary onSave={onSave}>
      <KeyboardNavigationManager />
      <DeletionUndoNotice />
      <Layout
        toolbar={toolbar}
        toolbarAccessory={toolbarAccessory}
        notices={
          <>
            <RemoteDriftBanner />
            <ImportDiagnosticsBanner />
            {notices}
          </>
        }
        statusBar={<StatusBar saveStatus={saveStatus} />}
        windowControls={windowControls}
      />
    </ReviewShellErrorBoundary>
  );
}
