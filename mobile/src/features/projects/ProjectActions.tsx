import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { TITLE_MAX } from '@shared/newProject';
import { useAuthUser } from '@/lib/auth';
import { network } from '@/lib/network';
import { settleWrite } from '@/lib/writes';
import { colors, spacing, type } from '@/lib/theme';
import { FieldEditor } from '@/components/FieldSheet';
import { ListRow, ListSection } from '@/components/List';
import { Sheet } from '@/components/Sheet';
import { forgetDoctor } from '../doctor/session';
import { deleteProject, renameProject, type Project } from './data';

interface ProjectActionsProps {
  /** The project to act on; null closes the sheet. */
  project: Project | null;
  onClose: () => void;
  /** Called before the project goes, to leave its screens. */
  onDelete: (project: Project) => void;
}

/** What can be done to a project: rename it, or delete it (its owner only). */
export function ProjectActions({ project, onClose, onDelete }: ProjectActionsProps) {
  const { t } = useTranslation();

  const rename = (id: string, title: string) => {
    const failed = (error: unknown) => {
      console.warn('[project] rename failed', error);
      Alert.alert(t('project.renameFailed'));
    };
    settleWrite(renameProject(id, title), failed).catch(failed);
  };

  const remove = async (target: Project) => {
    if (network.isOffline()) {
      Alert.alert(t('project.deleteOffline'));
      return;
    }
    onDelete(target);
    try {
      await deleteProject(target.id);
      forgetDoctor(target.id);
    } catch (error) {
      console.warn('[project] delete failed', error);
      Alert.alert(t('project.deleteFailed'));
    }
  };

  const confirmDelete = (target: Project) => {
    onClose();
    Alert.alert(t('project.deleteTitle', { title: target.title || t('common.untitled') }), t('project.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void remove(target) },
    ]);
  };

  return (
    <Sheet value={project} onClose={onClose}>
      {(target) => <Actions project={target} onClose={onClose} onRename={rename} onDelete={() => confirmDelete(target)} />}
    </Sheet>
  );
}

function Actions({ project, onClose, onRename, onDelete }: { project: Project; onClose: () => void; onRename: (id: string, title: string) => void; onDelete: () => void }) {
  const { t } = useTranslation();
  const user = useAuthUser();
  const [renaming, setRenaming] = useState(false);

  if (renaming) {
    return (
      <FieldEditor
        field={{ id: project.id, label: t('project.rename'), value: project.title, maxLength: TITLE_MAX, required: true }}
        onClose={onClose}
        onSave={onRename}
      />
    );
  }
  return (
    <View style={styles.sheet}>
      <Text style={styles.title} numberOfLines={2} accessibilityRole="header">
        {project.title || t('common.untitled')}
      </Text>
      <ListSection>
        <ListRow icon="rename" title={t('project.rename')} onPress={() => setRenaming(true)} />
        {project.ownerId === user?.uid && <ListRow icon="remove" title={t('project.delete')} danger onPress={onDelete} />}
      </ListSection>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.lg },
  title: { ...type.title, color: colors.text },
});
