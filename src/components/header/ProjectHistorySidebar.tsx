import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence, type PanInfo } from 'motion/react';
import { Settings, SquarePen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { Project } from '@/types';
import { Wordmark } from '../ui/Wordmark';
import { Avatar } from '../ui/Avatar';
import { useScrollLock } from '@/hooks/useScrollLock';

interface ProjectHistorySidebarProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  currentProjectId: string;
  onProjectSelect: (id: string) => void;
  onNewStory: () => void;
  onSettingsClick: () => void;
  user: { displayName: string | null; photoURL: string | null };
}

export function ProjectHistorySidebar({
  isOpen,
  onClose,
  projects,
  currentProjectId,
  onProjectSelect,
  onNewStory,
  onSettingsClick,
  user,
}: ProjectHistorySidebarProps) {
  const { t } = useTranslation();
  useScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Swipe the drawer back to the left to close it.
  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -80 || info.velocity.x < -500) onClose();
  };

  const pick = (action: () => void) => {
    triggerHaptic('light');
    onClose();
    action();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="history-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[5000]"
          />
          <motion.aside
            key="history-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t('common.recentStories')}
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 34, stiffness: 340 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0.6, right: 0 }}
            onDragEnd={handleDragEnd}
            className="fixed left-0 top-0 bottom-0 z-[5010] flex w-[86vw] max-w-[340px] flex-col border-r border-white/10 bg-[#111111] shadow-2xl"
            style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
          >
            <div className="flex h-14 flex-shrink-0 items-center px-5">
              <Wordmark className="text-subhead" />
            </div>

            <div className="flex-shrink-0 px-3 pb-2">
              <button
                onClick={() => pick(onNewStory)}
                className="flex h-12 w-full items-center gap-3 rounded-2xl border-none bg-white/[0.06] px-4 text-base font-medium text-white transition-colors active:bg-white/[0.12] md:hover:bg-white/10"
              >
                <SquarePen className="h-5 w-5 text-white/80" strokeWidth={1.75} />
                {t('common.newStory')}
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
              {projects.length > 0 ? (
                <>
                  <p className="px-3 pb-1.5 pt-4 text-subhead font-medium text-white/45">{t('common.recentStories')}</p>
                  <ul className="space-y-0.5">
                    {projects.map((item) => {
                      const isActive = item.id === currentProjectId;
                      return (
                        <li key={item.id}>
                          <button
                            onClick={() => pick(() => !isActive && onProjectSelect(item.id))}
                            aria-current={isActive ? 'page' : undefined}
                            className={cn(
                              'w-full rounded-xl border-none px-3 py-2.5 text-left transition-colors',
                              isActive ? 'bg-white/[0.09]' : 'bg-transparent active:bg-white/[0.06] md:hover:bg-white/[0.04]',
                            )}
                          >
                            <p className="truncate text-subhead font-medium leading-snug text-white">
                              {item.metadata?.title || t('common.untitledProject')}
                            </p>
                            {item.metadata?.logline && (
                              <p className="mt-0.5 truncate text-subhead leading-snug text-white/45">{item.metadata.logline}</p>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : (
                <p className="px-3 pt-6 text-subhead text-white/40">{t('common.noStoriesYet')}</p>
              )}
            </div>

            <div
              className="flex-shrink-0 border-t border-white/[0.06] px-3 pt-2"
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)' }}
            >
              <button
                onClick={() => pick(onSettingsClick)}
                className="flex w-full items-center gap-3 rounded-2xl border-none bg-transparent px-2 py-2 text-left transition-colors active:bg-white/[0.06] md:hover:bg-white/[0.04]"
              >
                <Avatar name={user.displayName} photoURL={user.photoURL} size={36} />
                <span className="min-w-0 flex-1 truncate text-subhead font-medium text-white">
                  {user.displayName || t('common.settings')}
                </span>
                <Settings className="h-5 w-5 text-white/50" strokeWidth={1.75} aria-label={t('common.settings')} />
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
