import { useLocalization } from '../../localization/LocalizationContext';
import React, { useMemo, useState, useEffect } from 'react';
import type { DiffFile } from '@self-review/types';
import { svgToDataUri } from '../../utils/svg-data-uri';
import { diffFilePath } from '../../utils/diff-path';

interface RenderedSvgViewProps {
  file: DiffFile;
}

function extractSvgContent(file: DiffFile): string {
  return file.hunks
    .flatMap(hunk => hunk.lines)
    .filter(line => line.type === 'addition')
    .map(line => line.content)
    .join('\n');
}

export default function RenderedSvgView({ file }: RenderedSvgViewProps) {
  const { t } = useLocalization();
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [file]);
  const svgContent = useMemo(() => extractSvgContent(file), [file]);

  if (!svgContent.trim() || failed) {
    return (
      <div
        role='alert'
        aria-label={t('SVG preview unavailable')}
        className='flex justify-center items-center p-8 text-body text-label-secondary'
      >
        {t(failed ? 'Failed to load SVG preview.' : 'SVG content could not be extracted.')}
      </div>
    );
  }

  const dataUri = svgToDataUri(svgContent);

  return (
    <div className='flex justify-center p-4'>
      <img
        src={dataUri}
        alt={diffFilePath(file) || t('SVG preview')}
        onError={() => setFailed(true)}
        style={{ maxWidth: '100%', maxHeight: '80vh', objectFit: 'contain' }}
      />
    </div>
  );
}
