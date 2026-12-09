import { Contrast, Globe, LogOut, Sun, UserCircle2 } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { Avatar } from '../ui/Avatar';

type SettingsSection = 'menu' | 'profile' | 'language' | 'theme' | 'accessibility' | 'session';

interface SettingsMenuProps {
  user: {
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  };
  theme: 'dark' | 'light' | 'system';
  currentLanguage: string;
  onSectionSelect: (section: SettingsSection) => void;
}

export function SettingsMenu({ user, theme, currentLanguage, onSectionSelect }: SettingsMenuProps) {
  return (
    <section className="space-y-6">
      {/* Profile header, WhatsApp style: tap to edit. */}
      <button
        onClick={() => {
          triggerHaptic('light');
          onSectionSelect('profile');
        }}
        className="flex w-full flex-col items-center gap-3 rounded-2xl border-none bg-transparent pt-2 pb-1 active:opacity-70"
      >
        <Avatar name={user.displayName} photoURL={user.photoURL} size={76} />
        <span className="min-w-0 max-w-full text-center">
          <span className="block truncate text-[20px] font-semibold text-white">{user.displayName || 'Utilisateur'}</span>
          {user.email && <span className="mt-0.5 block truncate text-[15px] text-white/45">{user.email}</span>}
        </span>
      </button>

      <ListGroup>
        <ListRow icon={UserCircle2} title="Profil" subtitle="Nom et photo" onClick={() => onSectionSelect('profile')} />
        <ListRow
          icon={Globe}
          title="Langue"
          subtitle={currentLanguage.startsWith('en') ? 'English' : 'Français'}
          onClick={() => onSectionSelect('language')}
        />
        <ListRow
          icon={Sun}
          title="Apparence"
          subtitle={theme === 'dark' ? 'Sombre' : theme === 'light' ? 'Clair' : 'Système'}
          onClick={() => onSectionSelect('theme')}
        />
        <ListRow
          icon={Contrast}
          title="Accessibilité"
          subtitle="Contraste, texte et animations"
          onClick={() => onSectionSelect('accessibility')}
        />
      </ListGroup>

      <ListGroup>
        <ListRow icon={LogOut} title="Se déconnecter" danger chevron={false} onClick={() => onSectionSelect('session')} />
      </ListGroup>
    </section>
  );
}
