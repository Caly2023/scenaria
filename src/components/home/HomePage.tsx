import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { ProjectFormat, ExtractedData } from '../../types';
import { getErrorMessage } from '../../lib/errorClassifier';
import { ProjectInput } from './ProjectInput';
import { DiscoveryFlow } from './DiscoveryFlow';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store';
import { setCurrentIdea, resetDiscovery } from '../../store/discoverySlice';

interface HomePageProps {
  onProjectCreate: (idea: string, format?: ProjectFormat, extractedData?: ExtractedData) => Promise<void>;
  userDisplayName?: string;
}


export function HomePage({ onProjectCreate, userDisplayName }: HomePageProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const currentIdea = useSelector((state: RootState) => state.discovery.currentIdea);
  const [storyIdea, setStoryIdea] = useState('');
  const [selectedFormat] = useState<ProjectFormat | 'Auto'>('Auto');
  const [isCreating, setIsCreating] = useState(false);
  const [creationError, setCreationError] = useState<string | null>(null);
  
  // Flag for showDiscovery derived from Redux
  const showDiscovery = !!currentIdea;
  const submittedIdea = currentIdea || '';

  const handleSubmit = async (customIdea?: string) => {
    const ideaToSubmit = customIdea || storyIdea;
    if (ideaToSubmit.trim() && !isCreating) {
      dispatch(setCurrentIdea(ideaToSubmit));
      setStoryIdea('');
    }
  };

  const handleDiscoveryValidate = async (extractedData: ExtractedData) => {
    setIsCreating(true);
    try {
      await onProjectCreate(submittedIdea, selectedFormat === 'Auto' ? undefined : selectedFormat, extractedData);
      
      // Reset discovery state on success
      dispatch(resetDiscovery());
      
    } catch (error: unknown) {
      console.error('Creation failed:', error);
      const msg = getErrorMessage(error);
      setCreationError(msg);
      // Don't hide discovery on error, so user doesn't lose chat
      // setShowDiscovery(false); 
    } finally {
      setIsCreating(false);
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        setStoryIdea(prev => (prev ? `${prev}\n${content}` : content));
      };
      reader.readAsText(file);
    }
    // Lets the same file be picked again.
    e.target.value = '';
  };

  const firstName = userDisplayName?.split(' ')[0] || '';

  return (
    <div className="relative flex w-full flex-1 flex-col items-center">
      {/* Soft gold light behind the greeting (a gradient, no blur filter). */}
      {!showDiscovery && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_50%_40%,rgba(212,175,55,0.07),transparent_70%)]"
        />
      )}
      <AnimatePresence mode="wait">
        {!showDiscovery ? (
          <motion.div 
            key="home-input"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.35 }}
            className="relative z-10 flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-8 pb-[calc(84px+env(safe-area-inset-bottom))] md:pb-16"
          >
            <motion.div 
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
              className="flex w-full flex-col items-center px-2 text-center"
            >
              <h1 className="text-[30px] md:text-[36px] font-medium tracking-tight leading-[1.15]">
                {firstName ? (
                  <>
                    <span className="text-white/55">{t('common.greeting')} </span>
                    <span className="text-[#D4AF37]">{firstName}</span>
                  </>
                ) : (
                  <span className="text-white/55">{t('common.greeting')}</span>
                )}
                <span className="block text-white">{t('common.whereToStart')}</span>
              </h1>
              <p className="mt-4 max-w-[320px] text-[17px] leading-snug text-white/50 md:max-w-md">
                {t('common.homeSubtitle')}
              </p>
            </motion.div>

            <ProjectInput 
              storyIdea={storyIdea}
              setStoryIdea={setStoryIdea}
              isCreating={isCreating}
              creationError={creationError}
              setCreationError={setCreationError}
              onSubmit={() => handleSubmit()}
              handleFileImport={handleFileImport}
            />
          </motion.div>
        ) : (
          <DiscoveryFlow 
            key="discovery-chat"
            initialIdea={submittedIdea}
            onValidate={handleDiscoveryValidate}
            onCancel={() => dispatch(setCurrentIdea(null))}
            error={creationError}
            onClearError={() => setCreationError(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}


