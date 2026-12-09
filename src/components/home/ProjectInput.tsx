import { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { triggerHaptic } from '@/lib/haptics';
import { Composer, ComposerDock } from '../ui/Composer';

interface ProjectInputProps {
  storyIdea: string;
  setStoryIdea: React.Dispatch<React.SetStateAction<string>>;
  isCreating: boolean;
  creationError: string | null;
  setCreationError: (error: string | null) => void;
  onSubmit: () => void;
  handleFileImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

/** The home screen's message field: pinned to the bottom on phones, under the greeting on desktop. */
export function ProjectInput({
  storyIdea,
  setStoryIdea,
  isCreating,
  creationError,
  setCreationError,
  onSubmit,
  handleFileImport,
}: ProjectInputProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <ComposerDock className="w-full md:mx-auto md:max-w-3xl">
      <AnimatePresence>
        {creationError && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            role="alert"
            className="mb-2 flex items-center gap-3 rounded-2xl bg-red-500/10 py-3 pl-4 pr-2 text-subhead text-red-300"
          >
            <p className="flex-1">{creationError}</p>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setCreationError(null);
              }}
              aria-label={t('common.close')}
              className="flex h-9 w-9 items-center justify-center rounded-full border-none bg-transparent active:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <input type="file" ref={fileInputRef} onChange={handleFileImport} className="hidden" accept=".txt,.md" />
      <Composer
        value={storyIdea}
        onChange={setStoryIdea}
        onSubmit={onSubmit}
        placeholder={t('common.homePlaceholder')}
        onAttach={() => fileInputRef.current?.click()}
        attachLabel={t('common.importText')}
        isSending={isCreating}
      />
    </ComposerDock>
  );
}
