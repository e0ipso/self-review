import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// The type ramp in styles.css adds `text-*` sizes. Without them tailwind-merge
// reads `text-body` as a color and drops it next to `text-label`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['large-title', 'title-2', 'title', 'headline', 'body', 'callout', 'caption'],
      radius: ['sm', 'md', 'lg', 'xl', '2xl'],
      shadow: ['control', 'popover', 'sheet'],
      leading: ['row'],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
