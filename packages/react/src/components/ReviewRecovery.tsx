import React from 'react';
import { ReviewLoadRecovery } from './ReviewLoadRecovery';
import { ReviewDraftRecovery } from './Comments/ReviewDraftRecovery';

/** Default recovery presentation. Custom compositions can place either control independently. */
export function ReviewRecovery() {
  return (
    <>
      <ReviewLoadRecovery />
      {/* The draft list floats at the window's bottom edge; keep it above the status bar. */}
      <div className='contents [&>section]:bottom-9'>
        <ReviewDraftRecovery />
      </div>
    </>
  );
}
