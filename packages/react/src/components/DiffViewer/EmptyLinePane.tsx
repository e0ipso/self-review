import React from 'react';

export default function EmptyLinePane() {
  return (
    <div className='flex w-1/2'>
      <div className='w-10 shrink-0 bg-window/60' />
      <div className='flex-1 bg-window/40' />
    </div>
  );
}
