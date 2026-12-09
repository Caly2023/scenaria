import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Composer, ComposerDock } from '../ui/Composer';
import { InlineAlert } from '../ui/InlineAlert';

interface ProjectInputProps {
  storyIdea: string;
  setStoryIdea: React.Dispatch<React.SetStateAction<string>>;
  error: string | null;
  onDismissError: () => void;
  onSubmit: () => void;
  handleFileImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

/** The home screen's message field: pinned to the bottom on phones, under the greeting on desktop. */
export function ProjectInput({ storyIdea, setStoryIdea, error, onDismissError, onSubmit, handleFileImport }: ProjectInputProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <ComposerDock className="w-full md:mx-auto md:max-w-3xl">
      {error && <InlineAlert message={error} onDismiss={onDismissError} className="mb-2" />}
      <input type="file" ref={fileInputRef} onChange={handleFileImport} className="hidden" accept=".txt,.md" />
      <Composer
        value={storyIdea}
        onChange={setStoryIdea}
        onSubmit={onSubmit}
        placeholder={t('common.homePlaceholder')}
        onAttach={() => fileInputRef.current?.click()}
        attachLabel={t('common.importText')}
      />
    </ComposerDock>
  );
}
