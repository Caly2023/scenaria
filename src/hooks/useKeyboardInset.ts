import { useEffect } from 'react';

/**
 * Publishes the on-screen keyboard height as --keyboard-inset on <html>, and
 * data-keyboard="open" while it shows, so bars pinned to the bottom of the
 * screen (the message composer) sit right above the keyboard, as in a native
 * chat app.
 */
export function useKeyboardInset(enabled: boolean) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) return;
    const root = document.documentElement;
    let frame = 0;

    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const hidden = window.innerHeight - viewport.height - viewport.offsetTop;
        // Browser bars moving shift things by a few pixels; a keyboard is far taller.
        const inset = hidden > 80 ? Math.round(hidden) : 0;
        root.style.setProperty('--keyboard-inset', `${inset}px`);
        if (inset > 0) root.dataset.keyboard = 'open';
        else delete root.dataset.keyboard;
      });
    };

    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      root.style.removeProperty('--keyboard-inset');
      delete root.dataset.keyboard;
    };
  }, [enabled]);
}
