import { useLocalization } from '../localization/LocalizationContext';
import React, { useState, useContext, useMemo, useSyncExternalStore } from 'react';
import { InfoBar } from './InfoBar';
import { SessionStoreContext } from '../context/review-context';

const NO_DIAGNOSTICS: string[] = [];

/** Dismissible, non-blocking list of resumed comments the importer downgraded to file-level feedback.
 * Subscribes to diagnostics only; a replaced session shows its own list again.
 */
export default function ImportDiagnosticsBanner() {
  const store = useContext(SessionStoreContext);
  if (!store) throw new Error('ImportDiagnosticsBanner must be used within ReviewProvider');
  const readImported = () => store.getSnapshot().resumedReview?.importDiagnostics ?? NO_DIAGNOSTICS;
  const readAnchors = () => store.getSnapshot().anchorDiagnostics;
  const readSession = () => store.getSnapshot().sessionId;
  const imported = useSyncExternalStore(store.subscribe, readImported, readImported);
  const anchors = useSyncExternalStore(store.subscribe, readAnchors, readAnchors);
  const sessionId = useSyncExternalStore(store.subscribe, readSession, readSession);
  const messages = useMemo(() => [...imported, ...anchors], [imported, anchors]);
  return <DiagnosticsBanner key={sessionId} importDiagnostics={messages} />;
}

function DiagnosticsBanner({ importDiagnostics }: { importDiagnostics: string[] }) {
  const { t } = useLocalization();
  const [dismissed, setDismissed] = useState(false);

  if (importDiagnostics.length === 0 || dismissed) return null;

  return (
    <InfoBar
      tone='warning'
      role='alert'
      data-testid='import-diagnostics-banner'
      onDismiss={() => setDismissed(true)}
      dismissTestId='import-diagnostics-banner-dismiss'
    >
      <span>{t('Resumed comments without anchors', { count: importDiagnostics.length })}</span>
      <ul className='mt-0.5 max-h-24 list-disc space-y-0.5 overflow-y-auto ps-5 text-label-secondary'>
        {importDiagnostics.map((message, index) => (
          <li key={index} className='break-words font-mono'>
            {message}
          </li>
        ))}
      </ul>
    </InfoBar>
  );
}
