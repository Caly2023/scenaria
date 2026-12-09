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
  const [isFocused, setIsFocused] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [creationStatus, setCreationStatus] = useState<'idle' | 'analyzing' | 'initializing'>('idle');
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
    setCreationStatus('initializing');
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
      setCreationStatus('idle');
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        setStoryIdea(prev => prev + '\n' + content);
      };
      reader.readAsText(file);
    }
  };

  const firstName = userDisplayName?.split(' ')[0] || '';

  return (
    <div className="w-full h-full flex flex-col items-center justify-center relative px-4 md:px-0 max-md:pb-[120px]">
      {/* Soft gold light behind the greeting (a gradient, no blur filter). */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_50%_38%,rgba(212,175,55,0.07),transparent_70%)]"
      />
      <AnimatePresence mode="wait">
        {!showDiscovery ? (
          <motion.div 
            key="home-input"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.35 }}
            className="w-full max-w-3xl z-10 flex flex-col items-center space-y-4 md:space-y-6 h-full md:h-auto py-2"
          >
            <motion.div 
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
              className="w-full text-center px-4 flex flex-col items-center justify-center max-md:flex-1"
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
              <p className="text-[15px] md:text-[16px] text-white/45 mt-4 max-w-[300px] md:max-w-md leading-relaxed">
                {t('common.homeSubtitle')}
              </p>
            </motion.div>

            {/* Input Area */}
            <div className="w-full">
              <ProjectInput 
                storyIdea={storyIdea}
                setStoryIdea={setStoryIdea}
                isFocused={isFocused}
                setIsFocused={setIsFocused}
                isCreating={isCreating}
                creationStatus={creationStatus}
                creationError={creationError}
                setCreationError={setCreationError}
                onSubmit={() => handleSubmit()}
                handleFileImport={handleFileImport}
              />
            </div>

            {/* Simplified Footer Branding */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.5 }}
              className="w-full hidden md:flex flex-col items-center opacity-30 pt-4"
            >
              <p className="text-[11px] font-medium tracking-[0.2em] text-white/60">
                powered by scenaria intelligence
              </p>
            </motion.div>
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


