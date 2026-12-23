import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { SignInCancelled, WrongAccount, accountName, deleteAccount, deletionProvider, signOut, useAuthUser } from '@/lib/auth';
import { languageSetting, setLanguage, type LanguageSetting } from '@/lib/i18n';
import { network } from '@/lib/network';
import { removeByPrefix } from '@/lib/storage';
import { colors, spacing, type } from '@/lib/theme';
import { Avatar } from '@/components/Avatar';
import { IconButton } from '@/components/IconButton';
import { ListRow, ListSection } from '@/components/List';
import { Page } from '@/components/Page';
import { forgetDoctor } from '@/features/doctor/session';
import { deleteUserData } from '@/features/projects/data';

const LANGUAGES: LanguageSetting[] = ['system', 'fr', 'en'];

/** Conversations kept on the phone belong to the account: they go with it. */
function forgetConversations() {
  removeByPrefix('scenaria:discovery:');
  forgetDoctor();
}

/** Settings, as a sheet: the account, the language, sign-out, account deletion. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const user = useAuthUser();
  const [language, setLanguageState] = useState<LanguageSetting>(languageSetting);
  const [busy, setBusy] = useState<'signOut' | 'delete' | null>(null);

  const chooseLanguage = (next: LanguageSetting) => {
    setLanguageState(next);
    setLanguage(next);
  };

  const leave = async () => {
    setBusy('signOut');
    try {
      await signOut();
      forgetConversations();
    } finally {
      setBusy(null);
    }
  };

  const confirmSignOut = () =>
    Alert.alert(t('settings.signOutTitle'), t('settings.signOutBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.signOut'), onPress: () => void leave() },
    ]);

  const remove = async () => {
    setBusy('delete');
    try {
      await deleteAccount(deleteUserData);
      forgetConversations();
    } catch (error) {
      setBusy(null);
      if (error instanceof SignInCancelled) return;
      console.warn('[settings] account deletion failed', error);
      Alert.alert(t(error instanceof WrongAccount ? 'settings.deleteWrongAccount' : 'settings.deleteFailed'));
    }
  };

  const confirmDelete = () => {
    if (network.isOffline()) {
      Alert.alert(t('settings.deleteOffline'));
      return;
    }
    Alert.alert(t('settings.deleteTitle'), t('settings.deleteBody', { provider: deletionProvider() }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void remove() },
    ]);
  };

  const name = accountName(user);
  return (
    <Page>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {t('settings.title')}
        </Text>
        <IconButton icon="close" label={t('common.close')} onPress={() => router.back()} style={styles.close} />
      </View>

      {!!name && (
        <ListSection>
          <ListRow leading={<Avatar name={name} photo={user?.photoURL} size={40} />} title={name} subtitle={user?.email && user.email !== name ? user.email : undefined} />
        </ListSection>
      )}

      <ListSection title={t('settings.language')}>
        {LANGUAGES.map((value) => (
          <ListRow key={value} title={t(`settings.languages.${value}`)} selected={language === value} onPress={() => chooseLanguage(value)} />
        ))}
      </ListSection>

      <ListSection>
        <ListRow icon="signOut" title={t('settings.signOut')} loading={busy === 'signOut'} disabled={busy === 'delete'} onPress={confirmSignOut} />
        <ListRow icon="remove" title={t('settings.deleteAccount')} danger loading={busy === 'delete'} disabled={busy === 'signOut'} onPress={confirmDelete} />
      </ListSection>

      <Text style={styles.version}>{t('settings.version', { version: Constants.expoConfig?.version ?? '' })}</Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...type.title, color: colors.text },
  // The cross lines up with the edge of the rows; its touch area goes past it.
  close: { marginRight: -spacing.md },
  version: { ...type.caption, color: colors.textTertiary, textAlign: 'center' },
});
