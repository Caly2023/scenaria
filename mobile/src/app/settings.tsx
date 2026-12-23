import { useState } from 'react';
import { Alert } from 'react-native';
import Constants from 'expo-constants';
import { Button, FieldGroup, Host, Picker, Row, Spacer, Text } from '@expo/ui';
import { useTranslation } from 'react-i18next';
import { deleteAccount, signOut, useAuthUser } from '@/lib/auth';
import { languageSetting, setLanguage, type LanguageSetting } from '@/lib/i18n';
import { removeByPrefix } from '@/lib/storage';
import { colors } from '@/lib/theme';
import { deleteUserData } from '@/features/projects/data';

/** Settings, as a native form sheet: account, language, sign-out, account deletion. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const user = useAuthUser();
  const [language, setLanguageState] = useState<LanguageSetting>(languageSetting);
  const [busy, setBusy] = useState(false);

  const changeLanguage = (value: string) => {
    const next = value as LanguageSetting;
    setLanguageState(next);
    setLanguage(next);
  };

  /** Conversations kept on the device belong to the account: they go with it. */
  const forgetDeviceData = () => {
    removeByPrefix('scenaria:discovery:');
    removeByPrefix('scenaria:doctor:');
  };

  const confirmDelete = () => {
    Alert.alert(t('settings.deleteTitle'), t('settings.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.deleteConfirm'),
        style: 'destructive',
        onPress: () => {
          if (!user) return;
          setBusy(true);
          void (async () => {
            try {
              await deleteUserData(user.uid);
              forgetDeviceData();
              await deleteAccount();
            } catch (error) {
              console.warn('[settings] account deletion failed', error);
              Alert.alert(t('settings.deleteFailed'));
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  };

  const ink = { color: colors.text, fontSize: 17 };
  const version = Constants.expoConfig?.version ?? '';

  return (
    <Host style={{ flex: 1 }}>
      <FieldGroup>
        <FieldGroup.Section title={t('settings.account')}>
          <Text textStyle={ink}>{user?.displayName || user?.email || ''}</Text>
          {!!user?.email && user.displayName && <Text textStyle={{ color: colors.textTertiary, fontSize: 15 }}>{user.email}</Text>}
        </FieldGroup.Section>

        <FieldGroup.Section>
          <Row alignment="center" spacing={12}>
            <Text textStyle={ink}>{t('settings.language')}</Text>
            <Spacer flexible />
            <Picker selectedValue={language} onValueChange={changeLanguage}>
              <Picker.Item label={t('settings.languages.system')} value="system" />
              <Picker.Item label={t('settings.languages.fr')} value="fr" />
              <Picker.Item label={t('settings.languages.en')} value="en" />
            </Picker>
          </Row>
        </FieldGroup.Section>

        <FieldGroup.Section>
          <Button
            variant="text"
            label={t('settings.signOut')}
            disabled={busy}
            onPress={() => {
              forgetDeviceData();
              void signOut();
            }}
          />
          <Button variant="text" label={t('settings.deleteAccount')} disabled={busy} onPress={confirmDelete} style={{ opacity: busy ? 0.4 : 1 }} />
        </FieldGroup.Section>

        <FieldGroup.Section title={t('settings.about')}>
          <Text textStyle={{ color: colors.textTertiary, fontSize: 15 }}>{t('settings.version', { version })}</Text>
        </FieldGroup.Section>
      </FieldGroup>
    </Host>
  );
}
