import { Loader2 } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';

interface SessionSectionProps {
  isLoggingOut: boolean;
  onLogout: () => void;
}

export function SessionSection({ isLoggingOut, onLogout }: SessionSectionProps) {
  return (
    <section className="space-y-3">
      <p className="px-1 text-[15px] leading-relaxed text-white/50">
        Vos projets restent enregistrés sur votre compte. Vous les retrouverez à la prochaine connexion.
      </p>
      <button
        onClick={() => {
          triggerHaptic('warning');
          onLogout();
        }}
        disabled={isLoggingOut}
        className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-none bg-white/[0.05] text-[16px] font-semibold text-red-400 transition-colors active:bg-white/10 disabled:opacity-50 md:hover:bg-white/[0.08]"
      >
        {isLoggingOut && <Loader2 className="h-4 w-4 animate-spin" />}
        {isLoggingOut ? 'Déconnexion...' : 'Se déconnecter'}
      </button>
    </section>
  );
}
