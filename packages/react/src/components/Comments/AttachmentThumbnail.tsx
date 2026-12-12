import React, { useState, useEffect } from 'react';
import type { Attachment } from '@self-review/types';
import { useLocalization } from '../../localization/LocalizationContext';
import { Button } from '../ui/button';
import { X, ImageIcon } from 'lucide-react';

export default function AttachmentThumbnail({
  attachment,
  onRemove,
}: {
  attachment: Attachment;
  onRemove: () => void;
}) {
  const { t } = useLocalization();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!attachment.data) return;
    const objectUrl = URL.createObjectURL(new Blob([attachment.data]));
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [attachment.id, attachment.data]);

  return (
    <div className='relative group'>
      {url ? (
        <img
          src={url}
          alt={t('Attachment preview')}
          className='size-16 rounded-md border border-separator object-cover'
        />
      ) : (
        <div className='flex size-16 items-center justify-center rounded-md border border-separator bg-window'>
          <ImageIcon className='size-4 text-label-secondary' aria-hidden='true' />
        </div>
      )}
      <Button
        variant='secondary'
        size='icon-sm'
        className='absolute -end-2 -top-2 rounded-full pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100'
        aria-label={t('Remove attachment')}
        onClick={onRemove}
      >
        <X className='size-3' aria-hidden='true' />
      </Button>
    </div>
  );
}
