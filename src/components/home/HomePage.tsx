import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import type { ExtractedData, ProjectFormat } from '@/types';
import type { RootState } from '@/store';
import { setCurrentIdea, resetDiscovery } from '@/store/discoverySlice';
import { getErrorMessage } from '@/lib/errorClassifier';
import { ProjectInput } from './ProjectInput';
import { DiscoveryFlow } from './DiscoveryFlow';

interface HomePageProps {
  onProjectCreate: (idea: string, format?: ProjectFormat, extractedData?: ExtractedData) => Promise<void>;
  userDisplayName?: string;
}

/** The greeting and the idea field; once an idea is sent, the discovery chat. */
export function HomePage({ onProjectCreate, userDisplayName }: HomePageProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const currentIdea = useSelector((state: RootState) => state.discovery.currentIdea);
  const [storyIdea, setStoryIdea] = useState('');
  const [error, setError] = useState<string | null>(null);

  const createProject = async (extracted: ExtractedData) => {
    setError(null);
    try {
      await onProjectCreate(currentIdea ?? '', undefined, extracted);
      dispatch(resetDiscovery());
    } catch (cause) {
      console.error('Creation failed:', cause);
      // The chat stays, so nothing is lost; the error shows under the synthesis.
      setError(getErrorMessage(cause));
      throw cause;
    }
  };

  const importFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        const content = typeof reader.result === 'string' ? reader.result : '';
        setStoryIdea((prev) => (prev ? `${prev}\n${content}` : content));
      };
      reader.onerror = () => setError(t('common.importFailed'));
      reader.readAsText(file);
    }
    // Lets the same file be picked again.
    e.target.value = '';
  };

  if (currentIdea) {
    return (
      <DiscoveryFlow
        key={currentIdea}
        initialIdea={currentIdea}
        onValidate={createProject}
        onCancel={() => dispatch(setCurrentIdea(null))}
        error={error}
        onClearError={() => setError(null)}
      />
    );
  }

  const firstName = userDisplayName?.split(' ')[0] ?? '';

  return (
    <div className="flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-8 self-center pb-[calc(84px+env(safe-area-inset-bottom))] md:pb-16">
      <div className="flex w-full flex-col items-center px-2 text-center">
        <h1 className="text-3xl font-medium leading-[1.15] tracking-tight md:text-4xl">
          <span className="text-white/55">{t('common.greeting')}</span>
          {firstName && <span className="text-gold"> {firstName}</span>}
          <span className="block text-white">{t('common.whereToStart')}</span>
        </h1>
        <p className="mt-4 max-w-[320px] text-body leading-snug text-white/50 md:max-w-md">{t('common.homeSubtitle')}</p>
      </div>
      <ProjectInput
        storyIdea={storyIdea}
        setStoryIdea={setStoryIdea}
        error={error}
        onDismissError={() => setError(null)}
        onSubmit={() => {
          if (!storyIdea.trim()) return;
          setError(null);
          dispatch(setCurrentIdea(storyIdea.trim()));
          setStoryIdea('');
        }}
        handleFileImport={importFile}
      />
    </div>
  );
}
