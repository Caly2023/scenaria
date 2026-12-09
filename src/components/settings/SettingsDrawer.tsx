import { useState } from 'react';
import { Contrast, Globe, LogOut, MoveHorizontal, Type, UserCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Sheet } from '../ui/Sheet';
import { Avatar } from '../ui/Avatar';
import { Switch } from '../ui/Switch';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { FieldEditorSheet, type EditableField } from '../ui/FieldEditorSheet';
import { LanguageSection } from './LanguageSection';

interface AccessibilitySettings {
  highContrast: boolean;
  largeText: boolean;
  reducedMotion: boolean;
}

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: { displayName: string | null; email: string | null; photoURL: string | null; providerId?: string };
  language: string;
  accessibilitySettings: AccessibilitySettings;
  onLanguageChange: (language: string) => void;
  onAccessibilityChange: (settings: AccessibilitySettings) => void;
  onSaveProfile: (profile: { displayName: string; photoURL: string }) => Promise<void>;
  onLogout: () => Promise<void>;
}

type Page = 'menu' | 'profile' | 'language' | 'accessibility';

const ACCESSIBILITY = [
  { key: 'highContrast', icon: Contrast },
  { key: 'largeText', icon: Type },
  { key: 'reducedMotion', icon: MoveHorizontal },
] as const;

const PROVIDERS: Record<string, string> = { 'google.com': 'Google', password: 'E-mail' };

/** Settings, iOS style: a menu of rows, each opening its own page; every change is saved at once. */
export function SettingsDrawer({ isOpen, onClose, user, language, accessibilitySettings, onLanguageChange, onAccessibilityChange, onSaveProfile, onLogout }: SettingsDrawerProps) {
  const { t } = useTranslation();
  const [page, setPage] = useState<Page>('menu');
  const [editing, setEditing] = useState<'displayName' | 'photoURL' | null>(null);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  // The auth user is only reloaded at the next sign-in: show what was just saved.
  const [saved, setSaved] = useState<{ displayName: string; photoURL: string } | null>(null);
  const profile = { displayName: saved?.displayName ?? user.displayName ?? '', photoURL: saved?.photoURL ?? user.photoURL ?? '' };

  // Each opening starts from the menu.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setPage('menu');
  }

  const currentLanguage = language || 'fr';
  const titles: Record<Page, string> = {
    menu: t('common.settings'),
    profile: t('settings.profile'),
    language: t('settings.language'),
    accessibility: t('settings.accessibility'),
  };

  const field: EditableField | null =
    editing &&
    (editing === 'displayName'
      ? { id: editing, label: t('settings.name'), value: profile.displayName, maxLength: 60 }
      : { id: editing, label: t('settings.photo'), value: profile.photoURL });

  const saveProfile = async (id: string, value: string) => {
    if (id === 'displayName' && !value) throw new Error('empty name');
    const next = { ...profile, [id]: value };
    await onSaveProfile(next);
    setSaved(next);
  };

  return (
    <>
      <Sheet isOpen={isOpen} onClose={onClose} title={titles[page]} onBack={page === 'menu' ? undefined : () => setPage('menu')}>
        {page === 'menu' && (
          <div className="space-y-6">
            <div className="flex flex-col items-center gap-3 pb-1 pt-2 text-center">
              <Avatar name={profile.displayName} photoURL={profile.photoURL} size={76} />
              <div className="min-w-0 max-w-full">
                <p className="truncate text-xl font-semibold text-white">{profile.displayName || t('settings.noName')}</p>
                {user.email && <p className="mt-0.5 truncate text-subhead text-white/45">{user.email}</p>}
              </div>
            </div>
            <ListGroup>
              <ListRow icon={UserCircle2} title={t('settings.profile')} subtitle={t('settings.profileHint')} onClick={() => setPage('profile')} />
              <ListRow icon={Globe} title={t('settings.language')} subtitle={currentLanguage.startsWith('en') ? 'English' : 'Français'} onClick={() => setPage('language')} />
              <ListRow icon={Contrast} title={t('settings.accessibility')} subtitle={t('settings.accessibilityHint')} onClick={() => setPage('accessibility')} />
            </ListGroup>
            <ListGroup>
              <ListRow icon={LogOut} title={t('settings.logout')} danger chevron={false} onClick={() => setIsLogoutOpen(true)} />
            </ListGroup>
          </div>
        )}

        {page === 'profile' && (
          <div className="space-y-6">
            <div className="flex justify-center pt-2">
              <Avatar name={profile.displayName} photoURL={profile.photoURL} size={84} />
            </div>
            <ListGroup>
              <ListRow title={t('settings.name')} subtitle={profile.displayName || t('settings.noName')} onClick={() => setEditing('displayName')} />
              <ListRow title={t('settings.photo')} subtitle={profile.photoURL || t('settings.noPhoto')} onClick={() => setEditing('photoURL')} />
            </ListGroup>
            <dl className="overflow-hidden rounded-2xl bg-white/[0.05] text-base">
              <div className="flex min-h-[52px] items-center justify-between gap-4 px-4">
                <dt className="text-white">{t('settings.email')}</dt>
                <dd className="truncate text-white/45">{user.email || t('settings.notSet')}</dd>
              </div>
              <div className="flex min-h-[52px] items-center justify-between gap-4 border-t border-white/[0.07] px-4">
                <dt className="text-white">{t('settings.signIn')}</dt>
                <dd className="truncate text-white/45">{PROVIDERS[user.providerId || 'google.com'] ?? user.providerId}</dd>
              </div>
            </dl>
          </div>
        )}

        {page === 'language' && (
          <LanguageSection
            currentLanguage={currentLanguage}
            onLanguageChange={(value) => {
              onLanguageChange(value);
              setPage('menu');
            }}
          />
        )}

        {page === 'accessibility' && (
          <ListGroup>
            {ACCESSIBILITY.map(({ key, icon }) => (
              <ListRow
                key={key}
                icon={icon}
                title={t(`settings.a11y.${key}`)}
                chevron={false}
                role="switch"
                checked={accessibilitySettings[key]}
                trailing={<Switch checked={accessibilitySettings[key]} />}
                onClick={() => onAccessibilityChange({ ...accessibilitySettings, [key]: !accessibilitySettings[key] })}
              />
            ))}
          </ListGroup>
        )}
      </Sheet>

      <FieldEditorSheet field={field} onClose={() => setEditing(null)} onSave={saveProfile} />

      <ConfirmDialog
        isOpen={isLogoutOpen}
        onClose={() => setIsLogoutOpen(false)}
        onConfirm={async () => {
          await onLogout();
          onClose();
        }}
        title={t('settings.logoutTitle')}
        description={t('settings.logoutBody')}
        confirmLabel={t('settings.logout')}
        variant="danger"
      />
    </>
  );
}
