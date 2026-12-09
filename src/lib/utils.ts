import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// The app's own type sizes (globals.css @theme): without this, tailwind-merge
// reads "text-subhead" as a colour and drops the real colour next to it.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['caption', 'subhead', 'body', 'title2'] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(...inputs));
}
