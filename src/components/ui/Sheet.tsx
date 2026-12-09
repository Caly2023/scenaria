import { ReactNode, useEffect } from 'react';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react';
import { ChevronLeft, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { useIsMobile } from '@/hooks/useIsMobile';

interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Shows a back chevron in the header (sub-pages of the sheet). */
  onBack?: () => void;
  /** Blocks closing, e.g. while saving. */
  isBusy?: boolean;
  /** Sticky actions under the content (e.g. "Enregistrer"). */
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * Bottom sheet on phones (drag the header down to dismiss), side panel on
 * larger screens. Used by the project and app settings.
 */
export function Sheet({ isOpen, onClose, title, onBack, isBusy = false, footer, children }: SheetProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const dragControls = useDragControls();

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isBusy, onClose]);

  const close = () => {
    if (isBusy) return;
    triggerHaptic('light');
    onClose();
  };

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) close();
  };

  const hidden = isMobile ? { y: '100%' } : { x: '100%' };
  const shown = isMobile ? { y: 0 } : { x: 0 };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[5000]"
          />
          <motion.aside
            key="sheet"
            role="dialog"
            aria-modal="true"
            initial={hidden}
            animate={shown}
            exit={hidden}
            transition={{ type: 'spring', damping: 34, stiffness: 340 }}
            drag={isMobile && !isBusy ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={handleDragEnd}
            className={cn(
              'fixed z-[5010] flex flex-col bg-[#111111] shadow-2xl',
              isMobile
                ? 'inset-x-0 bottom-0 h-[92dvh] rounded-t-[28px] border-t border-white/10'
                : 'top-0 right-0 bottom-0 w-[34%] min-w-[360px] max-w-[480px] border-l border-white/10',
            )}
          >
            <header
              onPointerDown={(e) => isMobile && dragControls.start(e)}
              className={cn('flex-shrink-0', isMobile && 'touch-none cursor-grab active:cursor-grabbing')}
              style={isMobile ? undefined : { paddingTop: 'var(--header-top-padding)' }}
            >
              {isMobile && <div className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-white/20" />}
              <div className="relative flex h-14 items-center justify-center px-14">
                {onBack && (
                  <button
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
                <h2 className="truncate text-[17px] font-semibold tracking-tight text-white">{title}</h2>
                <button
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
                style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
              >
                {footer}
              </div>
            ) : (
              isMobile && <div className="flex-shrink-0" style={{ height: 'env(safe-area-inset-bottom, 0px)' }} />
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
