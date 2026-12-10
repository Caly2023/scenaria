import { useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles, Volume2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { IconButton } from './IconButton';
import { Spinner } from './Spinner';
import { RichTextEditor } from './RichTextEditor';
import { stopArrowKeys, useOverlay } from './useOverlay';

interface FocusModeProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  content: string;
  onContentChange: (content: string) => void;
  onAiMagic: () => void;
  onTts: () => void;
  isGenerating?: boolean;
}

/** One block, full screen, nothing else: for long writing sessions. */
export function FocusMode({ isOpen, onClose, title, content, onContentChange, onAiMagic, onTts, isGenerating = false }: FocusModeProps) {
  const { t } = useTranslation();
  const panelRef = useRef<HTMLDivElement>(null);
  useOverlay({ isOpen, onClose, panelRef });

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          tabIndex={-1}
          onKeyDown={stopArrowKeys}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[5010] flex h-dvh flex-col items-center bg-background outline-none"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="flex h-full w-full max-w-3xl flex-col px-4 md:px-8">
            <header className="flex h-16 flex-shrink-0 items-center gap-2">
              <h2 className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight text-white/90">{title}</h2>
              <IconButton label={t('primitive.refine')} onClick={onAiMagic} disabled={isGenerating}>
                {isGenerating ? <Spinner size={20} /> : <Sparkles className="h-5 w-5" strokeWidth={1.75} />}
              </IconButton>
              <IconButton label={t('common.readAloud')} onClick={onTts}>
                <Volume2 className="h-5 w-5" strokeWidth={1.75} />
              </IconButton>
              <IconButton label={t('common.close')} onClick={onClose}>
                <X className="h-5 w-5" />
              </IconButton>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-10 pt-4">
              <RichTextEditor content={content} onChange={onContentChange} className="min-h-[60vh] !text-xl" />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
