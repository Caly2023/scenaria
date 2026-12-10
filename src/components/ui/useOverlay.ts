import { useEffect, useEffectEvent, type RefObject } from 'react';
import { useScrollLock } from '@/hooks/useScrollLock';

// Open overlays, oldest first: Escape and Tab belong to the top one only
// (a confirmation opened over a sheet closes alone).
const stack: object[] = [];

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

function trapTab(event: KeyboardEvent, panel: HTMLElement | null) {
  if (!panel) return;
  const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
  if (items.length === 0) {
    event.preventDefault();
    panel.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === panel)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  } else if (!panel.contains(active)) {
    event.preventDefault();
    first.focus();
  }
}

interface OverlayOptions {
  isOpen: boolean;
  onClose: () => void;
  /** Escape does nothing while busy (e.g. saving). */
  isBusy?: boolean;
  /** The dialog element: receives the focus on open and keeps Tab inside. */
  panelRef: RefObject<HTMLElement | null>;
}

/**
 * Shared behaviour of every overlay (sheet, drawer, dialog): the page behind
 * does not scroll, Escape closes, the focus moves into the panel, stays there,
 * and returns to where it was on close.
 */
export function useOverlay({ isOpen, onClose, isBusy = false, panelRef }: OverlayOptions) {
  useScrollLock(isOpen);

  const onKeyDown = useEffectEvent((event: KeyboardEvent, token: object) => {
    if (stack[stack.length - 1] !== token) return;
    if (event.key === 'Escape') {
      if (isBusy) return;
      event.preventDefault();
      onClose();
    } else if (event.key === 'Tab') {
      trapTab(event, panelRef.current);
    }
  });

  useEffect(() => {
    if (!isOpen) return;
    const token = {};
    stack.push(token);
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // The panel itself takes the focus (not its first field: no keyboard
    // popping up on phones); screen readers then read its title.
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
    });
    const handleKeyDown = (event: KeyboardEvent) => onKeyDown(event, token);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      const index = stack.indexOf(token);
      if (index !== -1) stack.splice(index, 1);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [isOpen, panelRef]);
}

/** Arrow keys used inside an overlay must not reach the global shortcuts (they change the stage). */
export function stopArrowKeys(event: { key: string; stopPropagation: () => void }) {
  if (event.key.startsWith('Arrow')) event.stopPropagation();
}
