import React from 'react';
import { Button, type ButtonProps } from '../ui/button';

interface CommentGutterButtonProps extends Omit<ButtonProps, 'onMouseDown' | 'onClick'> {
  label: string;
  onStartDrag?: () => void;
  /** `extend` is true with Shift held, to grow the current range instead of replacing it. */
  onActivate: (options: { extend: boolean }) => void;
}

/** Pointer drag and keyboard activation are distinct, so a mouse click never submits twice. */
export function CommentGutterButton({
  label,
  onStartDrag,
  onActivate,
  className,
  onKeyDown,
  ...props
}: CommentGutterButtonProps) {
  return (
    <Button
      {...props}
      type='button'
      variant='ghost'
      size={null}
      aria-label={label}
      data-comment-gutter
      className={`w-7 rounded-sm p-0 text-link focus-visible:opacity-100 ${className ?? ''}`}
      onMouseDown={event => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        if (onStartDrag) onStartDrag();
        else onActivate({ extend: event.shiftKey });
      }}
      onClick={event => {
        event.stopPropagation();
        if (event.detail === 0) onActivate({ extend: event.shiftKey });
      }}
      onKeyDown={event => {
        onKeyDown?.(event);
        if (event.defaultPrevented || props.disabled) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        onActivate({ extend: event.shiftKey });
      }}
      children={null}
    />
  );
}
