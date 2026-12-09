import { useState, useMemo, useCallback } from 'react';
import { Loader2, BookText, Film, Languages, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ProjectMetadata } from '../../types';
import { useTranslation } from 'react-i18next';
import { validateProjectMetadata } from '../../lib/formValidators';
import { useIsMobile } from '../../hooks/useIsMobile';
import { triggerHaptic } from '../../lib/haptics';

import { useProject } from '@/contexts/ProjectContext';
import { Sheet } from '../ui/Sheet';
import { ListGroup, ListRow } from '../ui/ListGroup';

// Sub-components
import { GeneralSection } from './GeneralSection';
import { DetailsSection } from './DetailsSection';
import { LanguagesSection } from './LanguagesSection';

interface ProjectDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onDelete: () => void;
}

type SectionKey = 'menu' | 'general' | 'details' | 'languages';

export function ProjectDrawer({ isOpen, onClose, onDelete }: ProjectDrawerProps) {
  const project = useProject();
  const { currentProject, handleMetadataUpdate: onUpdate } = project;
  const metadata = useMemo(() => currentProject?.metadata || { 
    title: '', format: '', genre: '', tone: '', languages: [], targetDuration: '', logline: '' 
  }, [currentProject?.metadata]);

  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [localMeta, setLocalMeta] = useState<ProjectMetadata>(metadata);
  const [isSaving, setIsSaving] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionKey>('menu');

  // Reset the form each time the drawer opens. Done during render (not in an
  // effect) so a metadata update while the drawer is open does not throw the
  // user back to the menu or discard what they are typing.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setLocalMeta(metadata);
      setActiveSection('menu');
    }
  }


  const errors = useMemo(() => validateProjectMetadata(localMeta), [localMeta]);
  const getFieldError = useCallback((field: keyof ProjectMetadata) => 
    errors.find((e) => e.field === field)?.message, [errors]);
    
  const hasChanges = JSON.stringify(localMeta) !== JSON.stringify(metadata);

  const handleChange = useCallback(<K extends keyof ProjectMetadata>(field: K, value: ProjectMetadata[K]) => {
    setLocalMeta(prev => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  const handleSave = async () => {
    if (errors.length > 0) return;
    setIsSaving(true);
    try {
      await onUpdate(localMeta);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const join = (parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');

  const renderMenu = () => (
    <section className="space-y-6">
      <ListGroup>
        <ListRow
          icon={BookText}
          title={t('common.title')}
          subtitle={localMeta.title || t('common.untitledProject')}
          onClick={() => setActiveSection('general')}
        />
        <ListRow
          icon={Film}
          title={t('common.format')}
          subtitle={join([localMeta.format, localMeta.genre, localMeta.tone]) || `${t('common.genre')} · ${t('common.tone')}`}
          onClick={() => setActiveSection('details')}
        />
        <ListRow
          icon={Languages}
          title={t('common.languages')}
          subtitle={join([(localMeta.languages || []).join(', '), localMeta.targetDuration]) || t('common.targetDuration')}
          onClick={() => setActiveSection('languages')}
        />
      </ListGroup>

      <ListGroup>
        <ListRow
          icon={Trash2}
          title={t('common.deleteProject')}
          danger
          chevron={false}
          onClick={() => {
            // The confirmation modal takes over from here.
            onClose();
            onDelete();
          }}
        />
      </ListGroup>
    </section>
  );

  const renderSection = () => {
    switch (activeSection) {
      case 'general':
        return <GeneralSection localMeta={localMeta} isSaving={isSaving} isMobile={isMobile} handleChange={handleChange} getFieldError={getFieldError} />;
      case 'details':
        return <DetailsSection localMeta={localMeta} isSaving={isSaving} isMobile={isMobile} handleChange={handleChange} getFieldError={getFieldError} />;
      case 'languages':
        return <LanguagesSection localMeta={localMeta} isSaving={isSaving} isMobile={isMobile} handleChange={handleChange} />;
      default:
        return null;
    }
  };

  const sectionTitle = {
    menu: t('common.projectSettings'),
    general: t('common.title'),
    details: t('common.format'),
    languages: t('common.languages'),
  }[activeSection];

  // One thing is edited at a time: "Enregistrer" shows inside a section, or on
  // the menu if edits are still pending.
  const showSave = activeSection !== 'menu' || hasChanges;

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={sectionTitle}
      onBack={activeSection === 'menu' ? undefined : () => setActiveSection('menu')}
      isBusy={isSaving}
      footer={
        showSave && (
          <button
            onClick={() => {
              triggerHaptic('light');
              handleSave();
            }}
            disabled={isSaving || errors.length > 0 || !hasChanges}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-none bg-white text-[16px] font-semibold text-black transition-opacity active:opacity-80 disabled:opacity-30"
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSaving ? t('common.saving') : t('common.saveChanges')}
          </button>
        )
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeSection}
          initial={{ x: 16, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -16, opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {activeSection === 'menu' ? renderMenu() : renderSection()}
        </motion.div>
      </AnimatePresence>
    </Sheet>
  );
}
