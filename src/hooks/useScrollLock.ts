import { useEffect } from 'react';

// Overlays can stack (a sheet opened from the drawer), so the page is only
// released when the last one closes.
let activeLocks = 0;
let previousOverflow = '';

/** Stops the page behind an open overlay from scrolling. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    if (activeLocks === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeLocks += 1;
    return () => {
      activeLocks -= 1;
      if (activeLocks === 0) document.body.style.overflow = previousOverflow;
    };
  }, [active]);
}
