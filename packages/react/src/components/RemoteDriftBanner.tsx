import { useLocalization } from '../localization/LocalizationContext';
import React, { useState } from 'react';
import { useRemoteDrift } from '../context/ReviewContext';
import { InfoBar } from './InfoBar';

/** First seven characters of a SHA, the conventional short form. */
function shortSha(sha: string): string {
  return sha.slice(0, 7);
}

/**
 * Non-blocking warning shown when a resumed remote review's recorded head
 * SHA no longer matches the live PR/MR head: line anchors may be stale.
 * Orientation only — dismissible, never gates any review interaction.
 */
export default function RemoteDriftBanner() {
  const remoteDrift = useRemoteDrift();
  const { t } = useLocalization();
  const [dismissed, setDismissed] = useState(false);

  if (!remoteDrift || !remoteDrift.drifted || dismissed) return null;

  return (
    <InfoBar
      tone='warning'
      role='status'
      data-testid='remote-drift-banner'
      onDismiss={() => setDismissed(true)}
      dismissTestId='remote-drift-banner-dismiss'
    >
      {t('Remote review drift', {
        recorded: shortSha(remoteDrift.recordedHeadSha),
        live: shortSha(remoteDrift.liveHeadSha),
      })}
    </InfoBar>
  );
}
