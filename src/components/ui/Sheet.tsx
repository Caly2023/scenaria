import { type ReactNode, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react';
import { ChevronLeft, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { useIsMobile } from '@/hooks/useIsMobile';
import { stopArrowKeys, useOverlay } from './useOverlay';

interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Shows a back chevron in the header (sub-pages of the sheet). */
  onBack?: () => void;
  /** Blocks closing, e.g. while saving. */
  isBusy?: boolean;
  /** Sticky actions under the content (e.g. "Enregistrer"); stays above the keyboard. */
  footer?: ReactNode;
  /**
   * tall (default): a tall bottom sheet on phones, a side drawer on desktop.
   * auto: as tall as its content (action sheets, confirmations); a centred
   * dialog on desktop.
   */
  size?: 'tall' | 'auto';
  /** Opened over another sheet (e.g. from the Script Doctor): drawn above it, backdrop included. */
  stacked?: boolean;
  /** Extra classes for the panel, e.g. a wider drawer. */
  className?: string;
  children: ReactNode;
}

/**
 * Every overlay of the app: bottom sheet on phones (drag the header down to
 * dismiss), drawer or dialog on desktop. Rendered in <body>, above everything.
 */
export function Sheet({ isOpen, onClose, title, onBack, isBusy = false, footer, size = 'tall', stacked = false, className, children }: SheetProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const dragControls = useDragControls();
  const panelRef = useRef<HTMLElement>(null);
  const titleId = useId();

  useOverlay({ isOpen, onClose, isBusy, panelRef });

  const close = () => {
    if (isBusy) return;
    triggerHaptic('light');
    onClose();
  };

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) close();
  };

  const isDialog = !isMobile && size === 'auto';
  const hidden = isMobile ? { y: '100%' } : isDialog ? { opacity: 0, scale: 0.96 } : { x: '100%' };
  const shown = isMobile ? { y: 0 } : isDialog ? { opacity: 1, scale: 1 } : { x: 0 };

  const panel = (
    <motion.aside
      key="sheet"
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={stopArrowKeys}
      initial={hidden}
      animate={shown}
      exit={hidden}
      transition={isDialog ? { duration: 0.16 } : { type: 'spring', damping: 34, stiffness: 340 }}
      drag={isMobile && !isBusy ? 'y' : false}
      dragControls={dragControls}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.7 }}
      onDragEnd={handleDragEnd}
      className={cn(
        'pointer-events-auto flex flex-col bg-[#111111] shadow-2xl outline-none',
        isMobile
          ? cn('fixed inset-x-0 bottom-0 rounded-t-[28px] border-t border-white/10', size === 'tall' ? 'h-[92dvh]' : 'max-h-[92dvh]')
          : isDialog
            ? 'max-h-[85dvh] w-[calc(100%-2rem)] max-w-[440px] rounded-[28px] border border-white/10'
            : 'fixed top-0 right-0 bottom-0 w-[34%] min-w-[360px] max-w-[480px] border-l border-white/10',
        !isDialog && (stacked ? 'z-[5110]' : 'z-[5010]'),
        className,
      )}
    >
      <header
        onPointerDown={(e) => isMobile && dragControls.start(e)}
        className={cn('flex-shrink-0', isMobile && 'touch-none cursor-grab active:cursor-grabbing')}
        style={isMobile || isDialog ? undefined : { paddingTop: 'var(--header-top-padding)' }}
      >
        {isMobile && <div className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-white/20" />}
        <div className="relative flex h-14 items-center justify-center px-14">
          {onBack && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onBack();
              }}
              aria-label={t('common.back')}
              className="absolute left-2 flex h-11 w-11 items-center justify-center rounded-full border-none bg-transparent text-white/80 active:bg-white/10 md:hover:bg-white/5"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}
          <h2 id={titleId} className="truncate text-body font-semibold tracking-tight text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={close}
            disabled={isBusy}
            aria-label={t('common.close')}
            className="absolute right-3 flex h-8 w-8 items-center justify-center rounded-full border-none bg-white/10 text-white/70 transition-colors active:bg-white/20 disabled:opacity-40 md:hover:bg-white/15"
          >
            <X className="h-[18px] w-[18px]" strokeWidth={2.25} />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-2 md:px-5">{children}</div>

      {footer ? (
        <div
          className="flex-shrink-0 border-t border-white/5 px-4 pt-3 md:px-5"
          style={{ paddingBottom: 'calc(max(env(safe-area-inset-bottom, 0px), 12px) + var(--keyboard-inset, 0px))' }}
        >
          {footer}
        </div>
      ) : (
        isMobile && <div className="flex-shrink-0" style={{ height: 'env(safe-area-inset-bottom, 0px)' }} />
      )}
    </motion.aside>
  );

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            className={cn('fixed inset-0 bg-black/60 backdrop-blur-[2px]', stacked ? 'z-[5100]' : 'z-[5000]')}
          />
          {isDialog ? (
            <div key="sheet-dialog" className={cn('pointer-events-none fixed inset-0 flex items-center justify-center', stacked ? 'z-[5110]' : 'z-[5010]')}>
              {panel}
            </div>
          ) : (
            panel
          )}
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
