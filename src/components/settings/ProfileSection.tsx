import { Loader2 } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';
import { Avatar } from '../ui/Avatar';

interface ProfileSectionProps {
  displayName: string;
  setDisplayName: (val: string) => void;
  photoURL: string;
  setPhotoURL: (val: string) => void;
  email: string | null;
  providerId: string | undefined;
  isSaving: boolean;
  canSave: boolean;
  onSave: () => Promise<void>;
}

const PROVIDERS: Record<string, string> = { 'google.com': 'Google', password: 'E-mail' };

export function ProfileSection({
  displayName,
  setDisplayName,
  photoURL,
  setPhotoURL,
  email,
  providerId,
  isSaving,
  canSave,
  onSave,
}: ProfileSectionProps) {
  const fieldClass =
    'w-full rounded-xl border-none bg-transparent px-4 h-[52px] text-[16px] text-white placeholder:text-white/30 outline-none';

  return (
    <section className="space-y-6">
      <div className="flex justify-center pt-2">
        <Avatar name={displayName} photoURL={photoURL} size={84} />
      </div>

      <div className="space-y-2">
        <label htmlFor="profile-name" className="px-4 text-[15px] text-white/50">Nom d&apos;affichage</label>
        <div className="rounded-2xl bg-white/[0.05]">
          <input
            id="profile-name"
            type="text"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            className={fieldClass}
            placeholder="Votre nom"
            autoComplete="name"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="profile-photo" className="px-4 text-[15px] text-white/50">Lien de la photo</label>
        <div className="rounded-2xl bg-white/[0.05]">
          <input
            id="profile-photo"
            type="url"
            inputMode="url"
            value={photoURL}
            onChange={(event) => setPhotoURL(event.target.value)}
            className={fieldClass}
            placeholder="https://..."
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white/[0.05] text-[16px]">
        <div className="flex min-h-[52px] items-center justify-between gap-4 px-4">
          <span className="text-white">E-mail</span>
          <span className="truncate text-white/45">{email || 'Non renseigné'}</span>
        </div>
        <div className="mx-4 h-px bg-white/[0.07]" />
        <div className="flex min-h-[52px] items-center justify-between gap-4 px-4">
          <span className="text-white">Connexion</span>
          <span className="truncate text-white/45">{PROVIDERS[providerId || 'google.com'] || providerId}</span>
        </div>
      </div>

      <button
        onClick={() => {
          triggerHaptic('light');
          onSave();
        }}
        disabled={isSaving || !canSave}
        className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-none bg-white text-[16px] font-semibold text-black transition-opacity active:opacity-80 disabled:opacity-30"
      >
        {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
        {isSaving ? 'Enregistrement...' : 'Enregistrer'}
      </button>
    </section>
  );
}
