import { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, ArrowUp, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { DictationButton } from '../ui/DictationButton';

interface ProjectInputProps {
  storyIdea: string;
  setStoryIdea: React.Dispatch<React.SetStateAction<string>>;
  isFocused: boolean;
  setIsFocused: (focused: boolean) => void;
  isCreating: boolean;
  creationStatus: string;
  creationError: string | null;
  setCreationError: (error: string | null) => void;
  onSubmit: () => void;
  handleFileImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function ProjectInput({
  storyIdea,
  setStoryIdea,
  isFocused,
  setIsFocused,
  isCreating,
  creationError,
  setCreationError,
  onSubmit,
  handleFileImport
}: ProjectInputProps) {
  const { t } = useTranslation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="w-full md:max-w-4xl md:mx-auto md:space-y-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className={cn(
          "relative w-full transition-all duration-300",
          "bg-[#1e1f20] border-none",
          "rounded-[28px] md:rounded-[32px]",
          "md:shadow-lg",
          isFocused && "md:shadow-[0_4px_20px_rgba(0,0,0,0.5)]",
          "max-md:fixed max-md:bottom-0 max-md:left-0 max-md:right-0 max-md:rounded-b-none max-md:rounded-t-[28px] max-md:z-[100] max-md:border-t max-md:border-white/[0.06] max-md:pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
        )}
      >
        <div className="flex flex-col">
          {/* Row 1: Input Area */}
          <div className="px-5 pt-4 pb-1 md:pt-4 md:pb-1">
            <textarea
              ref={textareaRef}
              value={storyIdea}
              onChange={(e) => {
                setStoryIdea(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 400)}px`;
              }}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              onKeyDown={handleKeyDown}
              placeholder={t('common.homePlaceholder')}
              rows={2}
              aria-label={t('common.homePlaceholder')}
              className={cn(
                "w-full bg-transparent border-none font-normal leading-snug placeholder:text-white/35 px-0 resize-none no-scrollbar text-white outline-none transition-all",
                "text-[17px] min-h-[48px] md:min-h-[32px] max-h-[40dvh]"
              )}
            />
          </div>

          {/* Row 2: Action Bar */}
          <div className="px-3 pb-1 md:pb-3 pt-0 flex items-center justify-between">
            {/* Left Actions */}
            <div className="flex items-center gap-1">
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileImport} 
                className="hidden" 
                accept=".txt,.md"
              />
              <button 
                onClick={() => {
                  triggerHaptic('light');
                  fileInputRef.current?.click();
                }}
                className="w-11 h-11 rounded-full active:bg-white/10 md:hover:bg-white/5 text-white/60 hover:text-white transition-colors flex items-center justify-center border-none"
                title={t('common.importText')}
                aria-label={t('common.importText')}
              >
                <Plus className="w-[22px] h-[22px]" />
              </button>
              
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-1">
              <div className="flex items-center gap-1">
                <DictationButton 
                  onResult={(text) => setStoryIdea(prev => prev + (prev ? ' ' : '') + text)}
                  size="md"
                />
                
                <button 
                  onClick={() => {
                    if (storyIdea.trim() && !isCreating) {
                      triggerHaptic('medium');
                      onSubmit();
                    }
                  }}
                  disabled={!storyIdea.trim() || isCreating}
                  aria-label={t('common.send')}
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-200 border-none ml-1",
                    storyIdea.trim() 
                      ? "bg-white text-black active:bg-white/80" 
                      : "bg-white/10 text-white/30 cursor-not-allowed"
                  )}
                >
                  {isCreating ? (
                    <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                  ) : (
                    <ArrowUp className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>



      <AnimatePresence>
        {creationError && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="px-6 py-4 bg-red-500/10 border border-red-500/20 rounded-[20px] flex items-center gap-4 text-red-400 text-sm shadow-xl"
          >
            <p className="flex-1 font-medium">{creationError}</p>
            <button 
              onClick={() => {
                triggerHaptic('light');
                setCreationError(null);
              }}
              className="w-8 h-8 rounded-full hover:bg-white/5 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
